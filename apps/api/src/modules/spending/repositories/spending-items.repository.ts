import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { spendingItems } from '@database/schema';
import { SpendingItem, NewSpendingItem } from '../interfaces';

@Injectable()
export class SpendingItemsRepository {
  private readonly logger = new Logger(SpendingItemsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async createBatch(items: NewSpendingItem[]): Promise<SpendingItem[]> {
    if (items.length === 0) return [];
    const result = await this.db.insert(spendingItems).values(items).returning();
    this.logger.log(`Created ${result.length} spending items`);
    return result;
  }

  async findByTransactionId(transactionId: string): Promise<SpendingItem[]> {
    return this.db
      .select()
      .from(spendingItems)
      .where(eq(spendingItems.spendingTransactionId, transactionId));
  }

  async deleteByTransactionId(transactionId: string): Promise<number> {
    const result = await this.db
      .delete(spendingItems)
      .where(eq(spendingItems.spendingTransactionId, transactionId))
      .returning();
    return result.length;
  }
}
