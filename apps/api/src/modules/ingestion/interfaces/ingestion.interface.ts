// ─── SCRAPING PIPELINE — SHARED TYPES ───────────────────────────────────────
//
// These interfaces define the uniform data contract between the 5 retailer
// adapters and IngestionService.  Every adapter translates its retailer-specific
// wire format (JSON, GraphQL, HTML) into ScrapedProduct[], then hands it off to
// the matching pipeline in IngestionService.runAdapterIngestion().
//
// Pipeline position:
//   adapter.scrape() → ScrapeResult → IngestionService (match + persist)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Represents a single product scraped from a retailer website.
 *
 * Common to all adapters: JayaGrocer, Lotus, AEON, Mydin, Pandan.
 * Each adapter maps its retailer-specific HTML/JSON response into this shape.
 * The ingestion pipeline (IngestionService) consumes these uniformly.
 */
export interface ScrapedProduct {
  /**
   * Retailer-assigned product ID or SKU — unique within a supermarket.
   *
   * Format per adapter:
   *   JayaGrocer → variant.sku  (or `${productId}-${variantId}` fallback)
   *   Lotus      → `lotus-{sku}`
   *   AEON       → `aeon-{gid}`   (GID from product URL slug)
   *   Mydin      → `mydin-{sku}`
   *   Pandan     → OpenCart product_id (numeric string)
   *
   * Used for Step 1 matching (exact SKU lookup in product_listings) and
   * as the ON CONFLICT key in discovered_products upserts.
   */
  retailerSku: string;

  /** Human-readable product name (used for Step 2 pg_trgm fuzzy match) */
  name: string;

  /**
   * Brand name — used for brand-aware scoring in Step 2 fuzzy matching.
   *
   * Shopify adapters (JayaGrocer) sometimes return the store name in the
   * vendor field (e.g. "Jaya Grocer | Online Store KL").  IngestionService
   * normalizes these via normalizeBrand() → null, so brand-aware matching
   * falls back to name-only comparison rather than producing false negatives.
   */
  brand?: string;

  /** Current selling price (numeric — stored as string in DB via Drizzle decimal) */
  price: number;

  /** Currency code. Defaults to 'MYR' if omitted. */
  currency?: string;

  /** Canonical URL to the product page on the retailer's website */
  sourceUrl?: string;

  /**
   * Breadcrumb/category path hint (e.g. "Beverages > Juices").
   * Passed to CategoryHintMapService during product seeding to auto-assign
   * a category without requiring admin input.
   */
  categoryHint?: string;

  /** URL to the product image (stored in product_listings.image_url) */
  imageUrl?: string;

  /**
   * EAN-13 / UPC-A barcode string.
   *
   * Currently only populated by PandanAdapter, which scrapes product detail
   * pages and extracts the barcode from `<li class="product-ean">` HTML.
   *
   * Why it matters:
   *   1. Enables Step 0 (barcode match) — the cheapest and most reliable
   *      matching path, bypassing fuzzy scoring entirely.
   *   2. Allows IngestionService to backfill the barcode onto existing
   *      products/listings that were previously matched without a barcode.
   *   3. Required for SARA aid eligibility sync: SaraEligibilitySyncService
   *      calls the MyKasih API once per barcode to check subsidy status.
   *
   * All other adapters leave this field undefined; they rely on SKU (Step 1)
   * or fuzzy match (Step 2) instead.
   */
  barcode?: string;

  /**
   * Raw adapter-specific payload (JSON-LD, GraphQL node, etc.).
   * Stored in discovered_products.raw_data for admin review and future
   * re-processing without re-scraping.
   */
  rawData?: Record<string, unknown>;
}

/**
 * Result of a single scrape run for one retailer.
 *
 * Returned by every IRetailerAdapter.scrape() call.
 * Consumed by IngestionService.runAdapterIngestion() and cached in
 * scrapeCache for the seed-products hand-off.
 */
export interface ScrapeResult {
  /** Matches IRetailerAdapter.supermarketId */
  supermarketId: string;
  /** Matches IRetailerAdapter.name — used in log lines and summaries */
  adapterName: string;
  /** All products returned by the adapter (may contain cross-category duplicates) */
  products: ScrapedProduct[];
  /** How many paginated pages the adapter fetched */
  pagesScraped: number;
  /** Wall-clock ms for the entire scrape including pagination */
  durationMs: number;
  /**
   * Non-fatal per-page/per-product errors.
   * Fatal errors throw and bubble up to IngestionService.runIngestion()
   * where the adapter is marked as failed in the summary.
   */
  errors: string[];
}

/**
 * Per-adapter summary returned by IngestionService.runAdapterIngestion().
 *
 * Returned as the job's return value from IngestionProcessor.process(),
 * which lets onCompleted() inspect discoveredNew without querying the DB.
 * Also written to job_runs.logs for operator visibility.
 */
export interface IngestionRunSummary {
  supermarketId: string;
  adapterName: string;
  /** Products after intra-batch SKU deduplication */
  totalScraped: number;
  /** Products successfully written to current_prices + price_histories */
  pricesUpdated: number;
  /**
   * Products skipped because a price_history row already exists for today.
   * Non-zero when the cron fires more than once in a calendar day.
   */
  pricesSkippedDedup: number;
  /**
   * Products inserted into discovered_products (no match found).
   * When this is > 0, IngestionProcessor.onCompleted() auto-chains a
   * seed-products job to create canonical product records.
   */
  discoveredNew: number;
  errors: string[];
  durationMs: number;
}

/**
 * Adapter interface — each retailer must implement this.
 *
 * Implementations registered via IngestionModule.onModuleInit() call
 * IngestionService.registerAdapter(adapter). The service stores them in a
 * Map<supermarketId, IRetailerAdapter> and iterates them in runIngestion().
 */
export interface IRetailerAdapter {
  /** Human-readable adapter name, e.g. "jaya-grocer" — appears in logs and summaries */
  readonly name: string;

  /**
   * UUID of the supermarket record this adapter maps to.
   * Must match a row in the supermarkets table.
   * Configured via environment variable (e.g. JAYA_GROCER_SUPERMARKET_ID).
   */
  readonly supermarketId: string;

  /**
   * Fetch all available products from the retailer website.
   *
   * Implementations are responsible for:
   *   - Paginating through all available pages
   *   - Rate-limiting outbound HTTP requests (via ScraperHttpService.fetchJson)
   *   - Mapping retailer-specific response shapes to ScrapedProduct[]
   *   - Collecting non-fatal per-page errors into ScrapeResult.errors
   *   - Throwing for fatal errors (auth failure, site unreachable) so
   *     IngestionService can mark the adapter as failed
   */
  scrape(): Promise<ScrapeResult>;
}

/**
 * BullMQ job payload for ingestion jobs.
 *
 * Enqueued by IngestionController.triggerIngestion() and consumed by
 * IngestionProcessor.process().  All fields are optional to support both
 * manual triggers (all fields present) and scheduled cron triggers
 * (only supermarketId may be set).
 */
export interface IngestionJobData {
  /** If set, scrape only this supermarket. Omit to scrape all adapters. */
  supermarketId?: string;
  /** 'manual' | 'scheduled' | 'event' — recorded in job_runs for audit */
  triggerType?: string;
  /** userId of the admin who triggered the job — recorded in job_runs */
  userId?: string;
}
