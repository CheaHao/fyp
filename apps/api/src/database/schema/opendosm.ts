import {
  pgTable,
  uuid,
  varchar,
  numeric,
  date,
  timestamp,
  index,
  unique,
} from 'drizzle-orm/pg-core';
import { products } from './products';

// ─── OpenDOSM Items (lookup_item) ───────────────────────────────────────────

export const opendosmItems = pgTable('opendosm_items', {
  opendosmItemId: uuid('opendosm_item_id').primaryKey().defaultRandom(),
  itemCode: varchar('item_code', { length: 20 }).notNull().unique(),
  item: varchar('item', { length: 500 }).notNull(),
  unit: varchar('unit', { length: 100 }),
  itemGroup: varchar('item_group', { length: 255 }),
  itemCategory: varchar('item_category', { length: 255 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── OpenDOSM Prices (pricecatcher) ────────────────────────────────────────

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
    index('idx_opendosm_prices_item_date').on(table.itemCode, table.date),
    index('idx_opendosm_prices_batch').on(table.sourceBatchId),
  ],
);

// ─── Product–OpenDOSM Mappings (admin-curated) ─────────────────────────────

export const productOpendosmMappings = pgTable(
  'product_opendosm_mappings',
  {
    mappingId: uuid('mapping_id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.productId, { onDelete: 'cascade' }),
    itemCode: varchar('item_code', { length: 20 })
      .notNull()
      .references(() => opendosmItems.itemCode, { onDelete: 'cascade' }),
    confidence: numeric('confidence', { precision: 3, scale: 2 }),
    mappedBy: varchar('mapped_by', { length: 50 }).notNull().default('admin'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('uq_product_opendosm').on(table.productId, table.itemCode)],
);
