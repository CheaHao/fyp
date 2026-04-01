import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperHttpService } from '../services/scraper-http.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

// ─── SCRAPING FLOW — STEP 4 (Worker Container) — RETAILER ADAPTER ──────────
//
// This adapter scrapes Jaya Grocer's product catalog via their public Shopify API.
// Jaya Grocer runs on Shopify, which exposes /products.json as a paginated API.
//
// Called by: IngestionService.runAdapterIngestion() → adapter.scrape()
//
// Scraping strategy:
//   - HTTP-only (no headless browser needed) — uses ScraperHttpService
//   - Paginates: GET /products.json?page=1&limit=250, page=2, page=3...
//   - Stops when: empty response OR maxPages reached OR error
//   - Rate-limited: p-queue with 2s interval + ±30% jitter
//   - Cached: responses cached on disk for 1h to avoid re-fetching during dev
//
// Each Shopify product may have multiple variants (sizes/flavours).
// Each variant becomes a separate ScrapedProduct with its own retailerSku.
//
// Output: ScrapeResult { products: ScrapedProduct[], pagesScraped, errors }
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Shopify products.json API response shape.
 */
interface ShopifyProduct {
  id: number;
  title: string;
  vendor: string;
  product_type: string;
  handle: string;
  images?: { src: string }[];
  variants: ShopifyVariant[];
}

interface ShopifyVariant {
  id: number;
  sku: string;
  price: string;
  title: string;
}

interface ShopifyProductsResponse {
  products: ShopifyProduct[];
}

@Injectable()
export class JayaGrocerAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(JayaGrocerAdapter.name);
  readonly name = 'jaya-grocer';

  /** Must be set via config or seeded in DB — the supermarket_id for Jaya Grocer */
  readonly supermarketId: string;

  private readonly baseUrl: string;

  constructor(
    private readonly scraperHttp: ScraperHttpService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.get<string>('JAYA_GROCER_SUPERMARKET_ID', '');
    this.baseUrl = this.configService.get<string>('JAYA_GROCER_BASE_URL', 'https://jayagrocer.com');
    if (!this.supermarketId) {
      this.logger.warn('JAYA_GROCER_SUPERMARKET_ID not set — adapter will be skipped');
    }
  }

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const allProducts: ScrapedProduct[] = [];
    const errors: string[] = [];
    const maxPages = this.scraperHttp.maxPagesLimit;
    let page = 1;

    this.logger.log(
      `Starting Jaya Grocer scrape (maxPages=${maxPages}, dryRun=${this.scraperHttp.isDryRun})`,
    );

    while (page <= maxPages) {
      try {
        const url = `${this.baseUrl}/products.json?page=${page}&limit=250`;
        const data = await this.scraperHttp.fetchJson<ShopifyProductsResponse>(url);

        if (!data?.products || data.products.length === 0) {
          this.logger.log(`No more products at page ${page}, stopping.`);
          page++;
          break;
        }

        for (const product of data.products) {
          const scraped = this.mapProduct(product);
          if (scraped.length > 0) {
            allProducts.push(...scraped);
          }
        }

        this.logger.log(
          `Page ${page}: ${data.products.length} products (${allProducts.length} total variants)`,
        );
        page++;
      } catch (err) {
        const msg = `Error scraping page ${page}: ${err instanceof Error ? err.message : String(err)}`;
        this.logger.error(msg);
        errors.push(msg);
        // Stop on error — don't hammer the server
        break;
      }
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `Jaya Grocer scrape complete: ${allProducts.length} products, ${page - 1} pages, ${durationMs}ms`,
    );

    return {
      supermarketId: this.supermarketId,
      adapterName: this.name,
      products: allProducts,
      pagesScraped: page - 1,
      durationMs,
      errors,
    };
  }

  /**
   * Map a Shopify product (with variants) into ScrapedProduct entries.
   * Each variant becomes a separate ScrapedProduct.
   */
  private mapProduct(shopifyProduct: ShopifyProduct): ScrapedProduct[] {
    const results: ScrapedProduct[] = [];
    const brand = this.extractBrand(shopifyProduct.vendor);

    for (const variant of shopifyProduct.variants) {
      const price = parseFloat(variant.price);
      if (isNaN(price) || price <= 0) continue;

      const sku = variant.sku || `${shopifyProduct.id}-${variant.id}`;

      results.push({
        retailerSku: sku,
        name:
          shopifyProduct.variants.length > 1
            ? `${shopifyProduct.title} - ${variant.title}`
            : shopifyProduct.title,
        brand,
        price,
        currency: 'MYR',
        sourceUrl: `${this.baseUrl}/products/${shopifyProduct.handle}`,
        categoryHint: shopifyProduct.product_type || undefined,
        imageUrl: shopifyProduct.images?.[0]?.src || undefined,
        rawData: {
          shopifyProductId: shopifyProduct.id,
          shopifyVariantId: variant.id,
          handle: shopifyProduct.handle,
          vendor: shopifyProduct.vendor || null,
        },
      });
    }

    return results;
  }

  /**
   * Extract a real product brand from the Shopify vendor field.
   * Shopify's vendor is often the store/seller name (e.g. "Jaya Grocer | Online Store KL",
   * "TRENDCELL SDN BHD | Online Store KL") rather than the product brand.
   * Filter these out to avoid creating duplicate products keyed on retailer names.
   */
  private extractBrand(vendor: string | undefined): string | undefined {
    if (!vendor) return undefined;
    const v = vendor.trim();
    if (!v) return undefined;
    // Vendor names containing " | " are store/seller identifiers, not product brands
    if (v.includes(' | ')) return undefined;
    // Known retailer names that appear as vendors
    const lower = v.toLowerCase();
    if (lower.includes('jaya grocer') || lower.includes('trendcell')) return undefined;
    return v;
  }
}
