// ─── Product Type Exports ────────────────────────────────────────────────────
//
// TypeScript types inferred from Drizzle schema definitions for the
// products domain.
//
// Product is the canonical product entity used throughout the pipeline:
// • IngestionService Step 2 — findBySimilarName() returns Product candidates
// • IngestionService Step 0/1 — barcode propagation writes to products.barcode
// • SaraEligibilitySyncService — reads products.barcode for eligibility checks
//
// The `barcode` column (varchar(50), nullable) is populated by the ingestion
// pipeline when a retailer adapter (e.g. PandanAdapter) scrapes EAN/UPC codes.

import { products, categories } from '@database/schema';

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
