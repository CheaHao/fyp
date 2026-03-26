import { pgTable, uuid, varchar, text, boolean, timestamp, index } from 'drizzle-orm/pg-core';
import { tsvector } from './custom-types';
import { sql } from 'drizzle-orm';

// ─── Categories ─────────────────────────────────────────────────────────────//
// Hierarchical product categories (e.g. "Beverages" > "Soft Drinks").
// parentName is nullable — null means a top-level category.
export const categories = pgTable('categories', {
  categoryId: uuid('category_id').primaryKey().defaultRandom(),
  categoryName: varchar('category_name', { length: 255 }).notNull(),
  parentName: varchar('parent_name', { length: 255 }),
});

// ─── Products (canonical master catalog) ───────────────────────────────────────
//
// Retailer-agnostic product records. Each product may have many product_listings
// (one per supermarket that stocks it). The search_vector column is a tsvector
// used by PostgreSQL full-text search.

export const products = pgTable(
  'products',
  {
    productId: uuid('product_id').primaryKey().defaultRandom(),
    categoryId: uuid('category_id').references(() => categories.categoryId, {
      onDelete: 'set null',
    }),
    name: varchar('name', { length: 255 }).notNull(),
    brand: varchar('brand', { length: 255 }),
    unitLabel: varchar('unit_label', { length: 100 }),
    unitSize: varchar('unit_size', { length: 50 }),
    // EAN-13 / UPC barcode. Populated when scraped from retailers that publish
    // barcodes (e.g. Pandan Midas Mart). Used for:
    //   1. Barcode-first matching in the ingestion pipeline (Step 0)
    //   2. SARA eligibility lookup via MyKasih API
    // Partial index idx_products_barcode created in migration 0009.
    barcode: varchar('barcode', { length: 50 }),
    imageUrl: text('image_url'),
    // Simple dietary tags: 'vegetarian', 'pescatarian', 'no_pork', 'no_beef'.
    // Used by SARA product recommendation filters.
    dietaryTags: text('dietary_tags')
      .array()
      .default(sql`'{}'::text[]`),
    searchVector: tsvector('search_vector'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('products_search_vector_idx').using('gin', table.searchVector)],
);
