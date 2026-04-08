import { pgTable, uuid, varchar, text, integer, timestamp, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './users';

// ─── Enums ──────────────────────────────────────────────────────────────────//
// PostgreSQL enum types for job lifecycle states.
// These are referenced by the job_runs and opendosm_imports tables below.
//
// job_status lifecycle:
//   pending  → running → completed   (happy path)
//   pending  → running → failed      (job threw an error / exhausted retries)
//   running  → stopped               (superseded: a new job activated on the
//                                      same queue while this one was still
//                                      marked as running — typically caused by
//                                      a worker crash/restart that lost the
//                                      in-memory runIdMap before the completed
//                                      or failed hook could fire)
export const jobStatusEnum = pgEnum('job_status', [
  'pending',
  'running',
  'completed',
  'failed',
  'stopped',
]);

export const importStatusEnum = pgEnum('import_status', [
  'pending',
  'processing',
  'completed',
  'failed',
]);

// ─── Job Runs ───────────────────────────────────────────────────────────────//
// Audit log for every BullMQ job execution (ingestion, forecast, alert, import).
// Created by BaseWorkerProcessor.onActive() when BullMQ starts processing;
// updated with status/duration/errors when it completes, fails, or is stopped.
//
// Stale-job recovery: If a worker crashes between onActive (status='running')
// and onCompleted/onFailed, the row is orphaned. The next onActive call for
// the same queue marks all orphaned running rows as 'stopped' before creating
// a new record. See BaseWorkerProcessor.onActive() and JobsService.stopStaleRuns().
export const jobRuns = pgTable('job_runs', {
  jobRunId: uuid('job_run_id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.userId, {
    onDelete: 'set null',
  }),
  bullmqJobId: varchar('bullmq_job_id', { length: 100 }),
  jobName: varchar('job_name', { length: 255 }).notNull(),
  jobType: varchar('job_type', { length: 50 }).notNull(),
  triggerType: varchar('trigger_type', { length: 50 }).notNull(),
  queueName: varchar('queue_name', { length: 100 }).notNull(),
  attemptNumber: integer('attempt_number').notNull().default(1),
  status: jobStatusEnum('status').notNull().default('pending'),
  startedAt: timestamp('started_at', { withTimezone: true }),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  durationMs: integer('duration_ms'),
  errorSummary: text('error_summary'),
  errorStack: text('error_stack'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Job Logs ───────────────────────────────────────────────────────────────//
// Append-only log entries emitted by workers during job execution.
// Workers write structured progress messages; the admin dashboard streams them.
export const jobLogs = pgTable('job_logs', {
  logId: uuid('log_id').primaryKey().defaultRandom(),
  jobRunId: uuid('job_run_id')
    .notNull()
    .references(() => jobRuns.jobRunId, { onDelete: 'cascade' }),
  timestamp: timestamp('timestamp', { withTimezone: true }).notNull().defaultNow(),
  level: varchar('level', { length: 10 }).notNull().default('info'),
  message: text('message').notNull(),
});

// ─── OpenDOSM Imports ───────────────────────────────────────────────────────//
// Tracks Parquet file uploads from Malaysia’s OpenDOSM PriceCatcher dataset.
// Each row represents one uploaded file and its processing outcome.
export const opendosmImports = pgTable('opendosm_imports', {
  opendosmImportId: uuid('opendosm_import_id').primaryKey().defaultRandom(),
  jobRunId: uuid('job_run_id').references(() => jobRuns.jobRunId, {
    onDelete: 'set null',
  }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.userId, { onDelete: 'cascade' }),
  filePath: text('file_path').notNull(),
  fileName: varchar('file_name', { length: 255 }).notNull(),
  datasetVersion: varchar('dataset_version', { length: 100 }),
  status: importStatusEnum('status').notNull().default('pending'),
  rowsRead: integer('rows_read'),
  rowsLoaded: integer('rows_loaded'),
  rowsRejected: integer('rows_rejected'),
  rowsSkipped: integer('rows_skipped'),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
  startedAt: timestamp('started_at', { withTimezone: true }),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  errorSummary: text('error_summary'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
