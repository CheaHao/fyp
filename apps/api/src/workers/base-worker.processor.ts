import { Logger } from '@nestjs/common';
import { WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JobsService } from '@modules/jobs/services';
import { NewJobRun } from '@modules/jobs/interfaces';

/**
 * Abstract base class for all BullMQ worker processors.
 * Automatically tracks job lifecycle in the `job_runs` table.
 *
 * Concrete workers extend this and implement `process(job)`.
 */
export abstract class BaseWorkerProcessor extends WorkerHost {
  protected abstract readonly logger: Logger;

  /** Map of BullMQ job ID → job_runs record ID for lifecycle tracking */
  private readonly runIdMap = new Map<string, string>();

  constructor(protected readonly jobsService: JobsService) {
    super();
  }

  // ─── Lifecycle Hooks ────────────────────────────────────────────────────

  @OnWorkerEvent('active')
  async onActive(job: Job): Promise<void> {
    this.logger.log(`Job active: ${job.id} [${job.name}] attempt #${job.attemptsMade + 1}`);

    try {
      const runData: NewJobRun = {
        jobName: job.name,
        jobType: this.getJobType(),
        triggerType: (job.data?.triggerType as string) ?? 'scheduled',
        queueName: job.queueName,
        attemptNumber: job.attemptsMade + 1,
        status: 'running',
        startedAt: new Date(),
        userId: (job.data?.userId as string) ?? null,
      };

      const run = await this.jobsService.createRun(runData);
      this.runIdMap.set(job.id!, run.jobRunId);
    } catch (error) {
      this.logger.error(`Failed to create job_runs record for job ${job.id}`, error);
    }
  }

  @OnWorkerEvent('completed')
  async onCompleted(job: Job): Promise<void> {
    const durationMs = job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : 0;

    this.logger.log(`Job completed: ${job.id} [${job.name}] (${durationMs}ms)`);

    const runId = this.runIdMap.get(job.id!);
    if (runId) {
      try {
        await this.jobsService.completeRun(runId, durationMs);
      } catch (error) {
        this.logger.error(`Failed to update job_runs for completed job ${job.id}`, error);
      }
      this.runIdMap.delete(job.id!);
    }
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job, error: Error): Promise<void> {
    const durationMs = job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : 0;

    this.logger.error(
      `Job failed: ${job.id} [${job.name}] attempt #${job.attemptsMade} — ${error.message}`,
    );

    const runId = this.runIdMap.get(job.id!);
    if (runId) {
      try {
        await this.jobsService.failRun(runId, error, durationMs);
      } catch (err) {
        this.logger.error(`Failed to update job_runs for failed job ${job.id}`, err);
      }
      this.runIdMap.delete(job.id!);
    }
  }

  // ─── Abstract ───────────────────────────────────────────────────────────

  /**
   * Returns the job type string for this processor (e.g. 'import', 'ingestion').
   * Used when creating job_runs records.
   */
  protected abstract getJobType(): string;
}
