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
import { products } from './products';

// ─── Discovered Products (staging table for scraped items awaiting review) ─────
//
// Every scrape run (Step 5–6) inserts raw product data here via upsert.
// Products stay in "pending" status until an admin approves or dismisses them
// through the discovered-products review API (Step 7).
//
// Unique constraint: (supermarket_id, retailer_sku) — ensures one row per
// product per retailer. Re-scraping the same SKU updates existing rows.
//
// Related tables:
//   supermarkets  — FK supermarket_id identifies the source retailer
//   products      — approved items are later linked to canonical products
// ─────────────────────────────────────────────────────────────────────────────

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
    // EAN-13 barcode scraped from the retailer (if available).
    // Carried through from ScrapedProduct.barcode → ingestion pipeline step 0.
    // When an admin approves this discovered product, the barcode flows into
    // both products.barcode and product_listings.barcode.
    // Partial index idx_discovered_products_barcode created in migration 0009.
    barcode: varchar('barcode', { length: 50 }),
    rawData: jsonb('raw_data'),
    discoveredAt: timestamp('discovered_at', { withTimezone: true }).notNull().defaultNow(),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    matchCandidateProductId: uuid('match_candidate_product_id').references(
      () => products.productId,
      { onDelete: 'set null' },
    ),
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
