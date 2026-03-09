import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

/**
 * AEON / myaeon2go — myaeon2go.com
 *
 * Online grocery platform for AEON Malaysia. Uses Playwright to:
 *  1. Navigate to category pages
 *  2. Extract product tiles via configurable CSS selectors
 *  3. Handle "Load More" / infinite scroll patterns
 */
@Injectable()
export class AeonAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(AeonAdapter.name);
  readonly name = 'aeon';
  readonly supermarketId: string;

  private readonly baseUrl: string;
  private readonly categories: string[];
  private readonly selectors: {
    productCard: string;
    productName: string;
    productPrice: string;
    productImage: string;
    productLink: string;
    loadMore: string;
  };

  constructor(
    private readonly playwrightScraper: ScraperPlaywrightService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.getOrThrow<string>('AEON_SUPERMARKET_ID');
    this.baseUrl = this.configService.get<string>('AEON_BASE_URL', 'https://www.myaeon2go.com');

    const categoriesJson = this.configService.get<string>(
      'AEON_CATEGORIES',
      '["/category/groceries","/category/fresh-food","/category/beverages","/category/household","/category/snacks"]',
    );
    this.categories = JSON.parse(categoriesJson);

    this.selectors = {
      productCard: this.configService.get(
        'AEON_SEL_CARD',
        '.product-card, .product-tile, [data-testid="product-item"]',
      ),
      productName: this.configService.get('AEON_SEL_NAME', '.product-name, .product-title, h3, h4'),
      productPrice: this.configService.get(
        'AEON_SEL_PRICE',
        '.product-price, .price, .selling-price',
      ),
      productImage: this.configService.get('AEON_SEL_IMAGE', 'img'),
      productLink: this.configService.get('AEON_SEL_LINK', 'a'),
      loadMore: this.configService.get(
        'AEON_SEL_LOAD_MORE',
        '.load-more, button[data-testid="load-more"], .btn-load-more',
      ),
    };
  }

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const allProducts: ScrapedProduct[] = [];
    const errors: string[] = [];
    const maxPages = this.playwrightScraper.maxPagesLimit;

    const context = await this.playwrightScraper.createContext();

    try {
      for (const category of this.categories) {
        let page = await context.newPage();

        try {
          const categoryUrl = `${this.baseUrl}${category}`;
          this.logger.log(`Scraping category: ${categoryUrl}`);
          await this.playwrightScraper.navigatePage(page, categoryUrl);
          await this.playwrightScraper.autoScroll(page);

          // Handle "Load More" button pattern
          let loadMoreClicks = 0;
          while (loadMoreClicks < maxPages) {
            const loadMoreBtn = await page.$(this.selectors.loadMore);
            if (!loadMoreBtn) break;

            const isVisible = await loadMoreBtn.isVisible();
            if (!isVisible) break;

            await loadMoreBtn.click();
            await page.waitForLoadState('networkidle');
            await this.playwrightScraper.autoScroll(page);
            await this.playwrightScraper.delay();
            loadMoreClicks++;
          }

          // Extract all products from the fully-loaded page
          const products = await this.extractProducts(page, category);
          allProducts.push(...products);

          this.logger.log(
            `[${category}] ${products.length} products (${allProducts.length} total)`,
          );
        } catch (err) {
          const msg = `Error scraping ${category}: ${err instanceof Error ? err.message : String(err)}`;
          this.logger.error(msg);
          errors.push(msg);
        } finally {
          await page.close();
        }

        await this.playwrightScraper.delay();
      }
    } finally {
      await context.close();
    }

    const durationMs = Date.now() - start;
    this.logger.log(`AEON scrape complete: ${allProducts.length} products, ${durationMs}ms`);

    return {
      supermarketId: this.supermarketId,
      adapterName: this.name,
      products: allProducts,
      pagesScraped: this.categories.length,
      durationMs,
      errors,
    };
  }

  private async extractProducts(
    page: import('playwright').Page,
    category: string,
  ): Promise<ScrapedProduct[]> {
    const cards = await page.$$(this.selectors.productCard);
    const products: ScrapedProduct[] = [];

    for (const card of cards) {
      try {
        const nameEl = await card.$(this.selectors.productName);
        const priceEl = await card.$(this.selectors.productPrice);
        const imgEl = await card.$(this.selectors.productImage);
        const linkEl = await card.$(this.selectors.productLink);

        const name = nameEl ? (await nameEl.textContent())?.trim() : null;
        const priceText = priceEl ? (await priceEl.textContent())?.trim() : null;
        const imageUrl = imgEl ? await imgEl.getAttribute('src') : null;
        const href = linkEl ? await linkEl.getAttribute('href') : null;

        if (!name || !priceText) continue;

        const price = this.parsePrice(priceText);
        if (isNaN(price) || price <= 0) continue;

        const sourceUrl = href
          ? href.startsWith('http')
            ? href
            : `${this.baseUrl}${href}`
          : undefined;

        const retailerSku = this.extractSku(href, name);

        products.push({
          retailerSku,
          name,
          price,
          currency: 'MYR',
          sourceUrl,
          categoryHint: category.replace(/^\/category\//, '').replace(/-/g, ' '),
          imageUrl: imageUrl ?? undefined,
          rawData: { category, priceText },
        });
      } catch {
        // Skip individual card errors
      }
    }

    return products;
  }

  private parsePrice(text: string): number {
    const cleaned = text.replace(/[^\d.]/g, '');
    return parseFloat(cleaned);
  }

  private extractSku(href: string | null, name: string): string {
    if (href) {
      // Try to extract product ID from URL: /product/item-name-12345
      const match = href.match(/\/product\/.*?(\d{4,})$/);
      if (match) return `aeon-${match[1]}`;

      const segments = href.split('/').filter(Boolean);
      if (segments.length > 0) return `aeon-${segments[segments.length - 1]}`;
    }
    return `aeon-${name.toLowerCase().replace(/\s+/g, '-').slice(0, 60)}`;
  }
}
