import { jobRuns } from '@database/schema';

// ─── Job Runs ───────────────────────────────────────────────────────────────

export type JobRun = typeof jobRuns.$inferSelect;
export type NewJobRun = typeof jobRuns.$inferInsert;
