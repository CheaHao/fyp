import { Logger } from '@nestjs/common';
import { QueueEventsHost, QueueEventsListener, OnQueueEvent, InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';

// ─── FORECAST FLOW — Queue Events Lifecycle Tracker ─────────────────────────
//
// Replaces the previous ForecastProcessor (which was a BullMQ Worker that
// competed with the Python worker for jobs). This listener uses BullMQ's
// QueueEvents pub/sub mechanism to observe job lifecycle events WITHOUT
// consuming any jobs — only the Python worker processes forecast jobs.
//
// The controller pre-creates a job_runs record with status='pending' and
// passes the jobRunId in the BullMQ job data. This listener transitions
// that record through running → completed/failed/stopped.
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
