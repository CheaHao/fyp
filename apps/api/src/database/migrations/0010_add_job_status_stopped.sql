-- Add 'stopped' value to the job_status enum.
-- Used when a new job supersedes a previously-running job on the same queue,
-- or when the worker restarts and orphaned 'running' records need cleanup.
ALTER TYPE "job_status" ADD VALUE IF NOT EXISTS 'stopped';
