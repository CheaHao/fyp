import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobsService } from '@modules/jobs/services';
import { ImportsService } from '@modules/imports/services';
import { BaseWorkerProcessor } from '../base-worker.processor';

@Processor(QueueName.IMPORT)
export class OpendosmImportProcessor extends BaseWorkerProcessor {
  protected readonly logger = new Logger(OpendosmImportProcessor.name);

  constructor(
    jobsService: JobsService,
    private readonly importsService: ImportsService,
  ) {
    super(jobsService);
  }

  async process(job: Job<{ importId: string }>): Promise<void> {
    this.logger.log(`Processing OpenDOSM import: ${job.data.importId}`);
    await this.importsService.processImportJob(job.data.importId);
  }

  protected getJobType(): string {
    return 'opendosm_import';
  }
}
