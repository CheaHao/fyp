// ─── Job Run Types ─────────────────────────────────────────────────────────────
//
// Inferred from the Drizzle schema so types stay in sync with migrations.
// JobRun = SELECT shape, NewJobRun = INSERT shape.

import { jobRuns } from '@database/schema';

// ─── Job Runs ───────────────────────────────────────────────────────────────

export type JobRun = typeof jobRuns.$inferSelect;
export type NewJobRun = typeof jobRuns.$inferInsert;
