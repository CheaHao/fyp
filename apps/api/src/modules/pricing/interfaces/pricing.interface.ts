// ─── Pricing Type Exports ────────────────────────────────────────────────────
//
// TypeScript types inferred from Drizzle schema definitions.
// "Select" types (e.g. PriceHistory) represent rows read from the DB.
// "New" types (e.g. NewPriceHistory) represent rows to be inserted,
// with optional fields (defaults, auto-generated UUIDs) omitted.
//
// Used throughout the pricing module: repositories, services, and controllers.
// The OpenDOSM pipeline primarily uses NewPriceHistory for batch inserts
// in Step 3 (price import).

import { currentPrices, priceHistories, pricePredictions } from '@database/schema';

export type CurrentPrice = typeof currentPrices.$inferSelect;
export type NewCurrentPrice = typeof currentPrices.$inferInsert;

export type PriceHistory = typeof priceHistories.$inferSelect;
export type NewPriceHistory = typeof priceHistories.$inferInsert;

export type PricePrediction = typeof pricePredictions.$inferSelect;
export type NewPricePrediction = typeof pricePredictions.$inferInsert;
