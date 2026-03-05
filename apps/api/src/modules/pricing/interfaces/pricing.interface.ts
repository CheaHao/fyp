import { currentPrices, priceHistories, pricePredictions } from '@database/schema';

export type CurrentPrice = typeof currentPrices.$inferSelect;
export type NewCurrentPrice = typeof currentPrices.$inferInsert;

export type PriceHistory = typeof priceHistories.$inferSelect;
export type NewPriceHistory = typeof priceHistories.$inferInsert;

export type PricePrediction = typeof pricePredictions.$inferSelect;
export type NewPricePrediction = typeof pricePredictions.$inferInsert;
