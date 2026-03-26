// ─── Job Run Types ─────────────────────────────────────────────────────────────
//
// Inferred from the Drizzle schema so types stay in sync with migrations.
// JobRun = SELECT shape, NewJobRun = INSERT shape.

import { jobRuns, jobLogs } from '@database/schema';

// ─── Job Runs ───────────────────────────────────────────────────────────────

export type JobRun = typeof jobRuns.$inferSelect;
export type NewJobRun = typeof jobRuns.$inferInsert;

// ─── Job Logs ───────────────────────────────────────────────────────────────

export type JobLog = typeof jobLogs.$inferSelect;
export type NewJobLog = typeof jobLogs.$inferInsert;
