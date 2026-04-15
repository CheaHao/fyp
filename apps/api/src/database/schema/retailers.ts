import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  doublePrecision,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { products } from './products';

// ─── Supermarkets (retailer chains) ───────────────────────────────────────────
//
// Top-level entity for each grocery chain (Jaya Grocer, Lotus, AEON, Mydin).
// The supermarket_id is referenced by adapters, discovered_products, and
// product_listings to identify which retailer owns each piece of data.

export const supermarkets = pgTable('supermarkets', {
  supermarketId: uuid('supermarket_id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  websiteUrl: text('website_url'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Stores (physical locations) ─────────────────────────────────────────────
//
// Individual store branches of a supermarket chain.
// lat/lon are optional — populated for map-based nearest-store features.

export const stores = pgTable('stores', {
  storeId: uuid('store_id').primaryKey().defaultRandom(),
  supermarketId: uuid('supermarket_id')
    .notNull()
    .references(() => supermarkets.supermarketId, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  address: text('address'),
  lat: doublePrecision('lat'),
  lon: doublePrecision('lon'),
  openingHours: text('opening_hours'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Product Listings (retailer-specific SKU link) ───────────────────────────
//
// Junction between canonical products and supermarkets. Each row represents
// "this product is sold at this supermarket under this SKU / URL".
// Created when an admin approves a discovered_product.

export const productListings = pgTable(
  'product_listings',
  {
    productListingId: uuid('product_listing_id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.productId, { onDelete: 'cascade' }),
    supermarketId: uuid('supermarket_id')
      .notNull()
      .references(() => supermarkets.supermarketId, { onDelete: 'cascade' }),
    retailerSku: varchar('retailer_sku', { length: 255 }),
    sourceUrl: text('source_url'),
    packSize: varchar('pack_size', { length: 50 }),
    packUnit: varchar('pack_unit', { length: 50 }),
    // Retailer-specific barcode for this listing. May differ from the
    // canonical products.barcode (e.g. store-pack vs single-unit).
    // Partial index idx_product_listings_barcode created in migration 0009.
    barcode: varchar('barcode', { length: 50 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Prevent duplicate listings for the same SKU at the same retailer.
    // Partial index (WHERE retailer_sku IS NOT NULL) so that NULL-SKU listings
    // (e.g. manually created stubs) are excluded from the constraint entirely.
    // Without .where(), drizzle-kit generate emits a non-partial index — matches
    // the SQL standard but differs from what the hand-written migration intended.
    uniqueIndex('uq_product_listings_sku_supermarket')
      .on(table.retailerSku, table.supermarketId)
      .where(sql`"retailer_sku" IS NOT NULL`),
  ],
);
