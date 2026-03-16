// ─── Product Type Exports ────────────────────────────────────────────────────
//
// TypeScript types inferred from Drizzle schema definitions for the
// products domain. Product is the canonical product entity returned by
// findBySimilarName() during OpenDOSM fuzzy matching (Step 2).

import { products, categories } from '@database/schema';

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
