import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobsModule } from '@modules/jobs/jobs.module';
import { ImportsModule } from '@modules/imports/imports.module';
import { IngestionModule } from '@modules/ingestion/ingestion.module';
import { DEFAULT_JOB_OPTIONS } from './constants';
import { OpendosmImportProcessor } from './processors/opendosm-import.processor';
import { IngestionProcessor } from './processors/ingestion.processor';
import { ForecastEventsListener } from './listeners/forecast-events.listener';

// ─── SCRAPING FLOW — WORKER CONTAINER ENTRY ─────────────────────────────────
//
// This module runs ONLY in the Worker container (valuetrack-worker).
// It imports IngestionModule to get access to IngestionService + adapters,
// and registers the BullMQ processors that listen for jobs on Redis queues.
//
// When the API container enqueues an ingestion job into Redis, the
// IngestionProcessor below picks it up and calls IngestionService.runIngestion().
//
// Container: valuetrack-worker (Dockerfile.worker, entrypoint: worker.ts)
// ─────────────────────────────────────────────────────────────────────────────
@Module({
  imports: [
    // Register all worker queues with shared default options
    BullModule.registerQueue(
      { name: QueueName.IMPORT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.INGESTION, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.ALERT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.FORECAST, defaultJobOptions: DEFAULT_JOB_OPTIONS },
    ),
    // JobsModule persists lifecycle telemetry emitted by BaseWorkerProcessor.
    JobsModule,
    // ImportsModule provides the domain service used by import workers.
    ImportsModule,
    // IngestionModule provides the domain service used by retailer scrape jobs.
    IngestionModule,
  ],
  // Each processor subscribes to one queue and delegates the domain work to the
  // corresponding service module.
  providers: [OpendosmImportProcessor, IngestionProcessor, ForecastEventsListener],
  // Export the Bull bindings in case another worker-facing module needs them.
  exports: [BullModule],
})
export class WorkerModule {}
