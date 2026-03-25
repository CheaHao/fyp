import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { spendingItems, products, categories } from '@database/schema';
import { SpendingItem, NewSpendingItem } from '../interfaces';

export interface SpendingItemWithProduct extends SpendingItem {
  product: {
    name: string;
    imageUrl: string | null;
    categoryName: string | null;
    isAidEligible: boolean;
  } | null;
}

@Injectable()
export class SpendingItemsRepository {
  private readonly logger = new Logger(SpendingItemsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async createBatch(items: NewSpendingItem[], db: DrizzleDB = this.db): Promise<SpendingItem[]> {
    if (items.length === 0) return [];
    const result = await db.insert(spendingItems).values(items).returning();
    this.logger.log(`Created ${result.length} spending items`);
    return result;
  }

  async findByTransactionId(
    transactionId: string,
    db: DrizzleDB = this.db,
  ): Promise<SpendingItemWithProduct[]> {
    const rows = await db
      .select({
        spendingItemId: spendingItems.spendingItemId,
        spendingTransactionId: spendingItems.spendingTransactionId,
        productId: spendingItems.productId,
        quantity: spendingItems.quantity,
        unitPrice: spendingItems.unitPrice,
        lineTotal: spendingItems.lineTotal,
        productName: products.name,
        productImageUrl: products.imageUrl,
        categoryName: categories.categoryName,
        isAidEligible: sql<boolean>`EXISTS (
          SELECT 1 FROM aid_product_eligibility ape
          WHERE ape.product_id = ${spendingItems.productId} AND ape.eligible = true
        )`.as('isAidEligible'),
      })
      .from(spendingItems)
      .leftJoin(products, eq(spendingItems.productId, products.productId))
      .leftJoin(categories, eq(products.categoryId, categories.categoryId))
      .where(eq(spendingItems.spendingTransactionId, transactionId));

    return rows.map((row) => ({
      spendingItemId: row.spendingItemId,
      spendingTransactionId: row.spendingTransactionId,
      productId: row.productId,
      quantity: row.quantity,
      unitPrice: row.unitPrice,
      lineTotal: row.lineTotal,
      product: row.productName
        ? {
            name: row.productName,
            imageUrl: row.productImageUrl ?? null,
            categoryName: row.categoryName ?? null,
            isAidEligible: Boolean(row.isAidEligible),
          }
        : null,
    }));
  }

  async deleteByTransactionId(transactionId: string, db: DrizzleDB = this.db): Promise<number> {
    const result = await db
      .delete(spendingItems)
      .where(eq(spendingItems.spendingTransactionId, transactionId))
      .returning();
    return result.length;
  }
}
