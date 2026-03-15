import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperHttpService } from '../services/scraper-http.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

// ─── SCRAPING FLOW — STEP 4 (Worker Container) — RETAILER ADAPTER ──────────
//
// This adapter scrapes Mydin's product catalog via their public Magento 2
// GraphQL API at mymgtbe.mydin.my/graphql.
//
// Mydin's website (mydin.my) is a Vue Storefront 2 SPA backed by Magento 2.
// Rather than using a headless browser to scrape the SPA, we query the same
// GraphQL endpoint that the frontend uses — this is faster, more reliable,
// and returns structured JSON data directly.
//
// Called by: IngestionService.runAdapterIngestion() → adapter.scrape()
//
// Scraping strategy:
//   - HTTP-only (no headless browser) — uses ScraperHttpService
//   - Queries the "All Products" category (uid=NTQ=, id=54) which contains ~8000 products
//   - Paginates via Magento's GraphQL currentPage/pageSize (pageSize=50)
//   - Stops when: all pages exhausted OR maxPages API calls reached
//   - Rate-limited: p-queue with 2s interval + ±30% jitter (via ScraperHttpService)
//   - Cached: responses cached on disk for 1h during development
//
// The GraphQL response returns rich product data including:
//   sku, name, price_range (regular + final + discount), categories (full breadcrumb),
//   thumbnail image, stock_status
//
// Output: ScrapeResult { products: ScrapedProduct[], pagesScraped, errors }
//
// Config (env vars):
//   MYDIN_SUPERMARKET_ID   — UUID from supermarkets table (required)
//   MYDIN_GRAPHQL_URL      — Magento GraphQL endpoint (default: https://mymgtbe.mydin.my/graphql)
//   MYDIN_BASE_URL         — Frontend base URL for product links (default: https://www.mydin.my)
//   MYDIN_PAGE_SIZE        — products per GraphQL query (default: 50, Magento max ~50)
//   MYDIN_CATEGORY_UID     — base64-encoded category UID to scrape (default: NTQ= = "All Products")
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Shape of a single product item from Magento 2 GraphQL products query.
 */
interface MagentoProduct {
  uid: string;
  sku: string;
  name: string;
  url_key: string;
  stock_status: string;
  price_range: {
    minimum_price: {
      regular_price: { value: number; currency: string };
      final_price: { value: number; currency: string };
      discount: { amount_off: number; percent_off: number };
    };
  };
  categories?: { uid: string; name: string; url_path: string }[];
  thumbnail?: { url: string; label: string };
  small_image?: { url: string; label: string };
}

/**
 * Shape of the GraphQL products query response.
 */
interface MagentoProductsResponse {
  data: {
    products: {
      total_count: number;
      items: MagentoProduct[];
      page_info: {
        current_page: number;
        page_size: number;
        total_pages: number;
      };
    };
  };
  errors?: { message: string }[];
}

/**
 * The GraphQL query used to fetch paginated products from a category.
 * Returns: sku, name, price_range, categories (breadcrumb), thumbnail, stock_status.
 */
const PRODUCTS_QUERY = `
  query GetProducts($categoryUid: String!, $pageSize: Int!, $currentPage: Int!) {
    products(
      filter: { category_uid: { eq: $categoryUid } }
      pageSize: $pageSize
      currentPage: $currentPage
      sort: { position: ASC }
    ) {
      total_count
      items {
        uid
        sku
        name
        url_key
        stock_status
        price_range {
          minimum_price {
            regular_price { value currency }
            final_price { value currency }
            discount { amount_off percent_off }
          }
        }
        categories {
          uid
          name
          url_path
        }
        thumbnail { url label }
      }
      page_info {
        current_page
        page_size
        total_pages
      }
    }
  }
`;

@Injectable()
export class MydinAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(MydinAdapter.name);
  readonly name = 'mydin';
  readonly supermarketId: string;

  private readonly graphqlUrl: string;
  private readonly baseUrl: string;
  private readonly pageSize: number;
  private readonly categoryUid: string;

  constructor(
    private readonly scraperHttp: ScraperHttpService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.get<string>('MYDIN_SUPERMARKET_ID', '');
    this.graphqlUrl = this.configService.get<string>(
      'MYDIN_GRAPHQL_URL',
      'https://mymgtbe.mydin.my/graphql',
    );
    this.baseUrl = this.configService.get<string>('MYDIN_BASE_URL', 'https://www.mydin.my');
    this.pageSize = Number(this.configService.get('MYDIN_PAGE_SIZE', 50));
    // NTQ= is base64("54") which is the "All Products" category in Mydin's Magento
    this.categoryUid = this.configService.get<string>('MYDIN_CATEGORY_UID', 'NTQ=');

    if (!this.supermarketId) {
      this.logger.warn('MYDIN_SUPERMARKET_ID not set — adapter will be skipped');
    }
  }

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const allProducts: ScrapedProduct[] = [];
    const errors: string[] = [];
    const maxApiCalls = this.scraperHttp.maxPagesLimit;
    let totalApiCalls = 0;
    let currentPage = 1;
    let totalPages = Infinity; // updated after first response

    this.logger.log(
      `Starting Mydin scrape (categoryUid=${this.categoryUid}, pageSize=${this.pageSize}, ` +
        `maxApiCalls=${maxApiCalls}, dryRun=${this.scraperHttp.isDryRun})`,
    );

    try {
      while (currentPage <= totalPages && totalApiCalls < maxApiCalls) {
        const body = {
          query: PRODUCTS_QUERY,
          variables: {
            categoryUid: this.categoryUid,
            pageSize: this.pageSize,
            currentPage,
          },
        };

        // POST to the Magento GraphQL endpoint
        const data = await this.scraperHttp.fetchJson<MagentoProductsResponse>(
          this.graphqlUrl,
          {
            headers: {
              'Content-Type': 'application/json',
              Store: 'default',
            },
          },
          { method: 'POST', body: JSON.stringify(body) },
        );
        totalApiCalls++;

        // Check for GraphQL-level errors
        if (data.errors?.length) {
          const gqlErr = data.errors.map((e) => e.message).join('; ');
          this.logger.error(`GraphQL error on page ${currentPage}: ${gqlErr}`);
          errors.push(`GraphQL error page ${currentPage}: ${gqlErr}`);
          break;
        }

        const productsData = data?.data?.products;
        if (!productsData?.items?.length) {
          this.logger.log(`No products on page ${currentPage}, stopping`);
          break;
        }

        // Update totalPages from the response
        if (productsData.page_info?.total_pages) {
          totalPages = productsData.page_info.total_pages;
        }

        const products = productsData.items
          .map((p) => this.mapProduct(p))
          .filter(Boolean) as ScrapedProduct[];
        allProducts.push(...products);

        this.logger.log(
          `Page ${currentPage}/${totalPages}: returned=${productsData.items.length} ` +
            `mapped=${products.length} (${allProducts.length} total of ${productsData.total_count})`,
        );

        currentPage++;
      }
    } catch (err) {
      const msg = `Error scraping Mydin at page ${currentPage}: ${err instanceof Error ? err.message : String(err)}`;
      this.logger.error(msg);
      errors.push(msg);
    }

    if (totalApiCalls >= maxApiCalls) {
      this.logger.warn(
        `Reached maxApiCalls limit (${maxApiCalls}), stopped at page ${currentPage}`,
      );
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `Mydin scrape complete: ${allProducts.length} products, ${totalApiCalls} API calls, ${durationMs}ms`,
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
   * Map a Magento GraphQL product into a ScrapedProduct.
   * Returns null if the product has no valid price.
   */
  private mapProduct(mgProduct: MagentoProduct): ScrapedProduct | null {
    const price = mgProduct.price_range?.minimum_price?.final_price?.value;
    if (!price || isNaN(price) || price <= 0) return null;

    // Build category hint from the deepest category path
    // e.g. "Food & Beverage > Beverages > Coffee"
    const categoryHint = this.buildCategoryHint(mgProduct.categories);

    return {
      retailerSku: `mydin-${mgProduct.sku}`,
      name: mgProduct.name,
      price,
      currency: mgProduct.price_range.minimum_price.final_price.currency || 'MYR',
      sourceUrl: `${this.baseUrl}/${mgProduct.url_key}`,
      categoryHint,
      imageUrl: mgProduct.thumbnail?.url || mgProduct.small_image?.url || undefined,
      rawData: {
        magentoUid: mgProduct.uid,
        magentoSku: mgProduct.sku,
        regularPrice: mgProduct.price_range.minimum_price.regular_price.value,
        stockStatus: mgProduct.stock_status,
        discount: mgProduct.price_range.minimum_price.discount,
      },
    };
  }

  /**
   * Build a human-readable category breadcrumb from Magento's categories array.
   * Picks the deepest path (longest url_path) and joins category names with " > ".
   * Excludes generic "Menu" and "All Products" from the breadcrumb.
   */
  private buildCategoryHint(
    categories?: { uid: string; name: string; url_path: string }[],
  ): string | undefined {
    if (!categories?.length) return undefined;

    // Find the most specific category (deepest url_path)
    const sorted = [...categories]
      .filter((c) => c.name !== 'Menu' && c.name !== 'All Products')
      .sort((a, b) => (b.url_path?.length || 0) - (a.url_path?.length || 0));

    if (sorted.length === 0) return undefined;

    // The deepest category's url_path already encodes the hierarchy
    // e.g. "menu/all-products/food-beverage/beverages/coffee"
    // But we prefer using the category names for readability
    // If we have multiple categories, build the breadcrumb from the deepest one's ancestors
    const deepest = sorted[0];

    // Collect ancestors: find categories whose url_path is a prefix of deepest's url_path
    const breadcrumb = categories
      .filter(
        (c) =>
          c.name !== 'Menu' && c.name !== 'All Products' && deepest.url_path.startsWith(c.url_path),
      )
      .sort((a, b) => (a.url_path?.length || 0) - (b.url_path?.length || 0))
      .map((c) => c.name);

    return breadcrumb.length > 0 ? breadcrumb.join(' > ') : deepest.name;
  }
}
