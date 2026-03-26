-- Migration: Add bullmq_job_id to job_runs + create job_logs table
-- Required for: Phase 1 (job tracking fix) + Phase 2 (full job logs)

-- 1. Add bullmq_job_id column to job_runs for stop-job mapping
ALTER TABLE job_runs ADD COLUMN IF NOT EXISTS bullmq_job_id VARCHAR(100);

-- 2. Create job_logs table for structured worker log output
CREATE TABLE IF NOT EXISTS job_logs (
  log_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_run_id   UUID NOT NULL REFERENCES job_runs(job_run_id) ON DELETE CASCADE,
  "timestamp"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  level        VARCHAR(10) NOT NULL DEFAULT 'info',
  message      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_job_logs_run_timestamp
  ON job_logs (job_run_id, "timestamp");
