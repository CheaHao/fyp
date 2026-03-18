// ─── Aid Type Exports ───────────────────────────────────────────────────────
//
// TypeScript types inferred from Drizzle schema definitions for the
// government aid domain. Three main entities:
//
// • AidProgram              — top-level program (SARA, BSH, etc.)
// • AidProductEligibility   — product → program link with eligible flag
//                             written by both SaraEligibilitySyncService
//                             (automated MyKasih API sync) and
//                             AidEligibilityService (manual admin CRUD)
// • AidSupermarketEligibility — supermarket → program link
//
// AidProgramWithEligibility is a composite type used by detail endpoints
// that return a program with all its eligibility records.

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
