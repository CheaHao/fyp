import {
  pgTable,
  uuid,
  varchar,
  numeric,
  timestamp,
  integer,
  date,
  index,
} from 'drizzle-orm/pg-core';
import { products } from './products';
import { productListings } from './retailers';

// ─── Current Prices ─────────────────────────────────────────────────────────

export const currentPrices = pgTable('current_prices', {
  currentPriceId: uuid('current_price_id').primaryKey().defaultRandom(),
  productListingId: uuid('product_listing_id')
    .notNull()
    .unique()
    .references(() => productListings.productListingId, { onDelete: 'cascade' }),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 10, scale: 4 }),
  unitPriceUnit: varchar('unit_price_unit', { length: 20 }),
  currency: varchar('currency', { length: 3 }).notNull().default('MYR'),
  observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Price Histories ────────────────────────────────────────────────────────

export const priceHistories = pgTable(
  'price_histories',
  {
    priceHistoryId: uuid('price_history_id').primaryKey().defaultRandom(),
    productListingId: uuid('product_listing_id')
      .notNull()
      .references(() => productListings.productListingId, { onDelete: 'cascade' }),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    unitPrice: numeric('unit_price', { precision: 10, scale: 4 }),
    unitPriceUnit: varchar('unit_price_unit', { length: 20 }),
    currency: varchar('currency', { length: 3 }).notNull().default('MYR'),
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
    source: varchar('source', { length: 50 }).notNull(),
    sourceBatchId: varchar('source_batch_id', { length: 255 }),
  },
  (table) => [
    index('idx_price_histories_listing_observed').on(table.productListingId, table.observedAt),
  ],
);

// ─── Price Predictions ──────────────────────────────────────────────────────

export const pricePredictions = pgTable('price_predictions', {
  pricePredictionId: uuid('price_prediction_id').primaryKey().defaultRandom(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.productId, { onDelete: 'cascade' }),
  horizonDays: integer('horizon_days').notNull(),
  predictedAt: timestamp('predicted_at', { withTimezone: true }).notNull(),
  targetDate: date('target_date').notNull(),
  yhat: numeric('yhat', { precision: 10, scale: 4 }).notNull(),
  yhatLower: numeric('yhat_lower', { precision: 10, scale: 4 }),
  yhatUpper: numeric('yhat_upper', { precision: 10, scale: 4 }),
  modelName: varchar('model_name', { length: 100 }).notNull(),
  modelVersion: varchar('model_version', { length: 50 }).notNull(),
  datasetVersion: varchar('dataset_version', { length: 100 }),
});
