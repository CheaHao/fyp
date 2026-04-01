// ─── PRODUCT LISTINGS REPOSITORY ─────────────────────────────────────────────
//
// Data-access layer for `product_listings` — the junction between a canonical
// product and a specific supermarket's offering. Each listing represents a
// product being sold at a particular retailer, identified by:
//   - product_id: FK to the canonical `products` table
//   - supermarket_id: FK to `supermarkets` (real retailers or virtual sources)
//   - retailer_sku: retailer-specific product code (e.g. "opendosm-123")
//
// For the OpenDOSM pipeline, findOrCreateForOpendosm() creates listings under
// the virtual "OpenDOSM (DOSM)" supermarket with SKUs like "opendosm-{itemCode}".
// Uses ON CONFLICT DO NOTHING for concurrency safety.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { productListings } from '@database/schema';
import { NewProductListing, ProductListing } from '../interfaces';

@Injectable()
export class ProductListingsRepository {
  private readonly logger = new Logger(ProductListingsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewProductListing): Promise<ProductListing> {
    const [listing] = await this.db.insert(productListings).values(data).returning();
    this.logger.log(`Product listing created: ${listing.productListingId}`);
    return listing;
  }

  async createBatch(items: NewProductListing[]): Promise<ProductListing[]> {
    if (items.length === 0) return [];
    const results = await this.db.insert(productListings).values(items).returning();
    this.logger.log(`Batch created ${results.length} product listings`);
    return results;
  }

  async findById(productListingId: string): Promise<ProductListing | undefined> {
    const [listing] = await this.db
      .select()
      .from(productListings)
      .where(eq(productListings.productListingId, productListingId))
      .limit(1);
    return listing;
  }

  async findByRetailerSkuAndSupermarket(
    retailerSku: string,
    supermarketId: string,
  ): Promise<ProductListing | undefined> {
    const [listing] = await this.db
      .select()
      .from(productListings)
      .where(
        and(
          eq(productListings.retailerSku, retailerSku),
          eq(productListings.supermarketId, supermarketId),
        ),
      )
      .limit(1);
    return listing;
  }

  /**
   * Load ALL listings for a supermarket. Used by the ingestion pipeline
   * to pre-load a SKU→listing map for batch processing, eliminating
   * per-product DB queries for known products (N queries → 1 query).
   */
  async findAllBySupermarketId(supermarketId: string): Promise<ProductListing[]> {
    return this.db
      .select()
      .from(productListings)
      .where(eq(productListings.supermarketId, supermarketId));
  }

  async findByProductAndSupermarket(
    productId: string,
    supermarketId: string,
  ): Promise<ProductListing | undefined> {
    const [listing] = await this.db
      .select()
      .from(productListings)
      .where(
        and(
          eq(productListings.productId, productId),
          eq(productListings.supermarketId, supermarketId),
        ),
      )
      .limit(1);
    return listing;
  }

  async findByProductId(
    productId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: ProductListing[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(productListings)
        .where(eq(productListings.productId, productId))
        .limit(limit)
        .offset(offset)
        .orderBy(productListings.createdAt),
      this.db
        .select({ count: productListings.productListingId })
        .from(productListings)
        .where(eq(productListings.productId, productId)),
    ]);

    return { data, total: countResult.length };
  }

  async findBySupermarketId(
    supermarketId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: ProductListing[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(productListings)
        .where(eq(productListings.supermarketId, supermarketId))
        .limit(limit)
        .offset(offset)
        .orderBy(productListings.createdAt),
      this.db
        .select({ count: productListings.productListingId })
        .from(productListings)
        .where(eq(productListings.supermarketId, supermarketId)),
    ]);

    return { data, total: countResult.length };
  }

  async findAll(
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: ProductListing[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(productListings)
        .limit(limit)
        .offset(offset)
        .orderBy(productListings.createdAt),
      this.db.select({ count: productListings.productListingId }).from(productListings),
    ]);

    return { data, total: countResult.length };
  }

  async update(
    productListingId: string,
    data: Partial<NewProductListing>,
  ): Promise<ProductListing | undefined> {
    const [listing] = await this.db
      .update(productListings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(productListings.productListingId, productListingId))
      .returning();
    return listing;
  }

  async delete(productListingId: string): Promise<boolean> {
    const result = await this.db
      .delete(productListings)
      .where(eq(productListings.productListingId, productListingId))
      .returning();
    return result.length > 0;
  }

  /**
   * Find or create a product listing under the OpenDOSM virtual supermarket.
   *
   * This is the primary way the import pipeline links OpenDOSM data to the
   * product_listings schema. Each approved mapping (product + item_code) gets
   * exactly one listing under the OpenDOSM supermarket.
   *
   * Uses a check-then-insert pattern with ON CONFLICT DO NOTHING for safety:
   *   1. Check if listing exists (findByProductAndSupermarket)
   *   2. If not, insert with ON CONFLICT DO NOTHING
   *   3. If ON CONFLICT fired (race condition), fetch existing row
   *
   * The retailer_sku is set to "opendosm-{itemCode}" as a unique identifier
   * since OpenDOSM items don't have traditional SKUs.
   *
   * @param productId     UUID of the canonical product
   * @param supermarketId UUID of the "OpenDOSM (DOSM)" supermarket
   * @param itemCode      OpenDOSM item code (e.g. "123")
   * @returns The found or created ProductListing
   */
  /**
   * Find an existing listing by (retailer_sku, supermarket_id), or create one.
   * Uses check-then-insert with ON CONFLICT DO NOTHING for race-condition safety.
   */
  async findOrCreateBySkuAndSupermarket(
    data: NewProductListing & { retailerSku: string; supermarketId: string },
  ): Promise<ProductListing> {
    const existing = await this.findByRetailerSkuAndSupermarket(
      data.retailerSku,
      data.supermarketId,
    );
    if (existing) return existing;

    const [listing] = await this.db
      .insert(productListings)
      .values(data)
      .onConflictDoNothing()
      .returning();

    if (!listing) {
      const fallback = await this.findByRetailerSkuAndSupermarket(
        data.retailerSku,
        data.supermarketId,
      );
      return fallback!;
    }

    this.logger.log(
      `Listing created: product=${data.productId}, sku=${data.retailerSku}, supermarket=${data.supermarketId}`,
    );
    return listing;
  }

  async findOrCreateForOpendosm(
    productId: string,
    supermarketId: string,
    itemCode: string,
  ): Promise<ProductListing> {
    // Check if listing already exists
    const existing = await this.findByProductAndSupermarket(productId, supermarketId);
    if (existing) return existing;

    // Create with ON CONFLICT safety
    const retailerSku = `opendosm-${itemCode}`;
    const [listing] = await this.db
      .insert(productListings)
      .values({
        productId,
        supermarketId,
        retailerSku,
        isActive: true,
      })
      .onConflictDoNothing()
      .returning();

    // If ON CONFLICT fired (concurrent insert), fetch the existing row
    if (!listing) {
      const fallback = await this.findByProductAndSupermarket(productId, supermarketId);
      return fallback!;
    }

    this.logger.log(`OpenDOSM listing created: product=${productId}, sku=${retailerSku}`);
    return listing;
  }
}
