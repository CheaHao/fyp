/**
 * Represents a single product scraped from a retailer website.
 *
 * Common to all adapters: JayaGrocer, Lotus, AEON, Mydin, Pandan.
 * Each adapter maps its retailer-specific HTML/JSON response into this shape.
 * The ingestion pipeline (IngestionService) consumes these uniformly.
 */
export interface ScrapedProduct {
  /** Retailer-assigned product ID or SKU (unique per supermarket) */
  retailerSku: string;
  /** Human-readable product name */
  name: string;
  /** Brand name (used for brand-aware fuzzy matching in Step 2) */
  brand?: string;
  /** Current selling price */
  price: number;
  /** Currency code (defaults to 'MYR') */
  currency?: string;
  /** Full URL to the product page on the retailer's website */
  sourceUrl?: string;
  /** Category breadcrumb hint for category classification */
  categoryHint?: string;
  /** URL to the product image */
  imageUrl?: string;
  /**
   * EAN-13 / UPC barcode. Currently only populated by PandanAdapter,
   * which extracts it from <li class="product-ean"> on product detail pages.
   * Enables barcode-first matching (Step 0) and SARA eligibility lookup.
   */
  barcode?: string;
  /** Arbitrary extra data from the scrape (e.g. JSON-LD, category metadata) */
  rawData?: Record<string, unknown>;
}

/**
 * Result of a single scrape run for one retailer.
 */
export interface ScrapeResult {
  supermarketId: string;
  adapterName: string;
  products: ScrapedProduct[];
  pagesScraped: number;
  durationMs: number;
  errors: string[];
}

/**
 * Summary of the full ingestion pipeline for one retailer.
 */
export interface IngestionRunSummary {
  supermarketId: string;
  adapterName: string;
  totalScraped: number;
  pricesUpdated: number;
  pricesSkippedDedup: number;
  discoveredNew: number;
  errors: string[];
  durationMs: number;
}

/**
 * Adapter interface — each retailer must implement this.
 */
export interface IRetailerAdapter {
  /** Human-readable adapter name, e.g. "jaya-grocer" */
  readonly name: string;

  /** The supermarket_id this adapter maps to */
  readonly supermarketId: string;

  /** Scrape products from the retailer website */
  scrape(): Promise<ScrapeResult>;
}

/**
 * Ingestion job data payload for BullMQ.
 */
export interface IngestionJobData {
  supermarketId?: string;
  triggerType?: string;
  userId?: string;
}
