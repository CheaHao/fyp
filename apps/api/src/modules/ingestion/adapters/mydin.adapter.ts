import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

/**
 * Mydin — mydin.com.my
 *
 * Malaysian hypermarket e-commerce. Uses Playwright to:
 *  1. Navigate to category listing pages
 *  2. Paginate via explicit page links
 *  3. Extract product cards via configurable CSS selectors
 */
@Injectable()
export class MydinAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(MydinAdapter.name);
  readonly name = 'mydin';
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
    this.supermarketId = this.configService.getOrThrow<string>('MYDIN_SUPERMARKET_ID');
    this.baseUrl = this.configService.get<string>('MYDIN_BASE_URL', 'https://www.mydin.com.my');

    const categoriesJson = this.configService.get<string>(
      'MYDIN_CATEGORIES',
      '["/grocery","/fresh-market","/beverages","/household","/snacks-confectionery"]',
    );
    this.categories = JSON.parse(categoriesJson);

    this.selectors = {
      productCard: this.configService.get(
        'MYDIN_SEL_CARD',
        '.product-card, .product-item, .product-tile',
      ),
      productName: this.configService.get(
        'MYDIN_SEL_NAME',
        '.product-name, .product-title, h3, h4',
      ),
      productPrice: this.configService.get(
        'MYDIN_SEL_PRICE',
        '.product-price, .price, .special-price',
      ),
      productImage: this.configService.get('MYDIN_SEL_IMAGE', 'img'),
      productLink: this.configService.get('MYDIN_SEL_LINK', 'a'),
      nextPage: this.configService.get(
        'MYDIN_SEL_NEXT',
        '.pagination .next, a[rel="next"], .page-next',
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

            const isVisible = await nextBtn.isVisible();
            if (!isVisible) break;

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
    this.logger.log(`Mydin scrape complete: ${allProducts.length} products, ${durationMs}ms`);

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
          categoryHint: category.replace(/^\//, '').replace(/-/g, ' '),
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
      // Try to extract product ID from URL path
      const match = href.match(/\/(\d{4,})(?:[/?#]|$)/);
      if (match) return `mydin-${match[1]}`;

      const segments = href.split('/').filter(Boolean);
      if (segments.length > 0) return `mydin-${segments[segments.length - 1]}`;
    }
    return `mydin-${name.toLowerCase().replace(/\s+/g, '-').slice(0, 60)}`;
  }
}
