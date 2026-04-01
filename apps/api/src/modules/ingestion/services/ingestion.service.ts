import { Injectable, Logger } from '@nestjs/common';
import { PriceSource } from '@valuetrack/shared-types';
import { ProductListingsService } from '@modules/retailers/services';
import { ProductsService } from '@modules/products/services';
import { CurrentPricesService, PriceHistoriesService } from '@modules/pricing/services';
import { DiscoveredProductsRepository } from '../repositories';
import { IRetailerAdapter, ScrapedProduct, ScrapeResult, IngestionRunSummary } from '../interfaces';

interface IngestionRunOptions {
  assertCanContinue?: () => Promise<void>;
}

// ─── SCRAPING FLOW — STEP 3 (Worker Container) — CORE ORCHESTRATOR ──────────
//
// This is the CENTRAL SERVICE that orchestrates the entire scraping pipeline.
// It runs inside the Worker container and is called by IngestionProcessor.
//
// For each registered adapter, it:
//   1. Calls adapter.scrape() → fetches products from the retailer website
//   2. For each scraped product, runs a 3-step matching pipeline:
//      a. SKU match: look up product_listings by (retailer_sku, supermarket_id)
//      b. Fuzzy match: pg_trgm similarity search on products.name
//      c. No match: insert into discovered_products as 'pending' for admin review
//   3. If matched (step a or b): dedup check + upsert current_prices + insert price_histories
//
// Tables written:
//   - discovered_products  → unmatched products staged for admin review
//   - current_prices       → latest price per product_listing (only if SKU matched)
//   - price_histories      → append-only price log (only if SKU matched & not deduped)
//   - job_runs             → lifecycle tracking (via BaseWorkerProcessor, not here)
//
// Tables read:
//   - product_listings     → SKU match lookup
//   - products             → fuzzy name match via pg_trgm
// ─────────────────────────────────────────────────────────────────────────────
@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);
  // Map of supermarketId → adapter instance. Populated at startup by IngestionModule.onModuleInit()
  private readonly adapters = new Map<string, IRetailerAdapter>();

  constructor(
    private readonly productListingsService: ProductListingsService,
    private readonly productsService: ProductsService,
    private readonly currentPricesService: CurrentPricesService,
    private readonly priceHistoriesService: PriceHistoriesService,
    private readonly discoveredProductsRepository: DiscoveredProductsRepository,
  ) {}

  /**
   * Register a retailer adapter for use during ingestion runs.
   */
  registerAdapter(adapter: IRetailerAdapter): void {
    this.adapters.set(adapter.supermarketId, adapter);
    this.logger.log(`Registered adapter: ${adapter.name} (${adapter.supermarketId})`);
  }

  /**
   * Run ingestion for a specific supermarket, or all registered adapters.
   */
  async runIngestion(
    supermarketId?: string,
    options?: IngestionRunOptions,
  ): Promise<IngestionRunSummary[]> {
    const targets = supermarketId
      ? ([this.adapters.get(supermarketId)].filter(Boolean) as IRetailerAdapter[])
      : Array.from(this.adapters.values());

    if (targets.length === 0) {
      this.logger.warn(
        `No adapters found for ingestion${supermarketId ? ` (supermarketId=${supermarketId})` : ''}`,
      );
      return [];
    }

    const summaries: IngestionRunSummary[] = [];

    for (const adapter of targets) {
      await options?.assertCanContinue?.();
      const summary = await this.runAdapterIngestion(adapter, options);
      summaries.push(summary);
    }

    return summaries;
  }

  /**
   * Run the full ingestion pipeline for a single adapter:
   *  1. Scrape products
   *  2. For each: SKU match → fuzzy match → stage as discovered
   *  3. Dedup check → upsert prices
   */
  private async runAdapterIngestion(
    adapter: IRetailerAdapter,
    options?: IngestionRunOptions,
  ): Promise<IngestionRunSummary> {
    const start = Date.now();
    let pricesUpdated = 0;
    let pricesSkippedDedup = 0;
    let discoveredNew = 0;
    const errors: string[] = [];

    let scrapeResult: ScrapeResult;

    try {
      await options?.assertCanContinue?.();
      scrapeResult = await adapter.scrape();
      errors.push(...scrapeResult.errors);
    } catch (err) {
      const msg = `Adapter ${adapter.name} scrape failed: ${err instanceof Error ? err.message : String(err)}`;
      this.logger.error(msg);
      return {
        supermarketId: adapter.supermarketId,
        adapterName: adapter.name,
        totalScraped: 0,
        pricesUpdated: 0,
        pricesSkippedDedup: 0,
        discoveredNew: 0,
        errors: [msg],
        durationMs: Date.now() - start,
      };
    }

    this.logger.log(`[${adapter.name}] Scrape returned ${scrapeResult.products.length} products`);

    const batchId = `${adapter.name}-${new Date().toISOString().slice(0, 10)}-${Date.now()}`;
    const now = new Date();

    for (const product of scrapeResult.products) {
      try {
        await options?.assertCanContinue?.();
        const result = await this.processScrapedProduct(
          product,
          adapter.supermarketId,
          batchId,
          now,
        );

        if (result === 'updated') pricesUpdated++;
        else if (result === 'dedup') pricesSkippedDedup++;
        else if (result === 'discovered') discoveredNew++;
      } catch (err) {
        // Re-throw stop signals so they terminate the loop immediately
        if (err instanceof Error && err.name === 'StopRequestedError') {
          throw err;
        }
        const msg = `Error processing ${product.retailerSku}: ${err instanceof Error ? err.message : String(err)}`;
        this.logger.error(msg);
        errors.push(msg);
      }
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `[${adapter.name}] Ingestion complete: ${pricesUpdated} updated, ${pricesSkippedDedup} dedup, ${discoveredNew} discovered, ${errors.length} errors (${durationMs}ms)`,
    );

    return {
      supermarketId: adapter.supermarketId,
      adapterName: adapter.name,
      totalScraped: scrapeResult.products.length,
      pricesUpdated,
      pricesSkippedDedup,
      discoveredNew,
      errors,
      durationMs,
    };
  }

  /**
   * Process a single scraped product:
   *  1. SKU match against product_listings
   *  2. Fuzzy name match via pg_trgm
   *  3. Stage as discovered product if no match
   *  4. Dedup check + price upsert if matched
   */
  private async processScrapedProduct(
    product: ScrapedProduct,
    supermarketId: string,
    batchId: string,
    observedAt: Date,
  ): Promise<'updated' | 'dedup' | 'discovered'> {
    // ── MATCHING STEP 0: Barcode match ────────────────────────────────────
    // If the scraped product has a barcode, check whether any canonical product
    // already has this barcode. If so, create a listing and go to price upsert.
    if (product.barcode) {
      const productByBarcode = await this.productsService.findByBarcode(product.barcode);
      if (productByBarcode) {
        const existingListing = await this.productListingsService.findByRetailerSkuAndSupermarket(
          product.retailerSku,
          supermarketId,
        );
        if (existingListing) {
          // Backfill barcode on existing listing if it was missing
          if (product.barcode && !existingListing.barcode) {
            await this.productListingsService.update(existingListing.productListingId, {
              barcode: product.barcode,
            });
          }
          // Propagate barcode to canonical product if missing
          if (product.barcode && !productByBarcode.barcode) {
            await this.productsService.update(productByBarcode.productId, {
              barcode: product.barcode,
            });
          }
          return this.upsertPrice(existingListing.productListingId, product, batchId, observedAt);
        }
        const newListing = await this.productListingsService.create({
          productId: productByBarcode.productId,
          supermarketId,
          retailerSku: product.retailerSku,
          sourceUrl: product.sourceUrl,
          barcode: product.barcode,
        });
        return this.upsertPrice(newListing.productListingId, product, batchId, observedAt);
      }
    }

    // ── MATCHING STEP 1: Exact SKU match ──────────────────────────────────
    // Query: SELECT * FROM product_listings WHERE retailer_sku = ? AND supermarket_id = ?
    // If a listing exists, the product is already known → go to price upsert.
    const listingBySku = await this.productListingsService.findByRetailerSkuAndSupermarket(
      product.retailerSku,
      supermarketId,
    );

    if (listingBySku) {
      // Backfill barcode on existing listing if scraped product now has one
      if (product.barcode && !listingBySku.barcode) {
        await this.productListingsService.update(listingBySku.productListingId, {
          barcode: product.barcode,
        });
      }
      // Propagate barcode to canonical product if missing
      if (product.barcode && listingBySku.productId) {
        const linkedProduct = await this.productsService.findById(listingBySku.productId);
        if (linkedProduct && !linkedProduct.barcode) {
          await this.productsService.update(listingBySku.productId, { barcode: product.barcode });
        }
      }
      // Product is known → dedup check + upsert current_prices + insert price_histories
      return this.upsertPrice(listingBySku.productListingId, product, batchId, observedAt);
    }

    // ── MATCHING STEP 2: Fuzzy name match (pg_trgm) ──────────────────────
    // Query: SELECT * FROM products WHERE similarity(name, ?) > 0.3 ORDER BY similarity DESC
    // Uses brand-aware scoring (70% name + 30% brand) when brand is available.
    const similarProducts = await this.productsService.findBySimilarNameAndBrand(
      product.name,
      product.brand,
    );

    if (similarProducts.length > 0) {
      const best = similarProducts[0];

      // Brand-aware confidence check (retailer names like "Jaya Grocer | Store" treated as null)
      const scrapedBrand = this.normalizeBrand(product.brand);
      const bestBrand = this.normalizeBrand(best.brand);
      const brandMatch =
        (!scrapedBrand && !bestBrand) ||
        (scrapedBrand && bestBrand && scrapedBrand === bestBrand);

      if (brandMatch) {
        // High confidence: auto-link by finding or creating a listing for this supermarket.
        // Check first to avoid duplicate listings if the same SKU was already linked.
        const existingListing = await this.productListingsService.findByRetailerSkuAndSupermarket(
          product.retailerSku,
          supermarketId,
        );
        if (existingListing) {
          return this.upsertPrice(existingListing.productListingId, product, batchId, observedAt);
        }
        const newListing = await this.productListingsService.create({
          productId: best.productId,
          supermarketId,
          retailerSku: product.retailerSku,
          sourceUrl: product.sourceUrl,
          barcode: product.barcode,
        });
        return this.upsertPrice(newListing.productListingId, product, batchId, observedAt);
      }

      // Medium confidence: stage as discovered with match candidate for admin review
      await this.discoveredProductsRepository.upsert({
        supermarketId,
        retailerSku: product.retailerSku,
        name: product.name,
        brand: product.brand ?? null,
        price: product.price !== undefined ? String(product.price) : null,
        sourceUrl: product.sourceUrl ?? null,
        categoryHint: product.categoryHint ?? null,
        imageUrl: product.imageUrl ?? null,
        barcode: product.barcode ?? null,
        rawData: product.rawData ?? null,
        matchCandidateProductId: best.productId,
      });
      return 'discovered';
    }

    // ── MATCHING STEP 3: No match — stage as discovered product ──────────
    // INSERT INTO discovered_products (...) ON CONFLICT (supermarket_id, retailer_sku)
    // DO UPDATE SET name=..., price=..., updated_at=now()
    //
    // These products are NEW and unknown to the system. They land here with
    // status='pending' and await admin review. An admin must:
    //   1. Review them via GET /api/v1/discovered-products
    //   2. Create a product record in the products table
    //   3. Create a product_listing linking product → supermarket + retailer_sku
    //   4. On the next scrape, SKU match (step 1) will find the listing and
    //      prices will flow into current_prices + price_histories.
    await this.discoveredProductsRepository.upsert({
      supermarketId,
      retailerSku: product.retailerSku,
      name: product.name,
      brand: product.brand ?? null,
      price: product.price !== undefined ? String(product.price) : null,
      sourceUrl: product.sourceUrl ?? null,
      categoryHint: product.categoryHint ?? null,
      imageUrl: product.imageUrl ?? null,
      barcode: product.barcode ?? null,
      rawData: product.rawData ?? null,
    });

    return 'discovered';
  }

  /**
   * Dedup check + upsert current price + insert price history.
   *
   * This is called ONLY when a scraped product was successfully matched to
   * an existing product_listing (via SKU or fuzzy match).
   *
   * Writes to TWO tables:
   *   1. current_prices  → UPSERT (one row per listing, always latest price)
   *   2. price_histories → INSERT (append-only log of every price observation)
   */
  private async upsertPrice(
    productListingId: string,
    product: ScrapedProduct,
    batchId: string,
    observedAt: Date,
  ): Promise<'updated' | 'dedup'> {
    // Dedup: query price_histories to check if we already recorded a price
    // for this listing today. Prevents duplicate rows if the scrape runs
    // multiple times in one day.
    const alreadyRecorded = await this.priceHistoriesService.existsForListingToday(
      productListingId,
      observedAt,
    );

    if (alreadyRecorded) {
      return 'dedup';
    }

    const priceStr = product.price;
    const observedAtStr = observedAt.toISOString();

    // Write 1: UPSERT into current_prices table
    // This maintains a single "latest price" row per product_listing.
    // INSERT ... ON CONFLICT (product_listing_id) DO UPDATE SET price=..., observed_at=...
    await this.currentPricesService.upsert({
      productListingId,
      price: priceStr,
      currency: product.currency ?? 'MYR',
      observedAt: observedAtStr,
    });

    // Write 2: INSERT into price_histories table
    // Append-only log — one row per observation. Used for price trend analysis.
    await this.priceHistoriesService.create({
      productListingId,
      price: priceStr,
      currency: product.currency ?? 'MYR',
      observedAt: observedAtStr,
      source: PriceSource.SCRAPE,
      sourceBatchId: batchId,
    });

    return 'updated';
  }

  /**
   * Get list of registered adapter names.
   */
  getRegisteredAdapters(): { name: string; supermarketId: string }[] {
    return Array.from(this.adapters.values()).map((a) => ({
      name: a.name,
      supermarketId: a.supermarketId,
    }));
  }

  getAdapterMap(): Map<string, IRetailerAdapter> {
    return this.adapters;
  }

  /**
   * Normalize a brand value: strip retailer/store names that were incorrectly
   * stored as brands (e.g. Shopify vendor field like "Jaya Grocer | Online Store KL").
   */
  private normalizeBrand(brand: string | undefined | null): string | null {
    if (!brand) return null;
    const trimmed = brand.trim();
    if (!trimmed) return null;
    if (trimmed.includes(' | ')) return null;
    const lower = trimmed.toLowerCase();
    if (lower.includes('jaya grocer') || lower.includes('trendcell')) return null;
    return lower;
  }
}
