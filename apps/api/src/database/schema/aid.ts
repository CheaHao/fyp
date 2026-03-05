import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  date,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { products } from './products';
import { supermarkets } from './retailers';

// ─── Aid Programs ───────────────────────────────────────────────────────────

export const aidPrograms = pgTable('aid_programs', {
  aidProgramId: uuid('aid_program_id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Aid Product Eligibility ────────────────────────────────────────────────

export const aidProductEligibility = pgTable(
  'aid_product_eligibility',
  {
    aidProductEligibilityId: uuid('aid_product_eligibility_id').primaryKey().defaultRandom(),
    aidProgramId: uuid('aid_program_id')
      .notNull()
      .references(() => aidPrograms.aidProgramId, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.productId, { onDelete: 'cascade' }),
    eligible: boolean('eligible').notNull().default(true),
    effectiveFrom: date('effective_from'),
    effectiveTo: date('effective_to'),
    source: varchar('source', { length: 100 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('uq_aid_product').on(table.aidProgramId, table.productId)],
);

// ─── Aid Supermarket Eligibility ────────────────────────────────────────────

export const aidSupermarketEligibility = pgTable(
  'aid_supermarket_eligibility',
  {
    aidSupermarketEligibilityId: uuid('aid_supermarket_eligibility_id')
      .primaryKey()
      .defaultRandom(),
    aidProgramId: uuid('aid_program_id')
      .notNull()
      .references(() => aidPrograms.aidProgramId, { onDelete: 'cascade' }),
    supermarketId: uuid('supermarket_id')
      .notNull()
      .references(() => supermarkets.supermarketId, { onDelete: 'cascade' }),
    eligible: boolean('eligible').notNull().default(true),
    effectiveFrom: date('effective_from'),
    effectiveTo: date('effective_to'),
    source: varchar('source', { length: 100 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('uq_aid_supermarket').on(table.aidProgramId, table.supermarketId)],
);
