import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, sql, lte, gte, or, isNull } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { aidSupermarketEligibility } from '@database/schema';
import { AidSupermarketEligibility, NewAidSupermarketEligibility } from '../interfaces';

@Injectable()
export class AidSupermarketEligibilityRepository {
  private readonly logger = new Logger(AidSupermarketEligibilityRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewAidSupermarketEligibility): Promise<AidSupermarketEligibility> {
    const [record] = await this.db.insert(aidSupermarketEligibility).values(data).returning();
    this.logger.log(`Aid supermarket eligibility created: ${record.aidSupermarketEligibilityId}`);
    return record;
  }

  async findById(id: string): Promise<AidSupermarketEligibility | undefined> {
    const [record] = await this.db
      .select()
      .from(aidSupermarketEligibility)
      .where(eq(aidSupermarketEligibility.aidSupermarketEligibilityId, id))
      .limit(1);
    return record;
  }

  async findByProgramId(
    programId: string,
    options?: { includeExpired?: boolean },
  ): Promise<AidSupermarketEligibility[]> {
    const conditions = [eq(aidSupermarketEligibility.aidProgramId, programId)];

    if (!options?.includeExpired) {
      const today = sql`CURRENT_DATE`;
      conditions.push(
        or(
          isNull(aidSupermarketEligibility.effectiveFrom),
          lte(aidSupermarketEligibility.effectiveFrom, today),
        )!,
      );
      conditions.push(
        or(
          isNull(aidSupermarketEligibility.effectiveTo),
          gte(aidSupermarketEligibility.effectiveTo, today),
        )!,
      );
    }

    return this.db
      .select()
      .from(aidSupermarketEligibility)
      .where(and(...conditions));
  }

  async findByProgramAndSupermarket(
    programId: string,
    supermarketId: string,
  ): Promise<AidSupermarketEligibility | undefined> {
    const [record] = await this.db
      .select()
      .from(aidSupermarketEligibility)
      .where(
        and(
          eq(aidSupermarketEligibility.aidProgramId, programId),
          eq(aidSupermarketEligibility.supermarketId, supermarketId),
        ),
      )
      .limit(1);
    return record;
  }

  async update(
    id: string,
    data: Partial<NewAidSupermarketEligibility>,
  ): Promise<AidSupermarketEligibility | undefined> {
    const [record] = await this.db
      .update(aidSupermarketEligibility)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(aidSupermarketEligibility.aidSupermarketEligibilityId, id))
      .returning();
    return record;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(aidSupermarketEligibility)
      .where(eq(aidSupermarketEligibility.aidSupermarketEligibilityId, id))
      .returning();
    return result.length > 0;
  }
}
