// ─── OPENDOSM IMPORT PIPELINE — ASYNC WORKER ────────────────────────────────
//
// OpendosmImportProcessor is the worker-side entry point for all OpenDOSM async
// jobs. It sits in the IMPORT BullMQ queue and dispatches on job.name:
//
//   'opendosm-pipeline' — Stage 2 + 3 sequential (primary UI entry point):
//     POST /imports/opendosm/run-pipeline
//       → controller queries completed uploads, enqueues with uploads array
//         → HERE: process() → matchingService.matchAll()
//                           → priceImportService.importFromUploads(uploads)
//     Runs matching first, then price import in the same job. This guarantees
//     any newly auto_approved mappings are available when Stage 3 reads them.
//
//   'opendosm-pricecatcher' — Stage 1B: stream pricecatcher parquet → opendosm_prices
//     POST /imports/opendosm/pricecatcher
//       → ImportsService.uploadPricecatcher() (saves file, creates DB record, enqueues)
//         → HERE: process() → importsService.processImportJob(importId)
//
//   'opendosm-match' — Stage 2 only (advanced, not in UI):
//     POST /imports/opendosm/match
//       → controller enqueues job with empty payload
//         → HERE: process() → matchingService.matchAll()
//
//   'opendosm-price-import' — Stage 3 only (advanced, not in UI):
//     POST /imports/opendosm/price-import
//       → controller queries completed uploads, enqueues with uploads array
//         → HERE: process() → priceImportService.importFromUploads(uploads)
//
// This processor is intentionally thin. All heavy logic lives in the services.
//
// Lifecycle tracking (job_runs table) is handled by the base class:
//   BaseWorkerProcessor.onActive()    → stopStaleRuns → startRun
//   BaseWorkerProcessor.onCompleted() → completeRun
//   BaseWorkerProcessor.onFailed()    → failRun or stopRun
// ─────────────────────────────────────────────────────────────────────────────

import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JobType, QueueName } from '@valuetrack/shared-types';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import {
  ImportsService,
  PricecatcherMatchingService,
  PricecatcherPriceImportService,
} from '@modules/imports/services';
import { BaseWorkerProcessor } from '../base-worker.processor';

@Processor(QueueName.IMPORT)
export class OpendosmImportProcessor extends BaseWorkerProcessor {
  protected readonly logger = new Logger(OpendosmImportProcessor.name);

  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    jobLoggerService: JobLoggerService,
    private readonly importsService: ImportsService,
    private readonly matchingService: PricecatcherMatchingService,
    private readonly priceImportService: PricecatcherPriceImportService,
  ) {
    super(jobsService, jobStopRequestsService, jobLoggerService);
  }
  async process(job: Job<any>): Promise<void> {
    switch (job.name) {
      case 'opendosm-pipeline':
        // Stage 2 then Stage 3 in sequence within one job.
        // matchAll() runs first so any newly auto_approved mappings are
        // immediately available when importFromUploads() reads them.
        this.logger.log('Processing OpenDOSM pipeline: matching then price import');
        await this.matchingService.matchAll();
        this.logger.log(
          `Pipeline: matching done, starting price import (${job.data.uploads?.length ?? 0} files)`,
        );
        await this.priceImportService.importFromUploads(job.data.uploads);
        break;
      case 'opendosm-pricecatcher':
        this.logger.log(`Processing OpenDOSM import: ${job.data.importId}`);
        await this.importsService.processImportJob(job.data.importId);
        break;
      case 'opendosm-match':
        this.logger.log('Processing OpenDOSM matching');
        await this.matchingService.matchAll();
        break;
      case 'opendosm-price-import':
        this.logger.log(
          `Processing OpenDOSM price import (${job.data.uploads?.length ?? 0} files)`,
        );
        await this.priceImportService.importFromUploads(job.data.uploads);
        break;
      default:
        this.logger.warn(`Unknown job name: ${job.name}`);
        break;
    }
  }

  /**
   * Returns the job type tag stored in job_runs.job_type.
   * Used by BaseWorkerProcessor to categorise this job in the DB.
   */
  protected getJobType(): string {
    return JobType.IMPORT;
  }
}
