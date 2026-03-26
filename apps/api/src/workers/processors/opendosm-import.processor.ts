import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JobType, QueueName } from '@valuetrack/shared-types';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { ImportsService } from '@modules/imports/services';
import { BaseWorkerProcessor } from '../base-worker.processor';

// Worker processor for import jobs sourced from OpenDOSM datasets. It plugs
// import-specific execution into the shared worker lifecycle tracking.
@Processor(QueueName.IMPORT)
export class OpendosmImportProcessor extends BaseWorkerProcessor {
  // Using a processor-specific logger makes it easy to separate import worker
  // activity from ingestion or alert traffic in shared logs.
  protected readonly logger = new Logger(OpendosmImportProcessor.name);

  // The processor stays thin by delegating dataset-specific work to the imports
  // service while inheriting run tracking from the base worker processor.
  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    jobLoggerService: JobLoggerService,
    private readonly importsService: ImportsService,
  ) {
    super(jobsService, jobStopRequestsService, jobLoggerService);
  }

  /**
   * Execute one queued import by passing the import id through to the imports
   * domain service.
   */
  async process(job: Job<{ importId: string }>): Promise<void> {
    // The queued payload is intentionally small; the imports service loads the
    // rest of the context from persistent storage using this id.
    this.logger.log(`Processing OpenDOSM import: ${job.data.importId}`);
    await this.importsService.processImportJob(job.data.importId);
  }

  // Used by the shared base processor when it writes job-run metadata.
  // This job type becomes the durable category stored in the job-runs table.
  protected getJobType(): string {
    return JobType.IMPORT;
  }
}
