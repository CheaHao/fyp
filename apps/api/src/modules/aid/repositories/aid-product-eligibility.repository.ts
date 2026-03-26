import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, sql, lte, gte, or, isNull } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { aidProductEligibility, products } from '@database/schema';
import { AidProductEligibility, NewAidProductEligibility } from '../interfaces';

export type AidProductEligibilityRow = AidProductEligibility & {
  productName: string;
};

// ─── AID PRODUCT ELIGIBILITY REPOSITORY ──────────────────────────────────────
//
// Data-access layer for the aid_product_eligibility table. Tracks which products
// are eligible for which government aid programs (e.g. SARA/MyKasih).
//
// Key method: upsertByProgramAndProduct()
//   Called by SaraEligibilitySyncService.syncAll() after checking each barcode
//   against the MyKasih API. Uses ON CONFLICT (aid_program_id, product_id)
//   DO UPDATE to keep eligibility status current on repeat syncs.
//
// Unique constraint: (aid_program_id, product_id) — one eligibility record
// per product per program.
// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class AidProductEligibilityRepository {
  private readonly logger = new Logger(AidProductEligibilityRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewAidProductEligibility): Promise<AidProductEligibility> {
    const [record] = await this.db.insert(aidProductEligibility).values(data).returning();
    this.logger.log(`Aid product eligibility created: ${record.aidProductEligibilityId}`);
    return record;
  }

  async findById(id: string): Promise<AidProductEligibility | undefined> {
    const [record] = await this.db
      .select()
      .from(aidProductEligibility)
      .where(eq(aidProductEligibility.aidProductEligibilityId, id))
      .limit(1);
    return record;
  }

  async findByProgramId(
    programId: string,
    options?: { includeExpired?: boolean },
  ): Promise<AidProductEligibilityRow[]> {
    const conditions = [eq(aidProductEligibility.aidProgramId, programId)];

    if (!options?.includeExpired) {
      const today = sql`CURRENT_DATE`;
      conditions.push(
        or(
          isNull(aidProductEligibility.effectiveFrom),
          lte(aidProductEligibility.effectiveFrom, today),
        )!,
      );
      conditions.push(
        or(
          isNull(aidProductEligibility.effectiveTo),
          gte(aidProductEligibility.effectiveTo, today),
        )!,
      );
    }

    return this.db
      .select({
        aidProductEligibilityId: aidProductEligibility.aidProductEligibilityId,
        aidProgramId: aidProductEligibility.aidProgramId,
        productId: aidProductEligibility.productId,
        productName: products.name,
        eligible: aidProductEligibility.eligible,
        effectiveFrom: aidProductEligibility.effectiveFrom,
        effectiveTo: aidProductEligibility.effectiveTo,
        source: aidProductEligibility.source,
        updatedAt: aidProductEligibility.updatedAt,
      })
      .from(aidProductEligibility)
      .innerJoin(products, eq(aidProductEligibility.productId, products.productId))
      .where(and(...conditions));
  }

  async findByProgramAndProduct(
    programId: string,
    productId: string,
  ): Promise<AidProductEligibility | undefined> {
    const [record] = await this.db
      .select()
      .from(aidProductEligibility)
      .where(
        and(
          eq(aidProductEligibility.aidProgramId, programId),
          eq(aidProductEligibility.productId, productId),
        ),
      )
      .limit(1);
    return record;
  }

  async update(
    id: string,
    data: Partial<NewAidProductEligibility>,
  ): Promise<AidProductEligibility | undefined> {
    const [record] = await this.db
      .update(aidProductEligibility)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(aidProductEligibility.aidProductEligibilityId, id))
      .returning();
    return record;
  }

  async upsertByProgramAndProduct(data: NewAidProductEligibility): Promise<AidProductEligibility> {
    const [record] = await this.db
      .insert(aidProductEligibility)
      .values(data)
      .onConflictDoUpdate({
        target: [aidProductEligibility.aidProgramId, aidProductEligibility.productId],
        set: {
          eligible: data.eligible,
          source: data.source,
          updatedAt: new Date(),
        },
      })
      .returning();
    return record;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(aidProductEligibility)
      .where(eq(aidProductEligibility.aidProductEligibilityId, id))
      .returning();
    return result.length > 0;
  }
}
