import { pgTable, uuid, varchar, integer, timestamp, unique } from 'drizzle-orm/pg-core';
import { users } from './users';
import { products } from './products';

// ─── Carts ──────────────────────────────────────────────────────────────────

export const carts = pgTable(
  'carts',
  {
    cartId: uuid('cart_id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.userId, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull().default('My Cart'),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('carts_user_id_unique').on(t.userId)],
);

// ─── Cart Items ─────────────────────────────────────────────────────────────

export const cartItems = pgTable(
  'cart_items',
  {
    cartItemId: uuid('cart_item_id').primaryKey().defaultRandom(),
    cartId: uuid('cart_id')
      .notNull()
      .references(() => carts.cartId, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.productId, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('cart_items_cart_id_product_id_unique').on(t.cartId, t.productId)],
);
