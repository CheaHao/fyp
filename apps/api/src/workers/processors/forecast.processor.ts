import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { BaseWorkerProcessor } from '../base-worker.processor';

// ─── FORECAST FLOW — Worker Processor Stub ──────────────────────────────────
//
// Architecture: The forecast feature uses a split-worker pattern:
//
//   NestJS API (this codebase)         Python Forecast Worker (apps/forecast/)
//   ┌─────────────────────┐            ┌─────────────────────────────────┐
//   │ Controller enqueues  │  BullMQ   │ worker.py consumes job          │
//   │ job to Redis queue  ─┼──────────►│ → data.py extracts prices       │
//   │                      │  "forecast"│ → prophet_model.py trains       │
//   │ This processor       │   queue   │ → ets_model.py trains           │
//   │ tracks job lifecycle │           │ → writer.py writes to DB        │
//   └─────────────────────┘            └─────────────────────────────────┘
//
// Both the NestJS worker and the Python worker listen on the same BullMQ queue.
// BullMQ dispatches a copy of each job to BOTH consumers:
//   - Python worker: does the actual Prophet/ETS model training + DB writes
//   - NestJS worker (this file): only tracks job lifecycle in the job_runs table
//     via BaseWorkerProcessor hooks (onActive, onCompleted, onFailed, etc.)
//
// Trigger sources:
//   1. Manual: POST /api/v1/price-predictions/forecast/trigger (admin only)
//   2. Cron:   FORECAST_CRON env var (default: "0 2 * * 0" = Sunday 2 AM)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Job data schema for forecast jobs.
 * Matches the payload sent by the controller's triggerForecast() method
 * and consumed by the Python worker's process_forecast_job() function.
 */
export interface ForecastJobData {
  /** Optional list of product UUIDs to forecast. Empty/undefined = ALL active products. */
  productIds?: string[];
  /** Override horizons (default: [7, 14, 30] from Python config). */
  horizonDays?: number[];
  /** How this job was triggered: "manual" (API) or "cron" (scheduler). */
  triggerType?: string;
}

@Processor(QueueName.FORECAST)
export class ForecastProcessor extends BaseWorkerProcessor {
  protected readonly logger = new Logger(ForecastProcessor.name);

  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    jobLoggerService: JobLoggerService,
  ) {
    super(jobsService, jobStopRequestsService, jobLoggerService);
  }

  /**
   * BullMQ process handler. This is intentionally a no-op stub because the
   * actual forecasting work is done by the Python worker (apps/forecast/).
   *
   * The BaseWorkerProcessor base class provides lifecycle hooks that
   * automatically record job start/completion/failure in the job_runs table,
   * which is the only purpose of this NestJS processor.
   */
  async process(job: Job<ForecastJobData>): Promise<void> {
    const { productIds } = job.data ?? {};
    this.logger.log(
      `Forecast job ${job.id} dispatched — ${productIds?.length ? `${productIds.length} products` : 'ALL products'}. ` +
        `Actual processing handled by Python forecast container.`,
    );

    // The Python forecast worker (apps/forecast/) consumes the same BullMQ queue
    // and performs the actual Prophet/ETS training. This NestJS processor exists
    // for job_runs lifecycle tracking via BaseWorkerProcessor hooks.
  }

  protected getJobType(): string {
    return 'forecast';
  }
}
