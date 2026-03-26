import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { discoveredProducts, products } from '@database/schema';
import { normalizeDiscoveredProductStatus } from '../dto';

export type DiscoveredProduct = typeof discoveredProducts.$inferSelect;
export type NewDiscoveredProduct = typeof discoveredProducts.$inferInsert;
export type DiscoveredProductWithCandidate = DiscoveredProduct & {
  matchCandidateName: string | null;
  matchCandidateBrand: string | null;
};

// ─── SCRAPING FLOW — STEP 6 (Worker Container) — DB PERSISTENCE ─────────────
//
// Repository for the discovered_products table. This is where scraped products
// land when they DON'T match any existing product_listing (the most common case
// on a fresh database).
//
// Called by: IngestionService.processScrapedProduct() → discoveredProductsRepository.upsert()
//
// The upsert uses ON CONFLICT (supermarket_id, retailer_sku) DO UPDATE
// so re-running a scrape updates existing discovered products rather than
// creating duplicates. The status stays 'pending' until an admin reviews them.
//
// Admin review workflow (future):
//   1. GET /api/v1/discovered-products?status=pending
//   2. Admin creates a product + product_listing for approved items
//   3. PATCH /api/v1/discovered-products/:id/status → 'approved' or 'rejected'
//   4. Next scrape: matched products flow into current_prices + price_histories
// ─────────────────────────────────────────────────────────────────────────────
@Injectable()
export class DiscoveredProductsRepository {
  private readonly logger = new Logger(DiscoveredProductsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async upsert(data: NewDiscoveredProduct): Promise<DiscoveredProduct> {
    const [result] = await this.db
      .insert(discoveredProducts)
      .values(data)
      .onConflictDoUpdate({
        target: [discoveredProducts.supermarketId, discoveredProducts.retailerSku],
        set: {
          name: data.name,
          brand: data.brand,
          price: data.price,
          sourceUrl: data.sourceUrl,
          categoryHint: data.categoryHint,
          imageUrl: data.imageUrl,
          barcode: data.barcode,
          rawData: data.rawData,
          matchCandidateProductId: data.matchCandidateProductId ?? null,
          discoveredAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning();
    return result;
  }

  async findById(discoveredProductId: string): Promise<DiscoveredProduct | undefined> {
    const [result] = await this.db
      .select()
      .from(discoveredProducts)
      .where(eq(discoveredProducts.discoveredProductId, discoveredProductId))
      .limit(1);
    return result;
  }

  async findByStatus(
    status: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: DiscoveredProductWithCandidate[]; total: number }> {
    const normalizedStatus = normalizeDiscoveredProductStatus(status) ?? status;
    const offset = (page - 1) * limit;

    const [rows, countResult] = await Promise.all([
      this.db
        .select({
          dp: discoveredProducts,
          candidateName: products.name,
          candidateBrand: products.brand,
        })
        .from(discoveredProducts)
        .leftJoin(products, eq(discoveredProducts.matchCandidateProductId, products.productId))
        .where(eq(discoveredProducts.status, normalizedStatus))
        .limit(limit)
        .offset(offset)
        .orderBy(discoveredProducts.discoveredAt),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(discoveredProducts)
        .where(eq(discoveredProducts.status, normalizedStatus)),
    ]);

    const data = rows.map((r) => ({
      ...r.dp,
      matchCandidateName: r.candidateName ?? null,
      matchCandidateBrand: r.candidateBrand ?? null,
    }));

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async findPaginated(
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: DiscoveredProductWithCandidate[]; total: number }> {
    const offset = (page - 1) * limit;

    const [rows, countResult] = await Promise.all([
      this.db
        .select({
          dp: discoveredProducts,
          candidateName: products.name,
          candidateBrand: products.brand,
        })
        .from(discoveredProducts)
        .leftJoin(products, eq(discoveredProducts.matchCandidateProductId, products.productId))
        .limit(limit)
        .offset(offset)
        .orderBy(discoveredProducts.discoveredAt),
      this.db.select({ count: sql<number>`count(*)::int` }).from(discoveredProducts),
    ]);

    const data = rows.map((r) => ({
      ...r.dp,
      matchCandidateName: r.candidateName ?? null,
      matchCandidateBrand: r.candidateBrand ?? null,
    }));

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async findBySupermarketAndSku(
    supermarketId: string,
    retailerSku: string,
  ): Promise<DiscoveredProduct | undefined> {
    const [result] = await this.db
      .select()
      .from(discoveredProducts)
      .where(
        and(
          eq(discoveredProducts.supermarketId, supermarketId),
          eq(discoveredProducts.retailerSku, retailerSku),
        ),
      )
      .limit(1);
    return result;
  }

  async updateStatus(
    discoveredProductId: string,
    status: string,
  ): Promise<DiscoveredProduct | undefined> {
    const normalizedStatus = normalizeDiscoveredProductStatus(status) ?? status;
    const [result] = await this.db
      .update(discoveredProducts)
      .set({ status: normalizedStatus, reviewedAt: new Date(), updatedAt: new Date() })
      .where(eq(discoveredProducts.discoveredProductId, discoveredProductId))
      .returning();
    return result;
  }

  async update(
    discoveredProductId: string,
    data: Partial<
      Pick<
        NewDiscoveredProduct,
        'name' | 'brand' | 'price' | 'categoryHint' | 'sourceUrl' | 'imageUrl' | 'barcode'
      >
    >,
  ): Promise<DiscoveredProduct | undefined> {
    const [result] = await this.db
      .update(discoveredProducts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(discoveredProducts.discoveredProductId, discoveredProductId))
      .returning();
    return result;
  }

  async delete(discoveredProductId: string): Promise<boolean> {
    const result = await this.db
      .delete(discoveredProducts)
      .where(eq(discoveredProducts.discoveredProductId, discoveredProductId))
      .returning();
    return result.length > 0;
  }
}
