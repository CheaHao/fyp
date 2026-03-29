import { pgTable, uuid, varchar, text, timestamp, jsonb, pgEnum, index } from 'drizzle-orm/pg-core';
import { users } from './users';

// ─── Enums ──────────────────────────────────────────────────────────────────

export const approvalStatusEnum = pgEnum('approval_status', ['pending', 'approved', 'rejected']);

// ─── Approval Requests ──────────────────────────────────────────────────────

export const approvalRequests = pgTable(
  'approval_requests',
  {
    requestId: uuid('request_id').primaryKey().defaultRandom(),
    requestType: varchar('request_type', { length: 100 }).notNull(),
    status: approvalStatusEnum('status').notNull().default('pending'),
    requestedBy: uuid('requested_by')
      .notNull()
      .references(() => users.userId, { onDelete: 'cascade' }),
    reviewedBy: uuid('reviewed_by').references(() => users.userId, { onDelete: 'set null' }),
    entityType: varchar('entity_type', { length: 100 }).notNull(),
    entityId: varchar('entity_id', { length: 255 }),
    payload: jsonb('payload'),
    reviewNote: text('review_note'),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    executedAt: timestamp('executed_at', { withTimezone: true }),
  },
  (table) => [
    index('idx_approval_requests_status').on(table.status),
    index('idx_approval_requests_requested_by').on(table.requestedBy),
    index('idx_approval_requests_entity').on(table.entityType, table.entityId),
  ],
);
