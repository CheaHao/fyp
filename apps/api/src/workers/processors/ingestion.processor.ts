import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobsService } from '@modules/jobs/services';
import { IngestionService } from '@modules/ingestion/services';
import { IngestionJobData } from '@modules/ingestion/interfaces';
import { BaseWorkerProcessor } from '../base-worker.processor';

@Processor(QueueName.INGESTION)
export class IngestionProcessor extends BaseWorkerProcessor {
  protected readonly logger = new Logger(IngestionProcessor.name);

  constructor(
    jobsService: JobsService,
    private readonly ingestionService: IngestionService,
  ) {
    super(jobsService);
  }

  async process(job: Job<IngestionJobData>): Promise<void> {
    const { supermarketId } = job.data;
    this.logger.log(
      `Processing ingestion job: ${job.id}${supermarketId ? ` (supermarket=${supermarketId})` : ' (all adapters)'}`,
    );

    const summaries = await this.ingestionService.runIngestion(supermarketId);

    for (const summary of summaries) {
      this.logger.log(
        `[${summary.adapterName}] scraped=${summary.totalScraped} updated=${summary.pricesUpdated} ` +
          `dedup=${summary.pricesSkippedDedup} discovered=${summary.discoveredNew} errors=${summary.errors.length}`,
      );
    }
  }

  protected getJobType(): string {
    return 'ingestion';
  }
}
