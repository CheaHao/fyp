import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { opendosmPrices } from '@database/schema';

export type OpendosmPrice = typeof opendosmPrices.$inferSelect;
export type NewOpendosmPrice = typeof opendosmPrices.$inferInsert;

@Injectable()
export class OpendosmPricesRepository {
  private readonly logger = new Logger(OpendosmPricesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async createBatch(
    prices: {
      itemCode: string;
      date: string;
      price: string;
      sourceBatchId: string | null;
    }[],
  ): Promise<number> {
    if (prices.length === 0) return 0;

    const result = await this.db
      .insert(opendosmPrices)
      .values(prices)
      .onConflictDoNothing()
      .returning({ id: opendosmPrices.opendosmPriceId });

    return result.length;
  }

  async deleteByBatchId(batchId: string): Promise<number> {
    const result = await this.db
      .delete(opendosmPrices)
      .where(eq(opendosmPrices.sourceBatchId, batchId))
      .returning();

    return result.length;
  }
}
