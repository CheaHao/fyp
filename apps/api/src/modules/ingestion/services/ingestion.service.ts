import { Injectable, Logger } from '@nestjs/common';
import { PriceSource } from '@valuetrack/shared-types';
import { ProductListingsService } from '@modules/retailers/services';
import { ProductsService } from '@modules/products/services';
import { CurrentPricesService, PriceHistoriesService } from '@modules/pricing/services';
import { DiscoveredProductsRepository } from '../repositories';
import {
  IRetailerAdapter,
  ScrapedProduct,
  ScrapeResult,
  IngestionRunSummary,
} from '../interfaces';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);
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
  async runIngestion(supermarketId?: string): Promise<IngestionRunSummary[]> {
    const targets = supermarketId
      ? [this.adapters.get(supermarketId)].filter(Boolean) as IRetailerAdapter[]
      : Array.from(this.adapters.values());

    if (targets.length === 0) {
      this.logger.warn(`No adapters found for ingestion${supermarketId ? ` (supermarketId=${supermarketId})` : ''}`);
      return [];
    }

    const summaries: IngestionRunSummary[] = [];

    for (const adapter of targets) {
      const summary = await this.runAdapterIngestion(adapter);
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
  private async runAdapterIngestion(adapter: IRetailerAdapter): Promise<IngestionRunSummary> {
    const start = Date.now();
    let pricesUpdated = 0;
    let pricesSkippedDedup = 0;
    let discoveredNew = 0;
    const errors: string[] = [];

    let scrapeResult: ScrapeResult;

    try {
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

    this.logger.log(
      `[${adapter.name}] Scrape returned ${scrapeResult.products.length} products`,
    );

    const batchId = `${adapter.name}-${new Date().toISOString().slice(0, 10)}-${Date.now()}`;
    const now = new Date();

    for (const product of scrapeResult.products) {
      try {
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
    // Step 1: Try SKU match
    const listingBySku =
      await this.productListingsService.findByRetailerSkuAndSupermarket(
        product.retailerSku,
        supermarketId,
      );

    if (listingBySku) {
      return this.upsertPrice(listingBySku.productListingId, product, batchId, observedAt);
    }

    // Step 2: Fuzzy name match
    const similarProducts = await this.productsService.findBySimilarName(product.name);

    if (similarProducts.length > 0) {
      // Take the best match — check if there's already a listing for this supermarket
      for (const matchedProduct of similarProducts) {
        const existingListing =
          await this.productListingsService.findByRetailerSkuAndSupermarket(
            product.retailerSku,
            supermarketId,
          );

        if (existingListing) {
          return this.upsertPrice(
            existingListing.productListingId,
            product,
            batchId,
            observedAt,
          );
        }
      }

      // There's a similar product but no listing for this supermarket — stage as discovered
      // (Admin will decide if it should be linked to the existing product or is a new one)
    }

    // Step 3: No match — stage as discovered product
    await this.discoveredProductsRepository.upsert({
      supermarketId,
      retailerSku: product.retailerSku,
      name: product.name,
      brand: product.brand ?? null,
      price: product.price !== undefined ? String(product.price) : null,
      sourceUrl: product.sourceUrl ?? null,
      categoryHint: product.categoryHint ?? null,
      imageUrl: product.imageUrl ?? null,
      rawData: product.rawData ?? null,
    });

    return 'discovered';
  }

  /**
   * Dedup check + upsert current price + insert price history.
   */
  private async upsertPrice(
    productListingId: string,
    product: ScrapedProduct,
    batchId: string,
    observedAt: Date,
  ): Promise<'updated' | 'dedup'> {
    // Dedup: skip if we already have a price record for this listing today
    const alreadyRecorded =
      await this.priceHistoriesService.existsForListingToday(productListingId, observedAt);

    if (alreadyRecorded) {
      return 'dedup';
    }

    const priceStr = product.price;
    const observedAtStr = observedAt.toISOString();

    // Upsert current price
    await this.currentPricesService.upsert({
      productListingId,
      price: priceStr,
      currency: product.currency ?? 'MYR',
      observedAt: observedAtStr,
    });

    // Insert price history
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
}
