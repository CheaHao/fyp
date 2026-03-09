import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

/**
 * Lotus's (formerly Tesco Malaysia) — lotuss.com.my
 *
 * SPA-rendered product pages. Uses Playwright to:
 *  1. Navigate to each category page
 *  2. Auto-scroll to load lazy content
 *  3. Extract product cards via configurable CSS selectors
 */
@Injectable()
export class LotusAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(LotusAdapter.name);
  readonly name = 'lotus';
  readonly supermarketId: string;

  private readonly baseUrl: string;
  private readonly categories: string[];
  private readonly selectors: {
    productCard: string;
    productName: string;
    productPrice: string;
    productImage: string;
    productLink: string;
    nextPage: string;
  };

  constructor(
    private readonly playwrightScraper: ScraperPlaywrightService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.getOrThrow<string>('LOTUS_SUPERMARKET_ID');
    this.baseUrl = this.configService.get<string>('LOTUS_BASE_URL', 'https://www.lotuss.com.my');

    const categoriesJson = this.configService.get<string>(
      'LOTUS_CATEGORIES',
      '["/c/groceries","/c/fresh-food","/c/beverages","/c/household","/c/snacks-confectionery"]',
    );
    this.categories = JSON.parse(categoriesJson);

    this.selectors = {
      productCard: this.configService.get(
        'LOTUS_SEL_CARD',
        '[data-testid="product-card"], .product-card, .product-item',
      ),
      productName: this.configService.get(
        'LOTUS_SEL_NAME',
        '[data-testid="product-name"], .product-name, .product-title, h3',
      ),
      productPrice: this.configService.get(
        'LOTUS_SEL_PRICE',
        '[data-testid="product-price"], .product-price, .price',
      ),
      productImage: this.configService.get('LOTUS_SEL_IMAGE', 'img'),
      productLink: this.configService.get('LOTUS_SEL_LINK', 'a'),
      nextPage: this.configService.get(
        'LOTUS_SEL_NEXT',
        '[data-testid="next-page"], .pagination-next, a[rel="next"]',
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
        let pageNum = 1;

        try {
          const categoryUrl = `${this.baseUrl}${category}`;
          this.logger.log(`Scraping category: ${categoryUrl}`);
          await this.playwrightScraper.navigatePage(page, categoryUrl);
          await this.playwrightScraper.autoScroll(page);

          while (pageNum <= maxPages) {
            const products = await this.extractProducts(page, category);

            if (products.length === 0) {
              this.logger.log(`No products on page ${pageNum} of ${category}, moving on`);
              break;
            }

            allProducts.push(...products);
            this.logger.log(
              `[${category}] Page ${pageNum}: ${products.length} products (${allProducts.length} total)`,
            );

            // Try to navigate to next page
            const nextBtn = await page.$(this.selectors.nextPage);
            if (!nextBtn) break;

            await nextBtn.click();
            await page.waitForLoadState('networkidle');
            await this.playwrightScraper.autoScroll(page);
            await this.playwrightScraper.delay();

            pageNum++;
          }
        } catch (err) {
          const msg = `Error scraping ${category} page ${pageNum}: ${err instanceof Error ? err.message : String(err)}`;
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
    this.logger.log(`Lotus's scrape complete: ${allProducts.length} products, ${durationMs}ms`);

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

        // Generate a deterministic SKU from the product URL or name
        const retailerSku = this.extractSku(href, name);

        products.push({
          retailerSku,
          name,
          price,
          currency: 'MYR',
          sourceUrl,
          categoryHint: category.replace(/^\/c\//, '').replace(/-/g, ' '),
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
    // Handle "RM 12.90", "RM12.90", "12.90"
    const cleaned = text.replace(/[^\d.]/g, '');
    return parseFloat(cleaned);
  }

  private extractSku(href: string | null, name: string): string {
    if (href) {
      // Try to extract product ID from URL path: /p/product-name-12345
      const match = href.match(/\/p\/.*?(\d{4,})$/);
      if (match) return `lotus-${match[1]}`;

      // Fallback: use last path segment
      const segments = href.split('/').filter(Boolean);
      if (segments.length > 0) return `lotus-${segments[segments.length - 1]}`;
    }
    // Last resort: hash the name
    return `lotus-${name.toLowerCase().replace(/\s+/g, '-').slice(0, 60)}`;
  }
}
