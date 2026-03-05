import { aidPrograms, aidProductEligibility, aidSupermarketEligibility } from '@database/schema';

// ─── Aid Programs ───────────────────────────────────────────────────────────

export type AidProgram = typeof aidPrograms.$inferSelect;
export type NewAidProgram = typeof aidPrograms.$inferInsert;

// ─── Aid Product Eligibility ────────────────────────────────────────────────

export type AidProductEligibility = typeof aidProductEligibility.$inferSelect;
export type NewAidProductEligibility = typeof aidProductEligibility.$inferInsert;

// ─── Aid Supermarket Eligibility ────────────────────────────────────────────

export type AidSupermarketEligibility = typeof aidSupermarketEligibility.$inferSelect;
export type NewAidSupermarketEligibility = typeof aidSupermarketEligibility.$inferInsert;

// ─── Composite Types ────────────────────────────────────────────────────────

export interface AidProgramWithEligibility extends AidProgram {
  productEligibility: AidProductEligibility[];
  supermarketEligibility: AidSupermarketEligibility[];
}
