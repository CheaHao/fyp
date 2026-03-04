import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  doublePrecision,
} from 'drizzle-orm/pg-core';
import { products } from './products';

// ─── Supermarkets ───────────────────────────────────────────────────────────

export const supermarkets = pgTable('supermarkets', {
  supermarketId: uuid('supermarket_id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  websiteUrl: text('website_url'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Stores ─────────────────────────────────────────────────────────────────

export const stores = pgTable('stores', {
  storeId: uuid('store_id').primaryKey().defaultRandom(),
  supermarketId: uuid('supermarket_id')
    .notNull()
    .references(() => supermarkets.supermarketId, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  address: text('address'),
  lat: doublePrecision('lat'),
  lon: doublePrecision('lon'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Product Listings ───────────────────────────────────────────────────────

export const productListings = pgTable('product_listings', {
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
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
