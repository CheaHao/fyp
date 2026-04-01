import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperHttpService } from '../services/scraper-http.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

// ─── SCRAPING FLOW — STEP 4 (Worker Container) — RETAILER ADAPTER ──────────
//
// This adapter scrapes Lotus's (formerly Tesco Malaysia) product catalog via
// their public BFF (Backend-For-Frontend) REST API at api-o2o.lotuss.com.my.
//
// Unlike the original Playwright implementation, this uses direct HTTP calls
// to the same JSON API that the lotuss.com.my React SPA consumes internally.
// This is ~10× faster and more reliable than headless browser scraping.
//
// Called by: IngestionService.runAdapterIngestion() → adapter.scrape()
//
// Scraping strategy:
//   - HTTP-only (no headless browser) — uses ScraperHttpService
//   - Fetches the category tree from the BFF, then iterates main categories
//   - Paginates: GET /product/v2/products?q={offset,limit,filter}, limit=100
//   - Stops when: all category products fetched OR maxPages API calls reached
//   - Rate-limited: p-queue with 2s interval + ±30% jitter (via ScraperHttpService)
//   - Cached: responses cached on disk for 1h during development
//
// The BFF returns rich product data including:
//   sku, name, priceRange (regular + final + loyalty), brand, breadcrumb, images
//
// Output: ScrapeResult { products: ScrapedProduct[], pagesScraped, errors }
//
// Config (env vars):
//   LOTUS_SUPERMARKET_ID  — UUID from supermarkets table (required)
//   LOTUS_API_BASE_URL    — BFF API base (default: https://api-o2o.lotuss.com.my)
//   LOTUS_WEBSITE_CODE    — AEM site code (default: malaysia_hy)
//   LOTUS_PAGE_SIZE       — products per API call (default: 100, max ~100)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lotus BFF product response shape — /product/v2/products
 */
interface LotusBffProduct {
  id: number;
  sku: string;
  urlKey: string;
  name: string;
  stockStatus: string;
  priceRange: {
    minimumPrice: {
      regularPrice: { value: number; currency: string };
      finalPrice: { value: number; currency: string };
      discount: { amountOff: number; percentOff: number };
    };
  };
  breadcrumb?: { id: number; name: string; urlKey: string }[];
  links?: {
    category?: { id: string; name: string; urlKey: string };
    brand?: { id: string; name: string; urlKey: string };
  };
  thumbnailImage?: { url: string };
}

interface LotusBffProductsResponse {
  status: { code: number; message: string };
  meta: { total: number; offset: number; limit: number };
  data: {
    products: LotusBffProduct[];
    sort?: string;
    filters?: unknown[];
    breadcrumb?: unknown[];
    categoryMetaData?: unknown;
  };
}

interface LotusBffCategory {
  id: number;
  name: string;
  urlKey: string;
  children?: LotusBffCategory[];
}

interface LotusBffCategoriesResponse {
  status: number;
  data: LotusBffCategory & { children: LotusBffCategory[] };
}

/**
 * Main grocery-relevant category URL keys to scrape.
 * Non-food categories (AV & Tech, Sports, Office, IT, etc.) are excluded.
 */
const DEFAULT_CATEGORIES = [
  'grocery',
  'fresh-produce',
  'beverages',
  'household',
  'chilled-frozen',
  'health-beauty',
  'baby',
  'bakery',
  'meat-poultry',
  'pets',
];

@Injectable()
export class LotusAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(LotusAdapter.name);
  readonly name = 'lotus';
  readonly supermarketId: string;

  private readonly apiBaseUrl: string;
  private readonly websiteCode: string;
  private readonly pageSize: number;
  private readonly categories: string[];

  /** Required by the Lotus BFF — rejects requests with Accept-Language: * */
  private readonly apiHeaders = { 'Accept-Language': 'en' };

  constructor(
    private readonly scraperHttp: ScraperHttpService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.get<string>('LOTUS_SUPERMARKET_ID', '');
    this.apiBaseUrl = this.configService.get<string>(
      'LOTUS_API_BASE_URL',
      'https://api-o2o.lotuss.com.my',
    );
    this.websiteCode = this.configService.get<string>('LOTUS_WEBSITE_CODE', 'malaysia_hy');
    this.pageSize = Number(this.configService.get('LOTUS_PAGE_SIZE', 100));

    const categoriesJson = this.configService.get<string>('LOTUS_CATEGORIES', '');
    this.categories = categoriesJson ? JSON.parse(categoriesJson) : DEFAULT_CATEGORIES;

    if (!this.supermarketId) {
      this.logger.warn('LOTUS_SUPERMARKET_ID not set — adapter will be skipped');
    }
  }

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const allProducts: ScrapedProduct[] = [];
    const errors: string[] = [];
    const maxApiCalls = this.scraperHttp.maxPagesLimit;
    let totalApiCalls = 0;
    // Dedup across categories — the same product can appear in multiple
    // categories (e.g. "grocery" and "snacks"). Track by SKU.
    const seen = new Set<string>();

    this.logger.log(
      `Starting Lotus scrape (categories=${this.categories.length}, pageSize=${this.pageSize}, ` +
        `maxApiCalls=${maxApiCalls}, dryRun=${this.scraperHttp.isDryRun})`,
    );

    for (const categoryKey of this.categories) {
      if (totalApiCalls >= maxApiCalls) {
        this.logger.warn(`Reached maxApiCalls limit (${maxApiCalls}), stopping early`);
        break;
      }

      let offset = 0;
      let categoryTotal = Infinity; // updated after first response

      try {
        while (offset < categoryTotal && totalApiCalls < maxApiCalls) {
          const q = JSON.stringify({
            offset,
            limit: this.pageSize,
            filter: { categoryUrlKey: categoryKey },
            websiteCode: this.websiteCode,
          });

          const url = `${this.apiBaseUrl}/lotuss-mobile-bff/product/v2/products?q=${encodeURIComponent(q)}`;

          const data = await this.scraperHttp.fetchJson<LotusBffProductsResponse>(url, {
            headers: this.apiHeaders,
          });
          totalApiCalls++;

          const items = data?.data?.products;
          if (!items || items.length === 0) {
            this.logger.log(`[${categoryKey}] No products at offset ${offset}, moving on`);
            break;
          }

          // Use meta.total to know when to stop
          if (data.meta?.total !== undefined) {
            categoryTotal = data.meta.total;
          }

          const products = items.map((p) => this.mapProduct(p, categoryKey)).filter(Boolean);
          for (const product of products as ScrapedProduct[]) {
            if (!seen.has(product.retailerSku)) {
              seen.add(product.retailerSku);
              allProducts.push(product);
            }
          }

          this.logger.log(
            `[${categoryKey}] offset=${offset} returned=${items.length} mapped=${products.length} ` +
              `(${allProducts.length} total, ${categoryTotal} in category)`,
          );

          offset += this.pageSize;
        }
      } catch (err) {
        const msg = `Error scraping category ${categoryKey} at offset ${offset}: ${err instanceof Error ? err.message : String(err)}`;
        this.logger.error(msg);
        errors.push(msg);
        // Continue to next category on error
      }
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `Lotus scrape complete: ${allProducts.length} products, ${totalApiCalls} API calls, ${durationMs}ms`,
    );

    return {
      supermarketId: this.supermarketId,
      adapterName: this.name,
      products: allProducts,
      pagesScraped: totalApiCalls,
      durationMs,
      errors,
    };
  }

  /**
   * Map a Lotus BFF product into a ScrapedProduct.
   * Returns null if the product has no valid price.
   */
  private mapProduct(bffProduct: LotusBffProduct, categoryKey: string): ScrapedProduct | null {
    const price = bffProduct.priceRange?.minimumPrice?.finalPrice?.value;
    if (!price || isNaN(price) || price <= 0) return null;

    // Build category hint from breadcrumb (e.g. "Grocery > Snacks > Fruits, Seeds & Nuts")
    const categoryHint = bffProduct.breadcrumb
      ? bffProduct.breadcrumb.map((b) => b.name).join(' > ')
      : categoryKey;

    return {
      retailerSku: `lotus-${bffProduct.sku}`,
      name: bffProduct.name,
      brand: bffProduct.links?.brand?.name || undefined,
      price,
      currency: bffProduct.priceRange.minimumPrice.finalPrice.currency || 'MYR',
      sourceUrl: `https://www.lotuss.com.my/en/product/${bffProduct.urlKey}`,
      categoryHint,
      imageUrl: bffProduct.thumbnailImage?.url || undefined,
      rawData: {
        lotusProductId: bffProduct.id,
        lotusSku: bffProduct.sku,
        regularPrice: bffProduct.priceRange.minimumPrice.regularPrice.value,
        stockStatus: bffProduct.stockStatus,
        discount: bffProduct.priceRange.minimumPrice.discount,
      },
    };
  }
}
