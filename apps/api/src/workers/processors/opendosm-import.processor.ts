// ─── OPENDOSM IMPORT PIPELINE — ASYNC WORKER ────────────────────────────────
//
// OpendosmImportProcessor is the worker-side entry point for the pricecatcher
// async upload flow. It sits in the IMPORT BullMQ queue and is triggered
// when an admin uploads a pricecatcher_YYYY-MM.parquet file via the API.
//
// Pipeline position:
//   POST /imports/opendosm/pricecatcher
//     → ImportsService.uploadPricecatcher() (saves file, creates DB record)
//       → importQueue.add('opendosm-pricecatcher', { importId })  [enqueue]
//         → HERE: OpendosmImportProcessor.process()              [worker]
//           → ImportsService.processImportJob(importId)          [delegate]
//             → streams parquet in 1000-row batches
//               → writes to opendosm_prices staging table
//
// This processor is intentionally thin. All heavy logic lives in ImportsService:
//   - Parquet streaming via ParquetParserService (async generator)
//   - FK safety filtering (pre-loaded validItemCodes Set)
//   - Batch inserts into opendosm_prices (ON CONFLICT DO NOTHING)
//   - Progress tracking (opendosm_imports.rows_read / rows_loaded / rows_rejected)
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
import { ImportsService } from '@modules/imports/services';
import { BaseWorkerProcessor } from '../base-worker.processor';

@Processor(QueueName.IMPORT)
export class OpendosmImportProcessor extends BaseWorkerProcessor {
  protected readonly logger = new Logger(OpendosmImportProcessor.name);

  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    jobLoggerService: JobLoggerService,
    private readonly importsService: ImportsService,
  ) {
    super(jobsService, jobStopRequestsService, jobLoggerService);
  }

  /**
   * Execute a queued pricecatcher import job.
   *
   * The job payload contains only the importId (a UUID). All other context
   * (file path, dataset version, status tracking) is loaded from the
   * opendosm_imports table by ImportsService.processImportJob().
   *
   * The small payload is intentional: it keeps BullMQ job data lean and
   * separates job identity (importId) from mutable job state (the DB record).
   *
   * @param job  BullMQ job with { importId: string } payload
   */
  async process(job: Job<{ importId: string }>): Promise<void> {
    this.logger.log(`Processing OpenDOSM import: ${job.data.importId}`);
    await this.importsService.processImportJob(job.data.importId);
  }

  /**
   * Returns the job type tag stored in job_runs.job_type.
   * Used by BaseWorkerProcessor to categorise this job in the DB.
   */
  protected getJobType(): string {
    return JobType.IMPORT;
  }
}
