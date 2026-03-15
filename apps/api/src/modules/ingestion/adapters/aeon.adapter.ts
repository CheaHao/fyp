import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

// ─── SCRAPING FLOW — STEP 4 (Worker Container) — RETAILER ADAPTER ──────────
//
// This adapter scrapes AEON / myaeon2go.com product catalog using Playwright.
//
// Platform:  Spresso (formerly Boxed) — React SPA with server-side rendering.
// Anti-bot:  DataDome — blocks all direct HTTP requests (403), so Playwright
//            headless browser is required.
//
// Called by: IngestionService.runAdapterIngestion() → adapter.scrape()
//
// Scraping strategy:
//   - Playwright SSR scraping (product data is rendered server-side into HTML)
//   - Navigates to each category page: /products/category/{gid}/{slug}
//   - Clicks "LOAD MORE" button to reveal all products in a category
//   - Extracts product data via page.evaluate() using stable DOM features:
//     • Product links: a[href*="/product/"]
//     • Product images: img[alt] with thumbnails from Spresso CDN
//     • Prices: accessibility text "Discounted price of RM X.XX" / "RM X.XX"
//     • SKU / GID: from URL pattern /product/{gid}/{slug}
//   - CSS class names are hashed per-build (e.g. ZRZJFsdRTOxOXtHGhTEz),
//     so selectors rely on semantic attributes and text patterns instead.
//
// Output: ScrapeResult { products: ScrapedProduct[], pagesScraped, errors }
//
// Config (env vars):
//   AEON_SUPERMARKET_ID  — UUID from supermarkets table (required)
//   AEON_BASE_URL        — site base URL (default: https://www.myaeon2go.com)
//   AEON_CATEGORIES      — JSON array of category paths (see DEFAULT_CATEGORIES)
//   AEON_MAX_LOAD_MORE   — max "Load More" clicks per category (default: 50)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Product data extracted from the DOM via page.evaluate().
 * This mirrors the visible card structure on the Spresso SPA.
 */
interface AeonDomProduct {
  gid: string | null;
  name: string;
  brand: string | null;
  size: string | null;
  price: number;
  originalPrice: number | null;
  imageUrl: string;
  href: string;
}

/**
 * Default top-level category paths to scrape.
 *
 * Format: /products/category/{gid}/{slug}
 * The GID is a Spresso category ID visible in the sitemap and nav links.
 * Slugs use underscores and URL-encoded special chars.
 *
 * These cover the main grocery sections; override via AEON_CATEGORIES env var.
 */
const DEFAULT_CATEGORIES = [
  '/products/category/1208101/fresh_foods',
  '/products/category/8630656/ready_to_eat',
  '/products/category/303964/bakery',
  '/products/category/6528959/grocery',
  '/products/category/6758871/snacks_%26_confectionery',
  '/products/category/3327670/beverages',
  '/products/category/8629795/household',
  '/products/category/5839461/personal_care',
  '/products/category/1028696/baby_%26_kids',
  '/products/category/6758869/pet_care',
  '/products/category/10000146/chill_%26_frozen',
];

@Injectable()
export class AeonAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(AeonAdapter.name);
  readonly name = 'aeon';
  readonly supermarketId: string;

  private readonly baseUrl: string;
  private readonly categories: string[];
  private readonly maxLoadMore: number;

  constructor(
    private readonly playwrightScraper: ScraperPlaywrightService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.get<string>('AEON_SUPERMARKET_ID', '');
    this.baseUrl = this.configService.get<string>('AEON_BASE_URL', 'https://www.myaeon2go.com');
    this.maxLoadMore = Number(this.configService.get('AEON_MAX_LOAD_MORE', 50));

    const categoriesJson = this.configService.get<string>('AEON_CATEGORIES', '');
    this.categories = categoriesJson ? JSON.parse(categoriesJson) : DEFAULT_CATEGORIES;

    if (!this.supermarketId) {
      this.logger.warn('AEON_SUPERMARKET_ID not set — adapter will be skipped');
    }
  }

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const allProducts: ScrapedProduct[] = [];
    const errors: string[] = [];
    const seen = new Set<string>();

    this.logger.log(
      `Starting AEON scrape (categories=${this.categories.length}, ` +
        `maxLoadMore=${this.maxLoadMore})`,
    );

    const context = await this.playwrightScraper.createContext();

    try {
      for (const category of this.categories) {
        const page = await context.newPage();

        try {
          const categoryUrl = `${this.baseUrl}${category}`;
          this.logger.log(`Scraping category: ${categoryUrl}`);

          // Navigate — Spresso SSR renders products in the initial HTML response
          await this.playwrightScraper.navigatePage(page, categoryUrl, {
            navigationTimeoutMs: 45_000,
          });

          // Click "LOAD MORE" button until all products are visible
          await this.loadAllProducts(page);

          // Extract via page.evaluate() — stable against hashed CSS class changes
          const products = await this.extractProducts(page, category);

          // Deduplicate across categories (some products appear in parent + child)
          for (const product of products) {
            if (!seen.has(product.retailerSku)) {
              seen.add(product.retailerSku);
              allProducts.push(product);
            }
          }

          this.logger.log(
            `[${this.categorySlug(category)}] ${products.length} products ` +
              `(${allProducts.length} total unique)`,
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
    this.logger.log(
      `AEON scrape complete: ${allProducts.length} products, ${durationMs}ms`,
    );

    return {
      supermarketId: this.supermarketId,
      adapterName: this.name,
      products: allProducts,
      pagesScraped: this.categories.length,
      durationMs,
      errors,
    };
  }

  /**
   * Click the "LOAD MORE" button repeatedly until it disappears.
   *
   * The Spresso SPA initially renders ~60 products per category page, then
   * uses a "LOAD MORE" button to append more. The button fires an API call
   * behind the scenes (handled by the SPA's own JavaScript + DataDome cookies).
   */
  private async loadAllProducts(page: import('playwright').Page): Promise<void> {
    let clicks = 0;

    while (clicks < this.maxLoadMore) {
      // Select by visible text — the button text is "LOAD MORE"
      const btn = page.getByRole('button', { name: /load more/i });
      const isVisible = await btn.isVisible().catch(() => false);
      if (!isVisible) break;

      await btn.click();
      await page.waitForLoadState('networkidle').catch(() => {});
      await this.playwrightScraper.delay();
      clicks++;
    }

    if (clicks > 0) {
      this.logger.debug(`Clicked "Load More" ${clicks} time(s)`);
    }
  }

  /**
   * Extract all products from the fully-loaded category page DOM.
   *
   * Uses semantic DOM features that survive hashed CSS class name changes:
   * - Product links have href="/product/{gid}/{slug}"
   * - Product images carry alt="ProductName BrandName"
   * - Accessibility text provides reliable price labels
   * - The card container is the nearest ancestor with both img[alt] and "RM" text
   */
  private async extractProducts(
    page: import('playwright').Page,
    category: string,
  ): Promise<ScrapedProduct[]> {
    const baseUrl = this.baseUrl;
    const categoryHint = this.categorySlug(category);

    const domProducts: AeonDomProduct[] = await page.evaluate(() => {
      const results: {
        gid: string | null;
        name: string;
        brand: string | null;
        size: string | null;
        price: number;
        originalPrice: number | null;
        imageUrl: string;
        href: string;
      }[] = [];
      const seen = new Set<string>();

      const links = document.querySelectorAll('a[href*="/product/"]');

      for (const link of links) {
        const href = link.getAttribute('href');
        if (!href || seen.has(href)) continue;
        seen.add(href);

        // Walk up to find the product card container.
        // A card has: a product image (img[alt]) and price text ("RM"), and
        // is small enough (< 2000 chars) to exclude full-page banner wrappers.
        let card: HTMLElement | null = link as HTMLElement;
        let foundCard = false;
        for (let i = 0; i < 8 && card; i++) {
          card = card.parentElement;
          if (!card) break;
          const hasImg = card.querySelector('img[alt]:not([alt=""])');
          const text = card.innerText || '';
          if (hasImg && text.includes('RM') && text.length < 2000) {
            foundCard = true;
            break;
          }
        }
        if (!foundCard || !card) continue;

        // Image: Spresso uses img[alt] with text "ProductName BrandName"
        const img = card.querySelector('img[alt]:not([alt=""])') as HTMLImageElement | null;
        if (!img) continue;

        const alt = (img.getAttribute('alt') || '').trim();
        const imgSrc = img.getAttribute('src') || img.getAttribute('data-src') || '';

        // Text lines from the card — skip empty and duplicate lines
        const text = card.innerText || '';
        const lines = text.split('\n').map((l: string) => l.trim()).filter(Boolean);

        // Name line: first line after any "X% OFF" discount badges
        let nameIdx = 0;
        while (nameIdx < lines.length && /^\d+%\s*OFF$/i.test(lines[nameIdx])) nameIdx++;
        const rawName = lines[nameIdx] || alt;

        // Try to split "Brand ProductName" from alt text "ProductName Brand"
        // Alt format: "Mushroom Shabu Shabu Hokto" → name=Mushroom Shabu Shabu, brand=Hokto
        // Visible format: "Hokto Mushroom Shabu Shabu" (brand first)
        let brand: string | null = null;
        if (rawName && alt && rawName !== alt) {
          // The visible name line has "Brand Name" while alt has "Name Brand"
          // Try to extract brand: find the word(s) that are at the start of rawName
          // but at the end of alt
          const altWords = alt.split(' ');
          const nameWords = rawName.split(' ');
          if (altWords.length > 1) {
            const lastAltWord = altWords[altWords.length - 1];
            if (nameWords[0] === lastAltWord) {
              brand = nameWords[0];
            }
          }
        }

        // Size/weight: line after the name
        const size = (nameIdx + 1 < lines.length && !/RM|OFF|Discounted|Instead/i.test(lines[nameIdx + 1]))
          ? lines[nameIdx + 1]
          : null;

        // Prices via accessibility text labels (most reliable)
        const saleMatch = text.match(/Discounted price of RM\s*([\d.]+)/);
        const origMatch = text.match(/Instead of the original price of RM\s*([\d.]+)/);
        // Fallback: first "RM X.XX" in the card text
        const simpleMatch = text.match(/RM\s*([\d.]+)/);

        const price = saleMatch
          ? parseFloat(saleMatch[1])
          : simpleMatch
            ? parseFloat(simpleMatch[1])
            : NaN;
        const originalPrice = origMatch ? parseFloat(origMatch[1]) : null;

        if (isNaN(price) || price <= 0) continue;

        // GID from URL: /product/{gid}/{slug}
        const gidMatch = href.match(/\/product\/(\d+)\//);

        results.push({
          gid: gidMatch ? gidMatch[1] : null,
          name: rawName,
          brand,
          size,
          price,
          originalPrice,
          imageUrl: imgSrc.startsWith('//') ? 'https:' + imgSrc : imgSrc,
          href,
        });
      }

      return results;
    });

    return domProducts.map((p) => ({
      retailerSku: p.gid ? `aeon-${p.gid}` : `aeon-${p.href.split('/').filter(Boolean).pop()}`,
      name: p.size ? `${p.name} ${p.size}` : p.name,
      brand: p.brand ?? undefined,
      price: p.price,
      currency: 'MYR',
      sourceUrl: `${baseUrl}${p.href}`,
      categoryHint,
      imageUrl: p.imageUrl || undefined,
      rawData: {
        aeonGid: p.gid ? Number(p.gid) : undefined,
        originalPrice: p.originalPrice,
        size: p.size,
        category,
      },
    }));
  }

  /** Extract human-readable slug from a category path. */
  private categorySlug(category: string): string {
    const parts = category.split('/').filter(Boolean);
    return decodeURIComponent(parts[parts.length - 1] || category)
      .replace(/_/g, ' ')
      .replace(/%26/g, '&');
  }
}
