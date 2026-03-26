import { pgTable, uuid, integer, numeric, varchar, unique } from 'drizzle-orm/pg-core';
import { categories } from './products';

// ─── Household Quantity Map ──────────────────────────────────────────────────
//
// Recommended purchase quantities per category and household size.
// Used by the SARA product recommendation engine to suggest how much
// of each product category a household should buy per period.
//
// Example: categoryId = "Rice", householdSize = 4, suggestedQuantity = 10,
//          suggestedUnit = "kg", periodDays = 30  (10 kg of rice/month for 4 ppl)

export const householdQuantityMap = pgTable(
  'household_quantity_map',
  {
    householdQuantityMapId: uuid('household_quantity_map_id').primaryKey().defaultRandom(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.categoryId, { onDelete: 'cascade' }),
    householdSize: integer('household_size').notNull(),
    suggestedQuantity: numeric('suggested_quantity', { precision: 8, scale: 2 }).notNull(),
    suggestedUnit: varchar('suggested_unit', { length: 50 }).notNull(),
    periodDays: integer('period_days').notNull().default(30),
  },
  (table) => [unique('uq_household_category_size').on(table.categoryId, table.householdSize)],
);
