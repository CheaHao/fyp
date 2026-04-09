import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { BaseWorkerProcessor } from '../base-worker.processor';

// ─── FORECAST PIPELINE — NestJS PROCESSOR (STUB) ─────────────────────────────
//
// ForecastProcessor is registered as a BullMQ @Processor but intentionally
// does NO meaningful work. It exists because BaseWorkerProcessor's @OnWorkerEvent
// hooks (onActive/onCompleted/onFailed) require a @Processor class to be wired.
//
// IMPORTANT: As of WorkerModule, this class is NOT registered in providers.
// Lifecycle tracking is handled instead by ForecastEventsListener (a
// @QueueEventsListener that observes pub/sub events without consuming jobs).
// This class remains for reference and for if the architecture changes.
//
// Architecture overview (split-worker pattern):
//
//   NestJS API (PricePredictionsController)
//     │  POST /forecast/trigger
//     │  → creates job_runs (status='pending')
//     │  → forecastQueue.add('forecast-manual', { jobRunId, productIds })
//     ↓
//   Redis (BullMQ forecast queue)
//     ├──→ Python Worker (apps/forecast/worker.py)         ← SOLE JOB CONSUMER
//     │      process_forecast_job():
//     │        Stage 1: data.py  → extract price histories (psycopg2)
//     │        Stage 2: prophet_model.py → train Prophet models (ProcessPoolExecutor)
//     │        Stage 3: writer.py → DELETE+INSERT price_predictions (psycopg2)
//     │
//     └──→ ForecastEventsListener (NestJS Worker — QueueEvents pub/sub)
//            @OnQueueEvent('active')    → jobsService.startRun()
//            @OnQueueEvent('completed') → jobsService.completeRun()
//            @OnQueueEvent('failed')    → jobsService.failRun() or stopRun()
//
// Stop mechanism:
//   POST /forecast/stop → Redis key "jobs:stop-request:forecast:{jobId}"
//   Python worker checks this key between product batches → raises StopRequestedError
//
// Trigger sources:
//   1. Manual: POST /api/v1/price-predictions/forecast/trigger (Manager+ role)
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
      `Forecast job ${job.id} dispatched - ${productIds?.length ? `${productIds.length} products` : 'ALL products'}. ` +
        `Actual processing handled by Python forecast container.`,
    );

    // The Python forecast worker (apps/forecast/) consumes the same BullMQ queue
    // and performs the actual Prophet model training. This NestJS processor exists
    // for job_runs lifecycle tracking via BaseWorkerProcessor hooks.
  }

  protected getJobType(): string {
    return 'forecast';
  }
}
