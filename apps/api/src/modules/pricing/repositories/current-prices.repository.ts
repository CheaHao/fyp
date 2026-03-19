// ─── CURRENT PRICES REPOSITORY ──────────────────────────────────────────────
//
// Data-access layer for the `current_prices` table — a materialized view of
// the latest known price for each product listing. This table has a UNIQUE
// constraint on product_listing_id, so there's always exactly 0 or 1 row
// per listing.
//
// Updated by scraping workers after each price observation. Used by:
//   - Price display APIs (show current prices on product pages)
//   - Step 2 matching (future): price deviation check to flag mismatches
//     where the OpenDOSM price differs significantly from the retailer's price
//
// Not directly written by the OpenDOSM pipeline (which only writes to
// price_histories), but is read during matching for deviation analysis.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { currentPrices, productListings, products, supermarkets } from '@database/schema';
import { CurrentPrice, NewCurrentPrice } from '../interfaces';

@Injectable()
export class CurrentPricesRepository {
  private readonly logger = new Logger(CurrentPricesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /**
   * Upsert a current price — inserts or updates based on the UNIQUE constraint
   * on product_listing_id.
   */
  async upsert(data: NewCurrentPrice): Promise<CurrentPrice> {
    const [price] = await this.db
      .insert(currentPrices)
      .values(data)
      .onConflictDoUpdate({
        target: currentPrices.productListingId,
        set: {
          price: data.price,
          unitPrice: data.unitPrice,
          unitPriceUnit: data.unitPriceUnit,
          currency: data.currency,
          observedAt: data.observedAt,
          updatedAt: new Date(),
        },
      })
      .returning();
    this.logger.log(`Current price upserted for listing: ${data.productListingId}`);
    return price;
  }

  async findById(currentPriceId: string): Promise<CurrentPrice | undefined> {
    const [price] = await this.db
      .select()
      .from(currentPrices)
      .where(eq(currentPrices.currentPriceId, currentPriceId))
      .limit(1);
    return price;
  }

  async findByListingId(productListingId: string): Promise<CurrentPrice | undefined> {
    const [price] = await this.db
      .select()
      .from(currentPrices)
      .where(eq(currentPrices.productListingId, productListingId))
      .limit(1);
    return price;
  }

  async findAll(
    page: number = 1,
    limit: number = 20,
  ): Promise<{
    data: (CurrentPrice & { productName: string | null; supermarketName: string | null })[];
    total: number;
  }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select({
          currentPriceId: currentPrices.currentPriceId,
          productListingId: currentPrices.productListingId,
          price: currentPrices.price,
          unitPrice: currentPrices.unitPrice,
          unitPriceUnit: currentPrices.unitPriceUnit,
          currency: currentPrices.currency,
          observedAt: currentPrices.observedAt,
          updatedAt: currentPrices.updatedAt,
          productName: products.name,
          supermarketName: supermarkets.name,
        })
        .from(currentPrices)
        .leftJoin(
          productListings,
          eq(currentPrices.productListingId, productListings.productListingId),
        )
        .leftJoin(products, eq(productListings.productId, products.productId))
        .leftJoin(supermarkets, eq(productListings.supermarketId, supermarkets.supermarketId))
        .limit(limit)
        .offset(offset)
        .orderBy(currentPrices.updatedAt),
      this.db.select({ count: sql<number>`count(*)::int` }).from(currentPrices),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async delete(currentPriceId: string): Promise<boolean> {
    const result = await this.db
      .delete(currentPrices)
      .where(eq(currentPrices.currentPriceId, currentPriceId))
      .returning();
    return result.length > 0;
  }
}
