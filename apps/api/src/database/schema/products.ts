import { pgTable, uuid, varchar, boolean, timestamp } from 'drizzle-orm/pg-core';

// ─── Categories ─────────────────────────────────────────────────────────────

export const categories = pgTable('categories', {
  categoryId: uuid('category_id').primaryKey().defaultRandom(),
  categoryName: varchar('category_name', { length: 255 }).notNull(),
  parentName: varchar('parent_name', { length: 255 }),
});

// ─── Products ───────────────────────────────────────────────────────────────

export const products = pgTable('products', {
  productId: uuid('product_id').primaryKey().defaultRandom(),
  categoryId: uuid('category_id').references(() => categories.categoryId, {
    onDelete: 'set null',
  }),
  brand: varchar('brand', { length: 255 }),
  unitLabel: varchar('unit_label', { length: 100 }),
  unitSize: varchar('unit_size', { length: 50 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
