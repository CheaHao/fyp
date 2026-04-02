import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, gte, lte, desc, sql, exists } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { spendingTransactions } from '@database/schema';
import { spendingItems } from '@database/schema/spending';
import { products } from '@database/schema/products';
import { SpendingTransaction, NewSpendingTransaction } from '../interfaces';

@Injectable()
export class SpendingTransactionsRepository {
  private readonly logger = new Logger(SpendingTransactionsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewSpendingTransaction): Promise<SpendingTransaction> {
    const [transaction] = await this.db.insert(spendingTransactions).values(data).returning();
    this.logger.log(`Spending transaction created: ${transaction.spendingTransactionId}`);
    return transaction;
  }

  async findById(id: string): Promise<SpendingTransaction | undefined> {
    const [transaction] = await this.db
      .select()
      .from(spendingTransactions)
      .where(eq(spendingTransactions.spendingTransactionId, id))
      .limit(1);
    return transaction;
  }

  async findByUserId(
    userId: string,
    options?: {
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
      storeId?: string;
      categoryId?: string;
    },
  ): Promise<{ data: SpendingTransaction[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(spendingTransactions.userId, userId)];

    if (options?.startDate) {
      conditions.push(gte(spendingTransactions.occurredAt, new Date(options.startDate)));
    }
    if (options?.endDate) {
      conditions.push(lte(spendingTransactions.occurredAt, new Date(options.endDate)));
    }
    if (options?.storeId) {
      conditions.push(eq(spendingTransactions.storeId, options.storeId));
    }
    if (options?.categoryId) {
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(spendingItems)
            .innerJoin(products, eq(spendingItems.productId, products.productId))
            .where(
              and(
                eq(spendingItems.spendingTransactionId, spendingTransactions.spendingTransactionId),
                eq(products.categoryId, options.categoryId),
              ),
            ),
        ),
      );
    }

    const whereClause = and(...conditions);

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(spendingTransactions)
        .where(whereClause)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(spendingTransactions.occurredAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(spendingTransactions)
        .where(whereClause),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async update(
    id: string,
    data: Partial<NewSpendingTransaction>,
    db: DrizzleDB = this.db,
  ): Promise<SpendingTransaction | undefined> {
    const [transaction] = await db
      .update(spendingTransactions)
      .set(data)
      .where(eq(spendingTransactions.spendingTransactionId, id))
      .returning();
    return transaction;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(spendingTransactions)
      .where(eq(spendingTransactions.spendingTransactionId, id))
      .returning();
    return result.length > 0;
  }
}
