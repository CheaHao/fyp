import { Logger } from '@nestjs/common';
import { QueueEventsHost, QueueEventsListener, OnQueueEvent, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';

// ─── FORECAST PIPELINE — LIFECYCLE TRACKER (NestJS Worker) ──────────────────
//
// ForecastEventsListener observes BullMQ queue events via Redis pub/sub and
// transitions the internal job_runs record through its lifecycle states.
//
// It uses @QueueEventsListener / QueueEventsHost — this means it subscribes to
// BullMQ's pub/sub channel WITHOUT registering as a job consumer. Only the
// Python forecast worker (apps/forecast/worker.py) actually processes jobs.
//
// This replaces the earlier ForecastProcessor (@Processor) approach which
// registered a competing NestJS consumer on the same queue. The QueueEvents
// pattern is the correct way to track jobs without consuming them.
//
// Lifecycle state machine (job_runs.status):
//   pending        → created by PricePredictionsController.triggerForecast()
//   running        → set here by onActive() when Python worker picks up the job
//   completed      → set here by onCompleted() when Python worker finishes
//   failed         → set here by onFailed() on error
//   stopped        → set here by onFailed() when failedReason contains 'stopped by admin'
//
// jobRunId linkage:
//   The controller embeds jobRunId in the BullMQ job payload. This listener
//   fetches the full job from Redis (forecastQueue.getJob(jobId)) on every event
//   to extract job.data.jobRunId. This is the bridge between BullMQ's job ID
//   and ValueTrack's internal job_runs primary key.
// ─────────────────────────────────────────────────────────────────────────────
@QueueEventsListener(QueueName.FORECAST)
export class ForecastEventsListener extends QueueEventsHost {
  private readonly logger = new Logger(ForecastEventsListener.name);

  constructor(
    private readonly jobsService: JobsService,
    private readonly jobStopRequestsService: JobStopRequestsService,
    @InjectQueue(QueueName.FORECAST) private readonly forecastQueue: Queue,
  ) {
    super();
  }

  /**
   * BullMQ 'active' event — Python worker picked up the job and started processing.
   *
   * Fetches the full job from Redis to extract jobRunId from the job payload,
   * then transitions job_runs from 'pending' → 'running'.
   *
   * Note: The event callback only receives { jobId }. The full job (including
   * job.data.jobRunId) must be fetched separately via forecastQueue.getJob().
   */
  @OnQueueEvent('active')
  async onActive(args: { jobId: string; prev?: string }, id: string): Promise<void> {
    this.logger.log(`Forecast job active: ${args.jobId}`);
    try {
      const job = await this.forecastQueue.getJob(args.jobId);
      const jobRunId = job?.data?.jobRunId as string | undefined;
      if (jobRunId) {
        await this.jobsService.startRun(jobRunId, args.jobId);
      }
    } catch (error) {
      this.logger.error(`Failed to update job_runs for active forecast ${args.jobId}`, error);
    }
  }

  /**
   * BullMQ 'completed' event — Python worker finished all three stages successfully.
   *
   * Computes wall-clock duration from BullMQ's processedOn/finishedOn timestamps
   * and transitions job_runs to 'completed'.
   *
   * Also clears any lingering stop-request Redis key (defensive cleanup in case the
   * job completed before the stop request was checked by the Python worker).
   */
  @OnQueueEvent('completed')
  async onCompleted(
    args: { jobId: string; returnvalue?: string; prev?: string },
    id: string,
  ): Promise<void> {
    this.logger.log(`Forecast job completed: ${args.jobId}`);
    try {
      const job = await this.forecastQueue.getJob(args.jobId);
      const jobRunId = job?.data?.jobRunId as string | undefined;
      if (jobRunId) {
        const durationMs =
          job?.finishedOn && job?.processedOn ? job.finishedOn - job.processedOn : 0;
        await this.jobsService.completeRun(jobRunId, durationMs);
      }
      await this.jobStopRequestsService.clearStopRequest(QueueName.FORECAST, args.jobId);
    } catch (error) {
      this.logger.error(`Failed to update job_runs for completed forecast ${args.jobId}`, error);
    }
  }

  /**
   * BullMQ 'failed' event — Python worker threw an exception or was stopped.
   *
   * Two distinct failure types, distinguished by failedReason text:
   *
   *   1. Admin stop request:
   *      failedReason contains 'stopped by admin' (set by Python StopRequestedError).
   *      → calls jobsService.stopRun() → job_runs.status = 'stopped'
   *
   *   2. Genuine error (Prophet crash, OOM, DB connection failure, etc.):
   *      Any other failedReason.
   *      → calls jobsService.failRun() → job_runs.status = 'failed'
   *
   * In both cases, the stop-request Redis key is cleared as defensive cleanup.
   */
  @OnQueueEvent('failed')
  async onFailed(
    args: { jobId: string; failedReason: string; prev?: string },
    id: string,
  ): Promise<void> {
    this.logger.error(`Forecast job failed: ${args.jobId} — ${args.failedReason}`);
    try {
      const job = await this.forecastQueue.getJob(args.jobId);
      const jobRunId = job?.data?.jobRunId as string | undefined;
      if (jobRunId) {
        const durationMs =
          job?.finishedOn && job?.processedOn ? job.finishedOn - job.processedOn : 0;
        // Distinguish admin stop from genuine failure
        const isStopRequest = args.failedReason?.includes('stopped by admin');
        if (isStopRequest) {
          await this.jobsService.stopRun(jobRunId, durationMs, args.failedReason);
        } else {
          await this.jobsService.failRun(jobRunId, args.failedReason, durationMs);
        }
      }
      await this.jobStopRequestsService.clearStopRequest(QueueName.FORECAST, args.jobId);
    } catch (error) {
      this.logger.error(`Failed to update job_runs for failed forecast ${args.jobId}`, error);
    }
  }
}
