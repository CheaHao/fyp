/**
 * Represents a single product scraped from a retailer website.
 */
export interface ScrapedProduct {
  retailerSku: string;
  name: string;
  brand?: string;
  price: number;
  currency?: string;
  sourceUrl?: string;
  categoryHint?: string;
  imageUrl?: string;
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
