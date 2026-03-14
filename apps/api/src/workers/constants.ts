import { QueueName } from '@valuetrack/shared-types';
import { DefaultJobOptions } from 'bullmq';

// Single source of truth for the queues this application registers in both the
// API process and the worker process.

// ─── Queue Names ────────────────────────────────────────────────────────────

export const ALL_QUEUE_NAMES = [
  // Import queue for dataset ingestion and normalization jobs.
  QueueName.IMPORT,
  // Ingestion queue for retailer scrape and pricing refresh jobs.
  QueueName.INGESTION,
  // Alert queue for downstream notification workloads.
  QueueName.ALERT,
  // Forecast queue for predictive or analytical background jobs.
  QueueName.FORECAST,
] as const;

// Shared retry and retention defaults applied when queues are registered so job
// behavior stays consistent across modules.

// ─── Default Job Options ────────────────────────────────────────────────────

export const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  // Retry transient failures a few times before permanently marking the job as
  // failed.
  attempts: 3,
  // Exponential backoff spaces retries out more aggressively each time,
  // reducing pressure on dependent services after an outage.
  backoff: {
    type: 'exponential',
    delay: 5_000, // 5s → 25s → 125s
  },
  // Completed jobs are kept briefly for debugging and admin visibility without
  // growing Redis indefinitely.
  removeOnComplete: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  },
  // Failed jobs stay longer because they are more likely to need investigation.
  removeOnFail: {
    age: 30 * 24 * 60 * 60, // 30 days in seconds
  },
};
