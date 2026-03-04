import {
  pgTable,
  uuid,
  varchar,
  numeric,
  boolean,
  integer,
  timestamp,
  text,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { products } from './products';

// ─── Enums ──────────────────────────────────────────────────────────────────

export const alertDirectionEnum = pgEnum('alert_direction', ['above', 'below']);

// ─── Alert Rules ────────────────────────────────────────────────────────────

export const alertRules = pgTable('alert_rules', {
  alertRuleId: uuid('alert_rule_id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.userId, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.productId, { onDelete: 'cascade' }),
  targetPrice: numeric('target_price', { precision: 10, scale: 2 }).notNull(),
  direction: alertDirectionEnum('direction').notNull(),
  cooldownMinutes: integer('cooldown_minutes').notNull().default(1440),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Alert Events ───────────────────────────────────────────────────────────

export const alertEvents = pgTable('alert_events', {
  alertEventId: uuid('alert_event_id').primaryKey().defaultRandom(),
  alertRuleId: uuid('alert_rule_id')
    .notNull()
    .references(() => alertRules.alertRuleId, { onDelete: 'cascade' }),
  observedPrice: numeric('observed_price', { precision: 10, scale: 2 }).notNull(),
  triggeredAt: timestamp('triggered_at', { withTimezone: true }).notNull(),
  status: varchar('status', { length: 20 }).notNull(),
  errorCode: varchar('error_code', { length: 50 }),
  payloadRef: text('payload_ref'),
});
