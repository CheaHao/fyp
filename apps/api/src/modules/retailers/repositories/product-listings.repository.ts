// ─── PRODUCT LISTINGS REPOSITORY ─────────────────────────────────────────────
//
// Data-access layer for `product_listings` — the junction between a canonical
// product and a specific supermarket's offering (retailer URL, external ID,
// active status). Provides CRUD and batch insert for the seeding pipeline.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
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
}
