import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { priceHistories } from '@database/schema';
import { NewPriceHistory, PriceHistory } from '../interfaces';

@Injectable()
export class PriceHistoriesRepository {
  private readonly logger = new Logger(PriceHistoriesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewPriceHistory): Promise<PriceHistory> {
    const [history] = await this.db.insert(priceHistories).values(data).returning();
    this.logger.log(`Price history created: ${history.priceHistoryId}`);
    return history;
  }

  async createBatch(items: NewPriceHistory[]): Promise<PriceHistory[]> {
    if (items.length === 0) return [];

    const result = await this.db.insert(priceHistories).values(items).returning();
    this.logger.log(`Batch price history created: ${result.length} records`);
    return result;
  }

  async findById(priceHistoryId: string): Promise<PriceHistory | undefined> {
    const [history] = await this.db
      .select()
      .from(priceHistories)
      .where(eq(priceHistories.priceHistoryId, priceHistoryId))
      .limit(1);
    return history;
  }

  async findByListingId(
    productListingId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: PriceHistory[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(priceHistories)
        .where(eq(priceHistories.productListingId, productListingId))
        .limit(limit)
        .offset(offset)
        .orderBy(priceHistories.observedAt),
      this.db
        .select({ count: priceHistories.priceHistoryId })
        .from(priceHistories)
        .where(eq(priceHistories.productListingId, productListingId)),
    ]);

    return { data, total: countResult.length };
  }

  async findByListingIdAndDateRange(
    productListingId: string,
    startDate: Date,
    endDate: Date,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: PriceHistory[]; total: number }> {
    const offset = (page - 1) * limit;
    const conditions = and(
      eq(priceHistories.productListingId, productListingId),
      gte(priceHistories.observedAt, startDate),
      lte(priceHistories.observedAt, endDate),
    );

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(priceHistories)
        .where(conditions)
        .limit(limit)
        .offset(offset)
        .orderBy(priceHistories.observedAt),
      this.db
        .select({ count: priceHistories.priceHistoryId })
        .from(priceHistories)
        .where(conditions),
    ]);

    return { data, total: countResult.length };
  }

  async existsForListingToday(
    productListingId: string,
    date: Date,
  ): Promise<boolean> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const result = await this.db
      .select({ id: priceHistories.priceHistoryId })
      .from(priceHistories)
      .where(
        and(
          eq(priceHistories.productListingId, productListingId),
          gte(priceHistories.observedAt, startOfDay),
          lte(priceHistories.observedAt, endOfDay),
        ),
      )
      .limit(1);
    return result.length > 0;
  }

  async findAll(
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: PriceHistory[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(priceHistories)
        .limit(limit)
        .offset(offset)
        .orderBy(priceHistories.observedAt),
      this.db.select({ count: priceHistories.priceHistoryId }).from(priceHistories),
    ]);

    return { data, total: countResult.length };
  }

  async delete(priceHistoryId: string): Promise<boolean> {
    const result = await this.db
      .delete(priceHistories)
      .where(eq(priceHistories.priceHistoryId, priceHistoryId))
      .returning();
    return result.length > 0;
  }
}
