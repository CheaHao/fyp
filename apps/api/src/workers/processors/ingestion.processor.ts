import { Logger } from '@nestjs/common';
import { InjectQueue, OnWorkerEvent, Processor } from '@nestjs/bullmq';
import { Job, Queue } from 'bullmq';
import { JobType, QueueName } from '@valuetrack/shared-types';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { IngestionService, ProductSeedingService } from '@modules/ingestion/services';
import { IngestionJobData, IngestionRunSummary } from '@modules/ingestion/interfaces';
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
// lockDuration must exceed the longest expected ingestion run (scraping all
// retailers can take 30–60 min). BullMQ's default is 30 s, which causes the
// job to be marked stalled and automatically retried — producing the
// "superseded by a newer job" error seen in production.
// 4 hours (14_400_000 ms) gives a safe upper bound for any realistic run.
@Processor(QueueName.INGESTION, { lockDuration: 14_400_000 })
export class IngestionProcessor extends BaseWorkerProcessor {
  // The logger name matches the processor class so queue-worker output can be
  // filtered quickly during ingestion incidents.
  protected readonly logger = new Logger(IngestionProcessor.name);

  // The base processor handles lifecycle bookkeeping while this concrete
  // processor only supplies ingestion-specific execution logic.
  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    jobLoggerService: JobLoggerService,
    private readonly ingestionService: IngestionService,
    private readonly productSeedingService: ProductSeedingService,
    @InjectQueue(QueueName.INGESTION) private readonly ingestionQueue: Queue,
  ) {
    super(jobsService, jobStopRequestsService, jobLoggerService);
  }

  /**
   * Execute one ingestion job. A job may target a single supermarket or all
   * registered adapters depending on the queued payload.
   */
  async process(job: Job<IngestionJobData>): Promise<any> {
    if (job.name === 'seed-products') {
      return this.processSeed(job);
    }

    // Ingestion jobs may be scoped to one supermarket for manual retries, or
    // left empty so the service fans out across every registered adapter.
    const { supermarketId } = job.data;
    this.logger.log(
      `Processing ingestion job: ${job.id}${supermarketId ? ` (supermarket=${supermarketId})` : ' (all adapters)'}`,
    );

    // Delegate the heavy lifting to the ingestion service so matching and price
    // upsert behavior stays centralized in the ingestion module.
    const summaries = await this.ingestionService.runIngestion(supermarketId, {
      jobId: job.id,
      assertCanContinue: async () => {
        if (!job.id) return;

        const shouldStop = await this.jobStopRequestsService.isStopRequested(job.queueName, job.id);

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
      await this.logToJob(
        'info',
        `[${summary.adapterName}] scraped=${summary.totalScraped} updated=${summary.pricesUpdated} ` +
          `dedup=${summary.pricesSkippedDedup} discovered=${summary.discoveredNew} errors=${summary.errors.length}`,
      );
    }

    // If no seed will be needed, clear the scrapeCache now — before BullMQ
    // serializes the return value. Holding all adapter product objects in memory
    // while JsonStringify runs causes OOM on full ingestion runs.
    const totalDiscovered = summaries.reduce((sum, s) => sum + s.discoveredNew, 0);
    if (totalDiscovered === 0 && job.id) {
      this.ingestionService.clearScrapeCache(job.id);
    }

    // Return summaries so onCompleted can inspect discoveredNew for auto-chain decision
    return summaries;
  }

  private async processSeed(job: Job<any>): Promise<void> {
    const { baselineSupermarketId, sourceIngestionJobId } = job.data;

    // Fail-fast: seed requires pre-scraped results from a preceding ingestion job.
    // Manual seed without a prior ingestion is not supported.
    if (!sourceIngestionJobId) {
      throw new Error(
        'Seed job requires sourceIngestionJobId — seed can only run after an ingestion job. ' +
          'Trigger an ingestion first, and the seed will auto-chain.',
      );
    }

    const cachedResults = this.ingestionService.getCachedScrapeResults(sourceIngestionJobId);
    if (!cachedResults || cachedResults.size === 0) {
      throw new Error(
        `No cached scrape results found for ingestion job ${sourceIngestionJobId}. ` +
          `The worker process may have restarted between ingestion and seed.`,
      );
    }

    this.logger.log(
      `Processing seed job: ${job.id} (baseline=${baselineSupermarketId || 'default'}, ` +
        `source=${sourceIngestionJobId}, cachedAdapters=${cachedResults.size})`,
    );
    await this.logToJob(
      'info',
      `Starting product seeding pipeline (using cached scrape results from job ${sourceIngestionJobId})`,
    );

    try {
      const summaries = await this.productSeedingService.seedAll(
        cachedResults,
        baselineSupermarketId || cachedResults.keys().next().value!,
      );

      for (const summary of summaries) {
        this.logger.log(`[Seed] ${summary.adapterName}: ${JSON.stringify(summary)}`);
        await this.logToJob(
          'info',
          `[Seed] ${summary.adapterName}: created=${summary.productsCreated} matched=${summary.matchedToExisting} errors=${summary.errors.length}`,
        );
      }
    } finally {
      // Always clean up cache to prevent memory leaks
      this.ingestionService.clearScrapeCache(sourceIngestionJobId);
    }
  }

  @OnWorkerEvent('completed')
  async onCompleted(job: Job): Promise<void> {
    await super.onCompleted(job);

    // Auto-chain: after a scrape job completes, enqueue a seed job ONLY if
    // the ingestion discovered new products that need seeding.
    // Without this guard, the seed job runs after every scrape and re-scrapes
    // all products again just to match them — wasting ~45 minutes.
    if (job.name !== 'seed-products') {
      try {
        // Check if any adapter reported newly discovered products
        const summaries: IngestionRunSummary[] = job.returnvalue ?? [];
        const totalDiscovered = Array.isArray(summaries)
          ? summaries.reduce((sum, s) => sum + (s?.discoveredNew ?? 0), 0)
          : 0;

        if (totalDiscovered === 0) {
          this.logger.log(
            `Skipping auto-chain seed — no new products discovered in ingestion ${job.id}`,
          );
          return;
        }

        const adapters = this.ingestionService.getAdapterMap();
        const baselineId = adapters.keys().next().value;
        if (baselineId) {
          this.logger.log(
            `Auto-chaining seed job after ingestion ${job.id} (${totalDiscovered} new products discovered)`,
          );

          const run = await this.jobsService.createRun({
            jobName: 'seed-auto',
            jobType: 'seed',
            triggerType: 'event',
            queueName: QueueName.INGESTION,
            status: 'pending',
            userId: job.data?.userId ?? null,
          });

          const seedJob = await this.ingestionQueue.add('seed-products', {
            baselineSupermarketId: baselineId,
            sourceIngestionJobId: job.id,
            triggerType: 'event',
            userId: job.data?.userId ?? null,
            jobRunId: run.jobRunId,
          });

          await this.jobsService.updateRunBullmqJobId(run.jobRunId, seedJob.id!);
        }
      } catch (error) {
        this.logger.error(`Failed to auto-chain seed job after ingestion ${job.id}`, error);
      }
    }
  }

  // Used by the base processor when it records job-run lifecycle entries.
  // Keeping the type string here lets the shared base class stay generic while
  // still storing meaningful job categories in persistence.
  protected getJobType(): string {
    return JobType.INGESTION;
  }
}
