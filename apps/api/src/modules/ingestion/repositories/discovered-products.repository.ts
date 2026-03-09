import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { discoveredProducts } from '@database/schema';

export type DiscoveredProduct = typeof discoveredProducts.$inferSelect;
export type NewDiscoveredProduct = typeof discoveredProducts.$inferInsert;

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
          rawData: data.rawData,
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
  ): Promise<{ data: DiscoveredProduct[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(discoveredProducts)
        .where(eq(discoveredProducts.status, status))
        .limit(limit)
        .offset(offset)
        .orderBy(discoveredProducts.discoveredAt),
      this.db
        .select({ count: discoveredProducts.discoveredProductId })
        .from(discoveredProducts)
        .where(eq(discoveredProducts.status, status)),
    ]);

    return { data, total: countResult.length };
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
    const [result] = await this.db
      .update(discoveredProducts)
      .set({ status, reviewedAt: new Date(), updatedAt: new Date() })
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
