import { Logger } from '@nestjs/common';
import { WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { NewJobRun } from '@modules/jobs/interfaces';
import { StopRequestedError } from './errors/stop-requested.error';

/**
 * Abstract base class for all BullMQ worker processors.
 * Automatically tracks job lifecycle in the `job_runs` table.
 *
 * Lifecycle hooks:
 *   onActive    → stopStaleRuns() then createRun() with status 'running'
 *   onCompleted → completeRun() sets status 'completed' + duration
 *   onFailed    → failRun() sets status 'failed' + error details
 *
 * Stale-run recovery:
 *   The runIdMap (in-memory BullMQ-job-ID → DB-job-run-ID) is lost when the
 *   worker process restarts. To prevent orphaned 'running' rows, onActive
 *   first calls stopStaleRuns() which marks all 'running' rows on the same
 *   queue as 'stopped' before inserting a new 'running' row.
 *
 * Concrete workers extend this and implement `process(job)`.
 */
export abstract class BaseWorkerProcessor extends WorkerHost {
  // Concrete processors provide their own logger instance so lifecycle logs are
  // emitted under the processor-specific class name.
  protected abstract readonly logger: Logger;

  // This in-memory map ties BullMQ job ids to persisted job-run ids so later
  // lifecycle hooks can update the same database record.

  /** Map of BullMQ job ID → job_runs record ID for lifecycle tracking */
  private readonly runIdMap = new Map<string, string>();

  // JobsService persists lifecycle events to the application's job-run tables,
  // giving operators durable visibility beyond transient worker logs.
  constructor(
    protected readonly jobsService: JobsService,
    protected readonly jobStopRequestsService: JobStopRequestsService,
  ) {
    super();
  }

  // ─── Lifecycle Hooks ────────────────────────────────────────────────────

  // Active-event hook: create the persistent tracking record when the worker
  // actually starts processing the BullMQ job.
  @OnWorkerEvent('active')
  async onActive(job: Job): Promise<void> {
    // Log immediately at activation time so operators can correlate worker
    // activity with BullMQ retries and queue state changes.
    this.logger.log(`Job active: ${job.id} [${job.name}] attempt #${job.attemptsMade + 1}`);

    try {
      // ── Stale-run recovery ───────────────────────────────────────────
      // Mark any previous 'running' rows on this queue as 'stopped'.
      // This handles the case where the worker crashed or restarted after
      // onActive created a 'running' record but before onCompleted/onFailed
      // could update it. Without this, those rows stay 'running' forever.
      await this.jobsService.stopStaleRuns(job.queueName);

      // Capture the normalized metadata needed to create a `job_runs` record as
      // soon as BullMQ starts processing the job.
      const runData: NewJobRun = {
        // Persist the BullMQ job name so dashboards can distinguish scheduled
        // jobs, manual triggers, and processor-specific operations.
        jobName: job.name,
        jobType: this.getJobType(),
        // Jobs may be created manually or by schedulers; default to scheduled
        // when the payload does not say otherwise.
        triggerType: (job.data?.triggerType as string) ?? 'scheduled',
        queueName: job.queueName,
        // BullMQ tracks attempts starting from zero, so we convert to the
        // human-friendly attempt number used in logs and reporting.
        attemptNumber: job.attemptsMade + 1,
        status: 'running',
        startedAt: new Date(),
        // Some jobs are user-triggered while others are system-triggered.
        userId: (job.data?.userId as string) ?? null,
      };

      const run = await this.jobsService.createRun(runData);
      // Cache the created run id so later lifecycle hooks can update the same
      // database row on completion or failure.
      this.runIdMap.set(job.id!, run.jobRunId);
    } catch (error) {
      this.logger.error(`Failed to create job_runs record for job ${job.id}`, error);
    }
  }

  // Completion hook: close out the tracking record after successful execution.
  @OnWorkerEvent('completed')
  async onCompleted(job: Job): Promise<void> {
    // BullMQ timestamps let us report how long the worker spent on the job.
    const durationMs = job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : 0;

    this.logger.log(`Job completed: ${job.id} [${job.name}] (${durationMs}ms)`);

    const runId = this.runIdMap.get(job.id!);
    if (runId) {
      try {
        // Mark the persisted job run as successful once BullMQ confirms the
        // terminal completed state.
        await this.jobsService.completeRun(runId, durationMs);
        await this.jobStopRequestsService.clearStopRequest(job.queueName, job.id!);
      } catch (error) {
        this.logger.error(`Failed to update job_runs for completed job ${job.id}`, error);
      }
      // Remove the in-memory mapping once the lifecycle is fully resolved.
      this.runIdMap.delete(job.id!);
    }
    // If no run id exists, the active hook likely failed earlier; the worker
    // still finishes the BullMQ job without throwing from bookkeeping code.
  }

  // Failure hook: record terminal errors and cleanup the in-memory run mapping.
  @OnWorkerEvent('failed')
  async onFailed(job: Job, error: Error): Promise<void> {
    // Failed jobs still compute a duration so retries and operations tooling can
    // see how much work happened before the error surfaced.
    const durationMs = job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : 0;

    this.logger.error(
      `Job failed: ${job.id} [${job.name}] attempt #${job.attemptsMade} — ${error.message}`,
    );

    const runId = this.runIdMap.get(job.id!);
    if (runId) {
      try {
        if (error instanceof StopRequestedError) {
          await this.jobsService.stopRun(runId, durationMs, error.message);
        } else {
          // Persist the failure details so they remain queryable even after logs
          // rotate or the worker restarts.
          await this.jobsService.failRun(runId, error, durationMs);
        }
        await this.jobStopRequestsService.clearStopRequest(job.queueName, job.id!);
      } catch (err) {
        this.logger.error(`Failed to update job_runs for failed job ${job.id}`, err);
      }
      // Clear the mapping after the terminal failure state is recorded.
      this.runIdMap.delete(job.id!);
    }
    // Missing run ids are tolerated here for the same reason as completion:
    // lifecycle persistence should never mask the real job failure.
  }

  // ─── Abstract ───────────────────────────────────────────────────────────

  // Subclasses identify their own logical job type while reusing the shared
  // lifecycle bookkeeping above.
  /**
   * Returns the job type string for this processor (e.g. 'import', 'ingestion').
   * Used when creating job_runs records so the shared lifecycle hooks can stay
   * generic while concrete processors label their own work correctly.
   */
  protected abstract getJobType(): string;
}
