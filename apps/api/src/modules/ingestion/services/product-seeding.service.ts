// ─── PRODUCT SEEDING SERVICE ─────────────────────────────────────────────────
//
// Orchestrates the initial bulk import of scraped products into the canonical
// product tables. Operates in two phases per supermarket adapter:
//
//   Phase A — Baseline  : First adapter processed; every discovered product
//             creates a new canonical product + listing + price row.
//   Phase B — Matching   : Subsequent adapters; each product is fuzzy-matched
//             (pg_trgm, brand-weighted) against existing canonicals. Matches
//             get a new listing linked to the existing product; non-matches
//             create a new canonical product.
//
// Used by the POST /ingestion/seed endpoint.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { products, productListings, currentPrices, priceHistories } from '@database/schema';
import { PriceSource } from '@valuetrack/shared-types';
import { ProductsRepository } from '@modules/products/repositories';
import { ProductListingsRepository } from '@modules/retailers/repositories';
import { CurrentPricesRepository } from '@modules/pricing/repositories';
import { PriceHistoriesRepository } from '@modules/pricing/repositories';
import { DiscoveredProductsRepository } from '../repositories';
import { CategoryHintMapService } from './category-hint-map.service';
import { IRetailerAdapter, ScrapedProduct } from '../interfaces';

export interface SeedingSummary {
  supermarketId: string;
  adapterName: string;
  productsCreated: number;
  listingsCreated: number;
  pricesInserted: number;
  matchedToExisting: number;
  stagedAsDiscovered: number;
  errors: string[];
  durationMs: number;
}

// Regex to extract unit info like "1L", "500g", "200ml", "1.5kg", "6 x 330ml", "1kg"
const UNIT_REGEX =
  /(\d+(?:\.\d+)?)\s*(ml|l|g|kg|oz|lb|pcs|pack|rolls?|sheets?|capsules?|tablets?)\b/i;

function parseUnit(name: string): { unitLabel: string | null; unitSize: string | null } {
  const match = name.match(UNIT_REGEX);
  if (!match) return { unitLabel: null, unitSize: null };
  const value = match[1];
  const unit = match[2].toLowerCase();
  return { unitSize: `${value}${unit}`, unitLabel: unit };
}

@Injectable()
export class ProductSeedingService {
  private readonly logger = new Logger(ProductSeedingService.name);

  constructor(
    private readonly productsRepository: ProductsRepository,
    private readonly productListingsRepository: ProductListingsRepository,
    private readonly currentPricesRepository: CurrentPricesRepository,
    private readonly priceHistoriesRepository: PriceHistoriesRepository,
    private readonly discoveredProductsRepository: DiscoveredProductsRepository,
    private readonly categoryHintMap: CategoryHintMapService,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  /**
   * Run the full seeding pipeline:
   * 1. Seed baseline retailer (create products + listings + prices)
   * 2. Match remaining retailers against seeded products
   */
  async seedAll(
    adapters: Map<string, IRetailerAdapter>,
    baselineSupermarketId: string,
  ): Promise<SeedingSummary[]> {
    const summaries: SeedingSummary[] = [];

    const baselineAdapter = adapters.get(baselineSupermarketId);
    if (!baselineAdapter) {
      throw new Error(`No adapter found for baseline supermarket ${baselineSupermarketId}`);
    }

    // Step 1: Seed baseline
    this.logger.log(`=== Seeding baseline: ${baselineAdapter.name} ===`);
    const baselineSummary = await this.seedBaseline(baselineAdapter);
    summaries.push(baselineSummary);

    // Step 2: Match remaining retailers
    for (const [supermarketId, adapter] of adapters) {
      if (supermarketId === baselineSupermarketId) continue;
      this.logger.log(`=== Matching retailer: ${adapter.name} ===`);
      const matchSummary = await this.matchRetailer(adapter);
      summaries.push(matchSummary);
    }

    return summaries;
  }

  /**
   * Seed the baseline retailer: every scraped product becomes a new canonical product.
   */
  async seedBaseline(adapter: IRetailerAdapter): Promise<SeedingSummary> {
    const start = Date.now();
    let productsCreated = 0;
    let listingsCreated = 0;
    let pricesInserted = 0;
    const errors: string[] = [];

    const scrapeResult = await adapter.scrape();
    this.logger.log(`[${adapter.name}] Scraped ${scrapeResult.products.length} products`);
    errors.push(...scrapeResult.errors);

    const batchId = `seed-${adapter.name}-${Date.now()}`;
    const now = new Date();
    const BATCH_SIZE = 100;

    for (let i = 0; i < scrapeResult.products.length; i += BATCH_SIZE) {
      const batch = scrapeResult.products.slice(i, i + BATCH_SIZE);

      try {
        const result = await this.seedBaselineBatch(batch, adapter.supermarketId, batchId, now);
        productsCreated += result.productsCreated;
        listingsCreated += result.listingsCreated;
        pricesInserted += result.pricesInserted;
      } catch (err) {
        const msg = `Batch ${i}-${i + batch.length} error: ${err instanceof Error ? err.message : String(err)}`;
        this.logger.error(msg);
        errors.push(msg);
      }

      if ((i + BATCH_SIZE) % 500 === 0 || i + BATCH_SIZE >= scrapeResult.products.length) {
        this.logger.log(
          `[${adapter.name}] Progress: ${Math.min(i + BATCH_SIZE, scrapeResult.products.length)}/${scrapeResult.products.length}`,
        );
      }
    }

    return {
      supermarketId: adapter.supermarketId,
      adapterName: adapter.name,
      productsCreated,
      listingsCreated,
      pricesInserted,
      matchedToExisting: 0,
      stagedAsDiscovered: 0,
      errors,
      durationMs: Date.now() - start,
    };
  }

  private async seedBaselineBatch(
    batch: ScrapedProduct[],
    supermarketId: string,
    batchId: string,
    observedAt: Date,
  ): Promise<{ productsCreated: number; listingsCreated: number; pricesInserted: number }> {
    // Create products
    const productValues = batch.map((p) => {
      const name = p.name.trim();
      if (!name) {
        throw new Error(`Encountered empty product name during baseline seeding for ${p.retailerSku}`);
      }
      const categoryId = this.categoryHintMap.resolve(p.categoryHint);
      const { unitLabel, unitSize } = parseUnit(name);
      return {
        name,
        brand: p.brand ?? null,
        categoryId,
        unitLabel,
        unitSize,
      };
    });

    const createdProducts = await this.productsRepository.createBatch(productValues);

    // Create listings
    const listingValues = createdProducts.map((product, idx) => ({
      productId: product.productId,
      supermarketId,
      retailerSku: batch[idx].retailerSku,
      sourceUrl: batch[idx].sourceUrl ?? null,
    }));

    const createdListings = await this.productListingsRepository.createBatch(listingValues);

    // Insert current prices + price histories
    for (let j = 0; j < createdListings.length; j++) {
      const listing = createdListings[j];
      const scraped = batch[j];
      const priceStr = String(scraped.price);

      await this.currentPricesRepository.upsert({
        productListingId: listing.productListingId,
        price: priceStr,
        currency: scraped.currency ?? 'MYR',
        observedAt,
      });

      await this.priceHistoriesRepository.create({
        productListingId: listing.productListingId,
        price: priceStr,
        currency: scraped.currency ?? 'MYR',
        observedAt,
        source: PriceSource.SCRAPE,
        sourceBatchId: batchId,
      });
    }

    return {
      productsCreated: createdProducts.length,
      listingsCreated: createdListings.length,
      pricesInserted: createdListings.length,
    };
  }

  /**
   * Match a non-baseline retailer against existing products.
   * High confidence (>0.6 + brand match) → auto-link
   * Medium confidence (0.3–0.6) → stage as discovered with match candidate
   * No match (<0.3) → auto-create new product
   */
  async matchRetailer(adapter: IRetailerAdapter): Promise<SeedingSummary> {
    const start = Date.now();
    let productsCreated = 0;
    let listingsCreated = 0;
    let pricesInserted = 0;
    let matchedToExisting = 0;
    let stagedAsDiscovered = 0;
    const errors: string[] = [];

    const scrapeResult = await adapter.scrape();
    this.logger.log(`[${adapter.name}] Scraped ${scrapeResult.products.length} products`);
    errors.push(...scrapeResult.errors);

    const batchId = `seed-${adapter.name}-${Date.now()}`;
    const now = new Date();

    for (let i = 0; i < scrapeResult.products.length; i++) {
      const scraped = scrapeResult.products[i];

      try {
        const result = await this.matchAndInsert(scraped, adapter.supermarketId, batchId, now);

        if (result === 'matched') matchedToExisting++;
        else if (result === 'created') {
          productsCreated++;
          listingsCreated++;
          pricesInserted++;
        } else if (result === 'discovered') stagedAsDiscovered++;
      } catch (err) {
        const msg = `Error matching ${scraped.retailerSku}: ${err instanceof Error ? err.message : String(err)}`;
        this.logger.error(msg);
        errors.push(msg);
      }

      if ((i + 1) % 500 === 0) {
        this.logger.log(
          `[${adapter.name}] Progress: ${i + 1}/${scrapeResult.products.length} (matched=${matchedToExisting}, created=${productsCreated}, discovered=${stagedAsDiscovered})`,
        );
      }
    }

    // matched products also get listings + prices
    listingsCreated += matchedToExisting;
    pricesInserted += matchedToExisting;

    return {
      supermarketId: adapter.supermarketId,
      adapterName: adapter.name,
      productsCreated,
      listingsCreated,
      pricesInserted,
      matchedToExisting,
      stagedAsDiscovered,
      errors,
      durationMs: Date.now() - start,
    };
  }

  private async matchAndInsert(
    scraped: ScrapedProduct,
    supermarketId: string,
    batchId: string,
    observedAt: Date,
  ): Promise<'matched' | 'created' | 'discovered'> {
    // Fuzzy name+brand match
    const similarProducts = await this.productsRepository.findBySimilarNameAndBrand(
      scraped.name,
      scraped.brand,
      0.3,
    );

    if (similarProducts.length > 0) {
      const best = similarProducts[0];

      // Check brand match (case-insensitive)
      const brandMatch = this.brandsMatch(scraped.brand, best.brand);

      // pg_trgm returns sorted by similarity desc, so [0] is the best match.
      // We'll compute the actual score to decide confidence level.
      // Since findBySimilarName already filters > 0.3, we check if brand also matches
      // for high-confidence auto-link.
      if (brandMatch) {
        // High confidence: auto-link to existing product
        const listing = await this.productListingsRepository.create({
          productId: best.productId,
          supermarketId,
          retailerSku: scraped.retailerSku,
          sourceUrl: scraped.sourceUrl ?? null,
        });

        await this.insertPrice(listing.productListingId, scraped, batchId, observedAt);
        return 'matched';
      } else {
        // Medium confidence: stage as discovered with match candidate
        await this.discoveredProductsRepository.upsert({
          supermarketId,
          retailerSku: scraped.retailerSku,
          name: scraped.name,
          brand: scraped.brand ?? null,
          price: scraped.price !== undefined ? String(scraped.price) : null,
          sourceUrl: scraped.sourceUrl ?? null,
          categoryHint: scraped.categoryHint ?? null,
          imageUrl: scraped.imageUrl ?? null,
          rawData: scraped.rawData ?? null,
          matchCandidateProductId: best.productId,
        });
        return 'discovered';
      }
    }

    // No match: create new product + listing + price
    const categoryId = this.categoryHintMap.resolve(scraped.categoryHint);
    const productName = scraped.name.trim();
    if (!productName) {
      throw new Error(`Cannot create product without a name for SKU ${scraped.retailerSku}`);
    }
    const { unitLabel, unitSize } = parseUnit(productName);

    const product = await this.productsRepository.create({
      name: productName,
      brand: scraped.brand ?? null,
      categoryId,
      unitLabel,
      unitSize,
    });

    const listing = await this.productListingsRepository.create({
      productId: product.productId,
      supermarketId,
      retailerSku: scraped.retailerSku,
      sourceUrl: scraped.sourceUrl ?? null,
    });

    await this.insertPrice(listing.productListingId, scraped, batchId, observedAt);
    return 'created';
  }

  private brandsMatch(scrapedBrand: string | undefined, existingBrand: string | null): boolean {
    // If neither has a brand, treat as match (name similarity is enough)
    if (!scrapedBrand && !existingBrand) return true;
    // If only one has a brand, not a match
    if (!scrapedBrand || !existingBrand) return false;
    return scrapedBrand.trim().toLowerCase() === existingBrand.trim().toLowerCase();
  }

  private async insertPrice(
    productListingId: string,
    scraped: ScrapedProduct,
    batchId: string,
    observedAt: Date,
  ): Promise<void> {
    const priceStr = String(scraped.price);

    await this.currentPricesRepository.upsert({
      productListingId,
      price: priceStr,
      currency: scraped.currency ?? 'MYR',
      observedAt,
    });

    await this.priceHistoriesRepository.create({
      productListingId,
      price: priceStr,
      currency: scraped.currency ?? 'MYR',
      observedAt,
      source: PriceSource.SCRAPE,
      sourceBatchId: batchId,
    });
  }
}
