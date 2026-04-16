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
import { DietaryTagInferenceService } from './dietary-tag-inference.service';
import { ScrapedProduct, ScrapeResult } from '../interfaces';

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
    private readonly dietaryTagInference: DietaryTagInferenceService,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  /**
   * Run the full seeding pipeline using pre-scraped results:
   * 1. Seed baseline retailer (create products + listings + prices)
   * 2. Match remaining retailers against seeded products
   *
   * scrapeResults is a Map of supermarketId → ScrapeResult, populated by
   * the preceding ingestion job. No re-scraping occurs here.
   */
  async seedAll(
    scrapeResults: Map<string, ScrapeResult>,
    baselineSupermarketId: string,
  ): Promise<SeedingSummary[]> {
    const summaries: SeedingSummary[] = [];

    const baselineResult = scrapeResults.get(baselineSupermarketId);
    if (!baselineResult) {
      throw new Error(`No scrape results found for baseline supermarket ${baselineSupermarketId}`);
    }

    // Step 1: Seed baseline
    this.logger.log(`=== Seeding baseline: ${baselineResult.adapterName} ===`);
    const baselineSummary = await this.seedBaseline(baselineResult);
    summaries.push(baselineSummary);
    // Free baseline cache entry immediately after seeding — no longer needed
    scrapeResults.delete(baselineSupermarketId);

    // Step 2: Match remaining retailers
    for (const [supermarketId, result] of scrapeResults) {
      if (supermarketId === baselineSupermarketId) continue;
      this.logger.log(`=== Matching retailer: ${result.adapterName} ===`);
      const matchSummary = await this.matchRetailer(result);
      summaries.push(matchSummary);
      // Free each adapter's cache entry immediately after processing
      scrapeResults.delete(supermarketId);
    }

    return summaries;
  }

  /**
   * Seed the baseline retailer: every scraped product becomes a new canonical product.
   * If the supermarket already has seeded listings, skip baseline and use match mode
   * instead to prevent creating duplicate products on repeated runs.
   */
  async seedBaseline(scrapeResult: ScrapeResult): Promise<SeedingSummary> {
    // Guard: if this supermarket already has listings, it was already seeded.
    // Run in match mode instead to avoid creating thousands of duplicate products.
    const existingListings = await this.productListingsRepository.findAllBySupermarketId(
      scrapeResult.supermarketId,
    );
    if (existingListings.length > 0) {
      this.logger.log(
        `[${scrapeResult.adapterName}] Supermarket already has ${existingListings.length} listings — ` +
          `skipping baseline seeding, using match mode instead`,
      );
      return this.matchRetailer(scrapeResult);
    }

    const start = Date.now();
    let productsCreated = 0;
    let listingsCreated = 0;
    let pricesInserted = 0;
    const errors: string[] = [];

    this.logger.log(
      `[${scrapeResult.adapterName}] Using pre-scraped ${scrapeResult.products.length} products`,
    );
    errors.push(...scrapeResult.errors);

    // Deduplicate by retailerSku — adapters iterating categories may return duplicates
    const deduplicatedMap = new Map<string, ScrapedProduct>();
    for (const product of scrapeResult.products) {
      deduplicatedMap.set(product.retailerSku, product);
    }
    const uniqueProducts = Array.from(deduplicatedMap.values());
    if (uniqueProducts.length < scrapeResult.products.length) {
      this.logger.log(
        `[${scrapeResult.adapterName}] Deduplicated ${scrapeResult.products.length - uniqueProducts.length} duplicate SKUs`,
      );
    }

    const batchId = `seed-${scrapeResult.adapterName}-${Date.now()}`;
    const now = new Date();
    const BATCH_SIZE = 100;

    for (let i = 0; i < uniqueProducts.length; i += BATCH_SIZE) {
      const batch = uniqueProducts.slice(i, i + BATCH_SIZE);

      try {
        const result = await this.seedBaselineBatch(
          batch,
          scrapeResult.supermarketId,
          batchId,
          now,
        );
        productsCreated += result.productsCreated;
        listingsCreated += result.listingsCreated;
        pricesInserted += result.pricesInserted;
      } catch (err) {
        const msg = `Batch ${i}-${i + batch.length} error: ${err instanceof Error ? err.message : String(err)}`;
        this.logger.error(msg);
        errors.push(msg);
      }

      if ((i + BATCH_SIZE) % 500 === 0 || i + BATCH_SIZE >= uniqueProducts.length) {
        this.logger.log(
          `[${scrapeResult.adapterName}] Progress: ${Math.min(i + BATCH_SIZE, uniqueProducts.length)}/${uniqueProducts.length}`,
        );
      }
    }

    return {
      supermarketId: scrapeResult.supermarketId,
      adapterName: scrapeResult.adapterName,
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
    let productsCreated = 0;
    let listingsCreated = 0;
    let pricesInserted = 0;

    for (const scraped of batch) {
      const name = scraped.name.trim();
      if (!name) {
        throw new Error(
          `Encountered empty product name during baseline seeding for ${scraped.retailerSku}`,
        );
      }

      // Check for existing product by exact name + brand
      const brand = scraped.brand ?? null;
      let product = await this.productsRepository.findByNameAndBrand(name, brand);

      if (!product) {
        const categoryId = this.categoryHintMap.resolve(scraped.categoryHint);
        const canonicalCategory = this.categoryHintMap.resolveToName(scraped.categoryHint);
        const { unitLabel, unitSize } = parseUnit(name);
        const dietaryTags = this.dietaryTagInference.infer(name, canonicalCategory);
        product = await this.productsRepository.create({
          name,
          brand,
          categoryId,
          unitLabel,
          unitSize,
          dietaryTags,
        });
        productsCreated++;
      }

      // Check for existing listing by retailer_sku + supermarket_id
      const listing = await this.productListingsRepository.findOrCreateBySkuAndSupermarket({
        productId: product.productId,
        supermarketId,
        retailerSku: scraped.retailerSku,
        sourceUrl: scraped.sourceUrl ?? null,
      });

      // Track whether the listing was newly created (no existing current price)
      const isNewListing = !listing.createdAt || listing.createdAt >= observedAt;
      if (isNewListing) listingsCreated++;

      const priceStr = String(scraped.price);

      await this.currentPricesRepository.upsert({
        productListingId: listing.productListingId,
        price: priceStr,
        currency: scraped.currency ?? 'MYR',
        observedAt,
      });

      // Only insert price history if not already recorded today for this listing
      const alreadyRecorded = await this.priceHistoriesRepository.existsForListingToday(
        listing.productListingId,
        observedAt,
      );
      if (!alreadyRecorded) {
        await this.priceHistoriesRepository.create({
          productListingId: listing.productListingId,
          price: priceStr,
          currency: scraped.currency ?? 'MYR',
          observedAt,
          source: PriceSource.SCRAPE,
          sourceBatchId: batchId,
        });
        pricesInserted++;
      }
    }

    return { productsCreated, listingsCreated, pricesInserted };
  }

  /**
   * Match a non-baseline retailer against existing products.
   * High confidence (>0.6 + brand match) → auto-link
   * Medium confidence (0.3–0.6) → stage as discovered with match candidate
   * No match (<0.3) → auto-create new product
   */
  async matchRetailer(scrapeResult: ScrapeResult): Promise<SeedingSummary> {
    const start = Date.now();
    let productsCreated = 0;
    let listingsCreated = 0;
    let pricesInserted = 0;
    let matchedToExisting = 0;
    let stagedAsDiscovered = 0;
    const errors: string[] = [];

    this.logger.log(
      `[${scrapeResult.adapterName}] Using pre-scraped ${scrapeResult.products.length} products`,
    );
    errors.push(...scrapeResult.errors);

    // Deduplicate by retailerSku
    const deduplicatedMap = new Map<string, ScrapedProduct>();
    for (const product of scrapeResult.products) {
      deduplicatedMap.set(product.retailerSku, product);
    }
    const uniqueProducts = Array.from(deduplicatedMap.values());
    if (uniqueProducts.length < scrapeResult.products.length) {
      this.logger.log(
        `[${scrapeResult.adapterName}] Deduplicated ${scrapeResult.products.length - uniqueProducts.length} duplicate SKUs`,
      );
    }

    const batchId = `seed-${scrapeResult.adapterName}-${Date.now()}`;
    const now = new Date();

    for (let i = 0; i < uniqueProducts.length; i++) {
      const scraped = uniqueProducts[i];

      try {
        const result = await this.matchAndInsert(scraped, scrapeResult.supermarketId, batchId, now);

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
          `[${scrapeResult.adapterName}] Progress: ${i + 1}/${uniqueProducts.length} (matched=${matchedToExisting}, created=${productsCreated}, discovered=${stagedAsDiscovered})`,
        );
      }
    }

    // matched products also get listings + prices
    listingsCreated += matchedToExisting;
    pricesInserted += matchedToExisting;

    return {
      supermarketId: scrapeResult.supermarketId,
      adapterName: scrapeResult.adapterName,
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
    // Check if listing already exists for this SKU + supermarket (idempotency)
    const existingListing = await this.productListingsRepository.findByRetailerSkuAndSupermarket(
      scraped.retailerSku,
      supermarketId,
    );
    if (existingListing) {
      await this.insertPrice(existingListing.productListingId, scraped, batchId, observedAt);
      return 'matched';
    }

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

      if (brandMatch) {
        // High confidence: auto-link to existing product
        const listing = await this.productListingsRepository.findOrCreateBySkuAndSupermarket({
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

    // No match: find or create product by exact name+brand, then listing
    const productName = scraped.name.trim();
    if (!productName) {
      throw new Error(`Cannot create product without a name for SKU ${scraped.retailerSku}`);
    }
    const brand = scraped.brand ?? null;

    let product = await this.productsRepository.findByNameAndBrand(productName, brand);
    if (!product) {
      const categoryId = this.categoryHintMap.resolve(scraped.categoryHint);
      const canonicalCategory = this.categoryHintMap.resolveToName(scraped.categoryHint);
      const { unitLabel, unitSize } = parseUnit(productName);
      const dietaryTags = this.dietaryTagInference.infer(productName, canonicalCategory);
      product = await this.productsRepository.create({
        name: productName,
        brand,
        categoryId,
        unitLabel,
        unitSize,
        dietaryTags,
      });
    }

    const listing = await this.productListingsRepository.findOrCreateBySkuAndSupermarket({
      productId: product.productId,
      supermarketId,
      retailerSku: scraped.retailerSku,
      sourceUrl: scraped.sourceUrl ?? null,
    });

    await this.insertPrice(listing.productListingId, scraped, batchId, observedAt);
    return 'created';
  }

  private brandsMatch(scrapedBrand: string | undefined, existingBrand: string | null): boolean {
    const a = this.normalizeBrand(scrapedBrand);
    const b = this.normalizeBrand(existingBrand);
    // If neither has a brand, treat as match (name similarity is enough)
    if (!a && !b) return true;
    // If only one has a brand, not a match
    if (!a || !b) return false;
    return a === b;
  }

  /**
   * Normalize a brand value: trim, lowercase, and strip retailer/store names
   * that were incorrectly stored as brands (e.g. from Shopify vendor field).
   */
  private normalizeBrand(brand: string | undefined | null): string | null {
    if (!brand) return null;
    const trimmed = brand.trim();
    if (!trimmed) return null;
    // Retailer/store names containing " | " are not real brands
    if (trimmed.includes(' | ')) return null;
    const lower = trimmed.toLowerCase();
    if (lower.includes('jaya grocer') || lower.includes('trendcell')) return null;
    return lower;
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

    // Only insert price history if not already recorded today for this listing
    const alreadyRecorded = await this.priceHistoriesRepository.existsForListingToday(
      productListingId,
      observedAt,
    );
    if (!alreadyRecorded) {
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
}
