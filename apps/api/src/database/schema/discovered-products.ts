import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  timestamp,
  jsonb,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { supermarkets } from './retailers';

// ─── Discovered Products (staging table for unmatched scraped items) ─────────

export const discoveredProducts = pgTable(
  'discovered_products',
  {
    discoveredProductId: uuid('discovered_product_id').primaryKey().defaultRandom(),
    supermarketId: uuid('supermarket_id')
      .notNull()
      .references(() => supermarkets.supermarketId, { onDelete: 'cascade' }),
    retailerSku: varchar('retailer_sku', { length: 255 }).notNull(),
    name: text('name').notNull(),
    brand: varchar('brand', { length: 255 }),
    price: numeric('price', { precision: 10, scale: 2 }),
    sourceUrl: text('source_url'),
    categoryHint: varchar('category_hint', { length: 255 }),
    imageUrl: text('image_url'),
    rawData: jsonb('raw_data'),
    discoveredAt: timestamp('discovered_at', { withTimezone: true }).notNull().defaultNow(),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_discovered_products_supermarket_sku').on(
      table.supermarketId,
      table.retailerSku,
    ),
  ],
);
