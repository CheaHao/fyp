import { alertRules, alertEvents } from '@database/schema';

// ─── Alert Rules ────────────────────────────────────────────────────────────

export type AlertRule = typeof alertRules.$inferSelect;
export type NewAlertRule = typeof alertRules.$inferInsert;

// ─── Alert Events ───────────────────────────────────────────────────────────

export type AlertEvent = typeof alertEvents.$inferSelect;
export type NewAlertEvent = typeof alertEvents.$inferInsert;

// ─── Composite Types ────────────────────────────────────────────────────────

export interface AlertRuleWithEvents extends AlertRule {
  events: AlertEvent[];
}
