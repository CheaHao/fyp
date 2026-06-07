import { Injectable, Logger } from '@nestjs/common';
import { PriceSource } from '@valuetrack/shared-types';
import { ProductListingsService } from '@modules/retailers/services';
import { ProductListingsRepository } from '@modules/retailers/repositories';
import { ProductsService } from '@modules/products/services';
import { CurrentPricesService, PriceHistoriesService } from '@modules/pricing/services';
import { CurrentPricesRepository, PriceHistoriesRepository } from '@modules/pricing/repositories';
import { AlertCheckerService } from '@modules/alerts/services';
import { DiscoveredProductsRepository } from '../repositories';
import { IRetailerAdapter, ScrapedProduct, ScrapeResult, IngestionRunSummary } from '../interfaces';
import { ProductListing } from '@modules/retailers/interfaces';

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

  // In-memory cache of scrape results keyed by ingestion jobId → supermarketId → ScrapeResult.
  // Populated during ingestion, consumed by seed-products (same worker process).
  private readonly scrapeCache = new Map<string, Map<string, ScrapeResult>>();

  constructor(
    private readonly productListingsService: ProductListingsService,
    private readonly productsService: ProductsService,
    private readonly currentPricesService: CurrentPricesService,
    private readonly priceHistoriesService: PriceHistoriesService,
    private readonly discoveredProductsRepository: DiscoveredProductsRepository,
    // Direct repository access for batch operations (skip service-layer validation
    // since the ingestion pipeline already verifies data integrity)
    private readonly productListingsRepository: ProductListingsRepository,
    private readonly priceHistoriesRepository: PriceHistoriesRepository,
    private readonly currentPricesRepository: CurrentPricesRepository,
    private readonly alertCheckerService: AlertCheckerService,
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
   * When multiple adapters are targeted, they run in PARALLEL for speed.
   * Rate limiting is handled at the HTTP layer (shared p-queue in ScraperHttpService).
   *
   * Called by IngestionProcessor.process() — never directly from the API container.
   *
   * @param supermarketId  If provided, only scrape that retailer. Omit for all adapters.
   * @param options.assertCanContinue  Async callback checked before each adapter and
   *   between slow-path products. Throws StopRequestedError when an admin has
   *   issued a stop via POST /api/v1/ingestion/stop.
   * @param options.jobId  BullMQ job ID — used as the key for scrapeCache so the
   *   auto-chained seed job can retrieve raw scrape results from the same process.
   */
  async runIngestion(
    supermarketId?: string,
    options?: IngestionRunOptions & { jobId?: string },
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

    // Run adapters SEQUENTIALLY — one at a time — to cap peak memory.
    //
    // Running all adapters in parallel held every adapter's full ScrapeResult
    // (tens of thousands of product objects) in memory at once, AND spun up
    // AEON's Chromium instance alongside the HTTP adapters. On a 3 GB worker
    // container this peaked over the cgroup limit and the kernel OOM-killed the
    // process mid-run, leaving jobs stuck. Sequential execution bounds peak
    // memory to a single adapter's working set; each adapter's scrape data is
    // eligible for GC once its iteration completes. The per-hostname rate
    // limiting is unaffected (different sites never contended anyway).
    //
    // One adapter failing (e.g. AEON DataDome ban) must not abort the rest, so
    // each iteration is wrapped — non-stop errors are logged and skipped, while
    // a StopRequestedError propagates to halt the whole run.
    const summaries: IngestionRunSummary[] = [];
    for (const adapter of targets) {
      try {
        await options?.assertCanContinue?.();
        const summary = await this.runAdapterIngestion(adapter, options, options?.jobId);
        summaries.push(summary);
      } catch (err) {
        if (err instanceof Error && err.name === 'StopRequestedError') {
          throw err;
        }
        this.logger.error(`Adapter failed: ${err}`);
      }

      // Encourage prompt reclamation of the just-finished adapter's working set
      // before the next adapter allocates its own. Best-effort: only runs when
      // Node was started with --expose-gc.
      if (typeof global.gc === 'function') {
        global.gc();
      }
    }

    return summaries;
  }

  /**
   * Run the full ingestion pipeline for a single adapter:
   *
   * OPTIMIZED PIPELINE (3 phases):
   *
   * Phase 1 — PRE-LOAD (2 queries):
   *   Load ALL existing listings for this supermarket into an in-memory Map.
   *   Load ALL listing IDs that already have today's price history into a Set.
   *   This eliminates N+1 query patterns (was: 4-6 DB queries per product).
   *
   * Phase 2 — FAST PATH (in-memory, then batch write):
   *   For products whose SKU already exists in the listings map:
   *   - Skip if already in today's dedup set
   *   - Otherwise, collect for batch price write
   *   Then batch-write all prices in 2 operations (current_prices + price_histories).
   *
   * Phase 3 — SLOW PATH (individual queries):
   *   For products NOT matching by SKU (new/unknown products):
   *   - Try barcode match → fuzzy match → stage as discovered
   *   - These are typically a small fraction after initial seeding
   */
  private async runAdapterIngestion(
    adapter: IRetailerAdapter,
    options?: IngestionRunOptions,
    jobId?: string,
  ): Promise<IngestionRunSummary> {
    const start = Date.now();
    let pricesUpdated = 0;
    let pricesSkippedDedup = 0;
    let discoveredNew = 0;
    const errors: string[] = [];

    // ── SCRAPE ────────────────────────────────────────────────────────────
    let scrapeResult: ScrapeResult;

    try {
      await options?.assertCanContinue?.();
      scrapeResult = await adapter.scrape();
      errors.push(...scrapeResult.errors);

      // Cache raw scrape results for the seed-products job (same worker process).
      if (jobId) {
        this.cacheScrapeResult(jobId, adapter.supermarketId, scrapeResult);
      }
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

    // ── DEDUP SCRAPED PRODUCTS ─────────────────────────────────────────────
    // Adapters that iterate categories (Lotus, Mydin) may return the same
    // retailerSku multiple times because a product appears in multiple
    // category pages (e.g. "Dairy" and "Promotions"). Deduplicate by SKU —
    // last occurrence wins because later categories often carry more specific
    // breadcrumb/category hints that improve CategoryHintMapService accuracy.
    const deduplicatedMap = new Map<string, ScrapedProduct>();
    for (const product of scrapeResult.products) {
      deduplicatedMap.set(product.retailerSku, product);
    }
    const uniqueProducts = Array.from(deduplicatedMap.values());
    const dupsRemoved = scrapeResult.products.length - uniqueProducts.length;
    if (dupsRemoved > 0) {
      this.logger.log(
        `[${adapter.name}] Deduplicated ${dupsRemoved} duplicate SKUs (${scrapeResult.products.length} → ${uniqueProducts.length})`,
      );
    }

    const batchId = `${adapter.name}-${new Date().toISOString().slice(0, 10)}-${Date.now()}`;
    const now = new Date();

    // ── PHASE 1: PRE-LOAD (2 queries instead of ~N*4) ────────────────────
    const preloadStart = Date.now();

    // Load all existing listings for this supermarket → Map<retailerSku, listing>
    const listingsMap = new Map<string, ProductListing>();
    const allListings = await this.productListingsRepository.findAllBySupermarketId(
      adapter.supermarketId,
    );
    for (const listing of allListings) {
      if (listing.retailerSku) {
        listingsMap.set(listing.retailerSku, listing);
      }
    }

    // Load all listing IDs that already have today's price → Set<listingId>
    const allListingIds = allListings.map((l) => l.productListingId);
    const dedupSet = await this.priceHistoriesRepository.findListingIdsWithHistoryOnDate(
      allListingIds,
      now,
    );

    this.logger.log(
      `[${adapter.name}] Pre-loaded ${listingsMap.size} listings, ${dedupSet.size} deduped (${Date.now() - preloadStart}ms)`,
    );

    // ── PHASE 2: FAST PATH — SKU-matched products (batch) ────────────────
    const batchPriceWrites: {
      productListingId: string;
      productId: string;
      price: string;
      currency: string;
    }[] = [];
    const unmatchedProducts: ScrapedProduct[] = [];
    // Track listing IDs already queued for batch write to prevent duplicate
    // price_history rows within a single scrape run. This guards against the
    // rare case where an adapter returns the same SKU twice (e.g. a product
    // in two promotions) after category-level dedup above.
    const batchSeenListings = new Set<string>();

    for (const product of uniqueProducts) {
      const listing = listingsMap.get(product.retailerSku);
      if (listing) {
        // SKU matched — check dedup in memory (no DB query)
        if (
          dedupSet.has(listing.productListingId) ||
          batchSeenListings.has(listing.productListingId)
        ) {
          pricesSkippedDedup++;
        } else {
          batchSeenListings.add(listing.productListingId);
          batchPriceWrites.push({
            productListingId: listing.productListingId,
            productId: listing.productId,
            price: String(product.price),
            currency: product.currency ?? 'MYR',
          });
        }
      } else {
        // No SKU match — needs individual processing (barcode/fuzzy/discovered)
        unmatchedProducts.push(product);
      }
    }

    // Batch write all SKU-matched prices (2 bulk queries instead of N*2).
    // batchWritePrices() runs upsertBatch(current_prices) and createBatch(price_histories)
    // in parallel via Promise.all — both are independent writes to different tables.
    if (batchPriceWrites.length > 0) {
      try {
        await this.batchWritePrices(batchPriceWrites, batchId, now);
        pricesUpdated += batchPriceWrites.length;

        // Trigger alert evaluation for every batch-written price.
        // Process in chunks of 50 to avoid exhausting the DB connection pool
        // while still being much faster than the original sequential await loop
        // (17K × 3ms sequential = ~50 min; 50-wide batches ≈ 1 min).
        const ALERT_CHUNK_SIZE = 50;
        for (let i = 0; i < batchPriceWrites.length; i += ALERT_CHUNK_SIZE) {
          const chunk = batchPriceWrites.slice(i, i + ALERT_CHUNK_SIZE);
          await Promise.all(
            chunk.map((write) =>
              this.alertCheckerService.checkPrice(write.productId, write.price, now),
            ),
          );
        }
      } catch (err) {
        const msg = `Batch price write failed: ${err instanceof Error ? err.message : String(err)}`;
        this.logger.error(`[${adapter.name}] ${msg}`);
        errors.push(msg);
      }
    }

    this.logger.log(
      `[${adapter.name}] Fast path: ${batchPriceWrites.length} batch-written, ${pricesSkippedDedup} deduped, ${unmatchedProducts.length} unmatched`,
    );

    // ── PHASE 3: SLOW PATH — unmatched products (parallel chunks) ────────
    // Each unmatched product needs 3-6 sequential DB round-trips (barcode +
    // SKU + fuzzy pg_trgm match, then create/upsert). Done one-at-a-time this
    // was ~57 products/min — hours for a full catalog's worth of new SKUs.
    // The per-product work is independent and read-heavy, so process in
    // concurrent chunks. Chunk size is kept under the DB pool (max: 20) so the
    // concurrent queries don't exhaust connections and hit connectionTimeout.
    // ~12x faster than one-at-a-time. Stop checks run per chunk so admin
    // cancellation still terminates promptly.
    const SLOW_CHUNK_SIZE = 12;
    for (let i = 0; i < unmatchedProducts.length; i += SLOW_CHUNK_SIZE) {
      await options?.assertCanContinue?.();
      const chunk = unmatchedProducts.slice(i, i + SLOW_CHUNK_SIZE);

      const results = await Promise.allSettled(
        chunk.map((product) =>
          this.processScrapedProduct(product, adapter.supermarketId, batchId, now),
        ),
      );

      for (let j = 0; j < results.length; j++) {
        const r = results[j];
        if (r.status === 'fulfilled') {
          if (r.value === 'updated') pricesUpdated++;
          else if (r.value === 'dedup') pricesSkippedDedup++;
          else if (r.value === 'discovered') discoveredNew++;
        } else {
          // Re-throw stop signals so they terminate the loop immediately
          if (r.reason instanceof Error && r.reason.name === 'StopRequestedError') {
            throw r.reason;
          }
          const msg = `Error processing ${chunk[j].retailerSku}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`;
          this.logger.error(msg);
          errors.push(msg);
        }
      }
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `[${adapter.name}] Ingestion complete: ${pricesUpdated} updated, ${pricesSkippedDedup} dedup, ${discoveredNew} discovered, ${errors.length} errors (${durationMs}ms)`,
    );

    // Free this adapter's cached scrape products if it discovered nothing new.
    // The scrapeCache only exists so the seed phase can re-match DISCOVERED
    // products; when discoveredNew === 0 (the steady state after initial
    // seeding) the cached product array is pure dead weight that would
    // otherwise pin tens of thousands of objects in memory for the whole run.
    if (discoveredNew === 0 && jobId) {
      this.dropCachedAdapterResult(jobId, adapter.supermarketId);
    }

    return {
      supermarketId: adapter.supermarketId,
      adapterName: adapter.name,
      totalScraped: uniqueProducts.length,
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
          return this.upsertPrice(existingListing.productListingId, productByBarcode.productId, product, batchId, observedAt);
        }
        // Use findOrCreate (INSERT ... ON CONFLICT DO NOTHING) instead of a
        // plain create so concurrent slow-path chunks can't collide on the
        // same (retailer_sku, supermarket_id) unique constraint.
        const newListing = await this.productListingsRepository.findOrCreateBySkuAndSupermarket({
          productId: productByBarcode.productId,
          supermarketId,
          retailerSku: product.retailerSku,
          sourceUrl: product.sourceUrl ?? null,
          barcode: product.barcode ?? null,
        });
        return this.upsertPrice(newListing.productListingId, productByBarcode.productId, product, batchId, observedAt);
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
      return this.upsertPrice(listingBySku.productListingId, listingBySku.productId, product, batchId, observedAt);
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
        (!scrapedBrand && !bestBrand) || (scrapedBrand && bestBrand && scrapedBrand === bestBrand);

      if (brandMatch) {
        // High confidence: brand matches (or both null) → auto-link.
        // findOrCreateBySkuAndSupermarket uses INSERT ... ON CONFLICT DO NOTHING
        // to handle the race where two parallel adapter runs both see the same
        // new SKU for the first time; only one INSERT succeeds, both get the row.
        const listing = await this.productListingsRepository.findOrCreateBySkuAndSupermarket({
          productId: best.productId,
          supermarketId,
          retailerSku: product.retailerSku,
          sourceUrl: product.sourceUrl ?? null,
          barcode: product.barcode ?? null,
        });
        return this.upsertPrice(listing.productListingId, best.productId, product, batchId, observedAt);
      }

      // Medium confidence: fuzzy name matched but brands differ.
      // Rather than auto-linking (could be a different product with a similar name),
      // stage as discovered with the best candidate attached.
      // The admin sees the candidate pre-filled in the review UI and can
      // confirm or reject the link with one click.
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
    productId: string,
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

    // Check alert rules for this product (enqueues async job if rules exist)
    await this.alertCheckerService.checkPrice(productId, String(priceStr), observedAt);

    return 'updated';
  }

  /**
   * Batch write prices for SKU-matched products.
   * Writes to current_prices (upsert) and price_histories (insert) in bulk,
   * bypassing per-row service validation since the listings are pre-verified.
   */
  private async batchWritePrices(
    writes: { productListingId: string; price: string; currency: string }[],
    batchId: string,
    observedAt: Date,
  ): Promise<void> {
    const currentPriceBatch = writes.map((w) => ({
      productListingId: w.productListingId,
      price: w.price,
      currency: w.currency,
      observedAt,
    }));

    const historyBatch = writes.map((w) => ({
      productListingId: w.productListingId,
      price: w.price,
      currency: w.currency,
      observedAt,
      source: PriceSource.SCRAPE,
      sourceBatchId: batchId,
    }));

    // Run both batch operations in parallel
    await Promise.all([
      this.currentPricesRepository.upsertBatch(currentPriceBatch),
      this.priceHistoriesRepository.createBatch(historyBatch),
    ]);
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

  // ─── Scrape Cache (ingestion → seed hand-off) ──────────────────────────

  cacheScrapeResult(jobId: string, supermarketId: string, result: ScrapeResult): void {
    let jobCache = this.scrapeCache.get(jobId);
    if (!jobCache) {
      jobCache = new Map();
      this.scrapeCache.set(jobId, jobCache);
    }
    jobCache.set(supermarketId, result);
    this.logger.log(
      `Cached scrape results for job ${jobId}, adapter ${result.adapterName} (${result.products.length} products)`,
    );
  }

  getCachedScrapeResults(jobId: string): Map<string, ScrapeResult> | undefined {
    return this.scrapeCache.get(jobId);
  }

  /**
   * Drop a single adapter's cached scrape result mid-run to release memory.
   * Called when an adapter discovered no new products, so its product list is
   * no longer needed by the downstream seed phase. If this empties the job's
   * cache map, the map itself is removed too.
   */
  dropCachedAdapterResult(jobId: string, supermarketId: string): void {
    const jobCache = this.scrapeCache.get(jobId);
    if (!jobCache) return;
    if (jobCache.delete(supermarketId)) {
      this.logger.log(
        `Dropped cached scrape result for job ${jobId}, supermarket ${supermarketId} (no new products)`,
      );
    }
    if (jobCache.size === 0) {
      this.scrapeCache.delete(jobId);
    }
  }

  clearScrapeCache(jobId: string): void {
    if (this.scrapeCache.delete(jobId)) {
      this.logger.log(`Cleared scrape cache for job ${jobId}`);
    }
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
