import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, desc } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { pricePredictions } from '@database/schema';
import { NewPricePrediction, PricePrediction } from '../interfaces';

@Injectable()
export class PricePredictionsRepository {
  private readonly logger = new Logger(PricePredictionsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewPricePrediction): Promise<PricePrediction> {
    const [prediction] = await this.db.insert(pricePredictions).values(data).returning();
    this.logger.log(`Price prediction created: ${prediction.pricePredictionId}`);
    return prediction;
  }

  async createBatch(items: NewPricePrediction[]): Promise<PricePrediction[]> {
    if (items.length === 0) return [];

    const result = await this.db.insert(pricePredictions).values(items).returning();
    this.logger.log(`Batch price predictions created: ${result.length} records`);
    return result;
  }

  async findById(pricePredictionId: string): Promise<PricePrediction | undefined> {
    const [prediction] = await this.db
      .select()
      .from(pricePredictions)
      .where(eq(pricePredictions.pricePredictionId, pricePredictionId))
      .limit(1);
    return prediction;
  }

  async findByProductId(
    productId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: PricePrediction[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(pricePredictions)
        .where(eq(pricePredictions.productId, productId))
        .limit(limit)
        .offset(offset)
        .orderBy(desc(pricePredictions.predictedAt)),
      this.db
        .select({ count: pricePredictions.pricePredictionId })
        .from(pricePredictions)
        .where(eq(pricePredictions.productId, productId)),
    ]);

    return { data, total: countResult.length };
  }

  async findLatestByProductId(productId: string): Promise<PricePrediction | undefined> {
    const [prediction] = await this.db
      .select()
      .from(pricePredictions)
      .where(eq(pricePredictions.productId, productId))
      .orderBy(desc(pricePredictions.predictedAt))
      .limit(1);
    return prediction;
  }

  async findByProductIdAndHorizon(
    productId: string,
    horizonDays: number,
  ): Promise<PricePrediction[]> {
    return this.db
      .select()
      .from(pricePredictions)
      .where(
        and(
          eq(pricePredictions.productId, productId),
          eq(pricePredictions.horizonDays, horizonDays),
        ),
      )
      .orderBy(desc(pricePredictions.predictedAt));
  }

  async delete(pricePredictionId: string): Promise<boolean> {
    const result = await this.db
      .delete(pricePredictions)
      .where(eq(pricePredictions.pricePredictionId, pricePredictionId))
      .returning();
    return result.length > 0;
  }
}
