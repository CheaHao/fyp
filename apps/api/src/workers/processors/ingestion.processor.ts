import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { IngestionService } from '@modules/ingestion/services';
import { IngestionJobData } from '@modules/ingestion/interfaces';
import { BaseWorkerProcessor } from '../base-worker.processor';
import { StopRequestedError } from '../errors/stop-requested.error';

// ─── SCRAPING FLOW — STEP 2 (Worker Container) ─────────────────────────────
//
// This processor listens on the BullMQ "ingestion" queue in Redis.
// When the API container enqueues a job (via IngestionController), BullMQ
// dispatches it here. The processor delegates to IngestionService.runIngestion()
// which coordinates the adapter → scrape → match → persist pipeline.
//
// Lifecycle tracking (job_runs table) is handled by the BaseWorkerProcessor
// parent class. This processor only needs to implement process() and getJobType().
//
// Flow: Redis queue → IngestionProcessor.process() → IngestionService.runIngestion()
// ─────────────────────────────────────────────────────────────────────────────
@Processor(QueueName.INGESTION)
export class IngestionProcessor extends BaseWorkerProcessor {
  // The logger name matches the processor class so queue-worker output can be
  // filtered quickly during ingestion incidents.
  protected readonly logger = new Logger(IngestionProcessor.name);

  // The base processor handles lifecycle bookkeeping while this concrete
  // processor only supplies ingestion-specific execution logic.
  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    private readonly ingestionService: IngestionService,
  ) {
    super(jobsService, jobStopRequestsService);
  }

  /**
   * Execute one ingestion job. A job may target a single supermarket or all
   * registered adapters depending on the queued payload.
   */
  async process(job: Job<IngestionJobData>): Promise<void> {
    // Ingestion jobs may be scoped to one supermarket for manual retries, or
    // left empty so the service fans out across every registered adapter.
    const { supermarketId } = job.data;
    this.logger.log(
      `Processing ingestion job: ${job.id}${supermarketId ? ` (supermarket=${supermarketId})` : ' (all adapters)'}`,
    );

    // Delegate the heavy lifting to the ingestion service so matching and price
    // upsert behavior stays centralized in the ingestion module.
    const summaries = await this.ingestionService.runIngestion(supermarketId, {
      assertCanContinue: async () => {
        if (!job.id) return;

        const shouldStop = await this.jobStopRequestsService.isStopRequested(
          job.queueName,
          job.id,
        );

        if (shouldStop) {
          await this.jobStopRequestsService.clearStopRequest(job.queueName, job.id);
          throw new StopRequestedError(`Ingestion job ${job.id} stopped by admin request`);
        }
      },
    });

    // Summaries are emitted as structured log lines so operators can inspect
    // scrape volume, dedup behavior, and error counts without querying tables.
    // Log each adapter summary separately to make queue logs useful even when a
    // single job processes multiple retailers.
    for (const summary of summaries) {
      this.logger.log(
        `[${summary.adapterName}] scraped=${summary.totalScraped} updated=${summary.pricesUpdated} ` +
          `dedup=${summary.pricesSkippedDedup} discovered=${summary.discoveredNew} errors=${summary.errors.length}`,
      );
    }
  }

  // Used by the base processor when it records job-run lifecycle entries.
  // Keeping the type string here lets the shared base class stay generic while
  // still storing meaningful job categories in persistence.
  protected getJobType(): string {
    return 'ingestion';
  }
}
