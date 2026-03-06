import { QueueName } from '@valuetrack/shared-types';
import { DefaultJobOptions } from 'bullmq';

// ─── Queue Names ────────────────────────────────────────────────────────────

export const ALL_QUEUE_NAMES = [
  QueueName.IMPORT,
  QueueName.INGESTION,
  QueueName.ALERT,
  QueueName.FORECAST,
] as const;

// ─── Default Job Options ────────────────────────────────────────────────────

export const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 5_000, // 5s → 25s → 125s
  },
  removeOnComplete: {
    age: 7 * 24 * 60 * 60, // 7 days in seconds
  },
  removeOnFail: {
    age: 30 * 24 * 60 * 60, // 30 days in seconds
  },
};
