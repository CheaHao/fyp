import { pgTable, uuid, varchar, numeric, timestamp } from 'drizzle-orm/pg-core';
import { users } from './users';
import { stores } from './retailers';
import { products } from './products';

// ─── Spending Transactions ──────────────────────────────────────────────────

export const spendingTransactions = pgTable('spending_transactions', {
  spendingTransactionId: uuid('spending_transaction_id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.userId, { onDelete: 'cascade' }),
  storeId: uuid('store_id').references(() => stores.storeId, {
    onDelete: 'set null',
  }),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
  totalAmount: numeric('total_amount', { precision: 10, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('MYR'),
  source: varchar('source', { length: 50 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Spending Items ─────────────────────────────────────────────────────────

export const spendingItems = pgTable('spending_items', {
  spendingItemId: uuid('spending_item_id').primaryKey().defaultRandom(),
  spendingTransactionId: uuid('spending_transaction_id')
    .notNull()
    .references(() => spendingTransactions.spendingTransactionId, { onDelete: 'cascade' }),
  productId: uuid('product_id').references(() => products.productId, {
    onDelete: 'set null',
  }),
  quantity: numeric('quantity', { precision: 10, scale: 3 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
  lineTotal: numeric('line_total', { precision: 10, scale: 2 }).notNull(),
});
