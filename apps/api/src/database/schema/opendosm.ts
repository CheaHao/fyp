import {
  pgTable,
  uuid,
  varchar,
  numeric,
  date,
  timestamp,
  text,
  index,
  uniqueIndex,
  unique,
} from 'drizzle-orm/pg-core';
import { products } from './products';

// ─── OpenDOSM Items (lookup_item) ───────────────────────────────────────────
//
// Product catalog parsed from OpenDOSM's lookup_item.parquet (Step 1).
// Each row represents a product tracked by Malaysia's Department of Statistics.
// ~756 items after filtering nulls. Names are in Malay; translated_name
// stores the Gemini-translated English version (populated in Step 2).

export const opendosmItems = pgTable('opendosm_items', {
  opendosmItemId: uuid('opendosm_item_id').primaryKey().defaultRandom(),
  /** Unique product code from OpenDOSM (e.g. "1", "2", ...). Used as the join key across all PriceCatcher files. */
  itemCode: varchar('item_code', { length: 20 }).notNull().unique(),
  /** Product name in Malay (Bahasa Malaysia), e.g. "Beras Tempatan Biasa (Super Gred)". */
  item: varchar('item', { length: 500 }).notNull(),
  /** Unit of measure, e.g. "1 kg", "1 biji" (piece), "100 g". */
  unit: varchar('unit', { length: 100 }),
  /** Broad product group in Malay, e.g. "Bijirin, Roti dan Produk Bijirin". */
  itemGroup: varchar('item_group', { length: 255 }),
  /** Finer product sub-category in Malay. */
  itemCategory: varchar('item_category', { length: 255 }),
  /** English translation of the Malay product name, populated by Gemini LLM in Step 2. NULL until translated. */
  translatedName: varchar('translated_name', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── OpenDOSM Prices (pricecatcher raw data) ───────────────────────────
//
// Raw price observations from pricecatcher_YYYY-MM.parquet files.
// NOTE: This table is NOT currently used by the import pipeline.
// The pipeline writes prices directly to price_histories (via product_listings)
// to integrate OpenDOSM data with retailer scrape data in a unified schema.
// This table exists for potential future use as a raw data archive.
//
// Indexed on (item_code, date) for time-series queries and
// on source_batch_id for import resume tracking.

export const opendosmPrices = pgTable(
  'opendosm_prices',
  {
    opendosmPriceId: uuid('opendosm_price_id').primaryKey().defaultRandom(),
    itemCode: varchar('item_code', { length: 20 })
      .notNull()
      .references(() => opendosmItems.itemCode, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    sourceBatchId: varchar('source_batch_id', { length: 255 }),
    loadedAt: timestamp('loaded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('idx_opendosm_prices_item_date_price').on(table.itemCode, table.date, table.price),
    index('idx_opendosm_prices_batch').on(table.sourceBatchId),
  ],
);

// ─── Product–OpenDOSM Mappings (fuzzy match results) ───────────────────
//
// Links OpenDOSM item codes to canonical products in the `products` table.
// Created by Step 2 (fuzzy matching) and used by Step 3 (price import).
//
// Unique constraint on (product_id, item_code) prevents duplicate mappings.
// Status values: "approved", "pending_review", "rejected" (MappingStatus enum).
//
// confidence is a hardcoded bucket value: "0.80" (auto-approved) or "0.45"
// (pending review), not the actual pg_trgm similarity score.

export const productOpendosmMappings = pgTable(
  'product_opendosm_mappings',
  {
    mappingId: uuid('mapping_id').primaryKey().defaultRandom(),
    /** FK to the canonical product this OpenDOSM item maps to */
    productId: uuid('product_id')
      .notNull()
      .references(() => products.productId, { onDelete: 'cascade' }),
    /** FK to the OpenDOSM item being mapped */
    itemCode: varchar('item_code', { length: 20 })
      .notNull()
      .references(() => opendosmItems.itemCode, { onDelete: 'cascade' }),
    /** Hardcoded confidence bucket: "0.80" (auto-approved) or "0.45" (pending review) */
    confidence: numeric('confidence', { precision: 3, scale: 2 }),
    /** Mapping status: "approved" | "pending_review" | "rejected" */
    status: varchar('status', { length: 20 }).notNull().default('pending_review'),
    /** Cached English translation (denormalized from opendosm_items.translated_name) */
    translatedName: varchar('translated_name', { length: 500 }),
    /** Price deviation % between OpenDOSM and retailer price (future feature) */
    priceDeviationPct: numeric('price_deviation_pct', { precision: 7, scale: 2 }),
    /** Free-text notes from admin during manual review */
    adminNotes: text('admin_notes'),
    /** Who created this mapping: "auto" (pipeline) or admin user ID */
    mappedBy: varchar('mapped_by', { length: 50 }).notNull().default('auto'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('uq_product_opendosm').on(table.productId, table.itemCode),
    index('idx_opendosm_mappings_status').on(table.status),
  ],
);
