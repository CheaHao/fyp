import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobsModule } from '@modules/jobs/jobs.module';
import { ImportsModule } from '@modules/imports/imports.module';
import { IngestionModule } from '@modules/ingestion/ingestion.module';
import { DEFAULT_JOB_OPTIONS } from './constants';
import { OpendosmImportProcessor } from './processors/opendosm-import.processor';
import { IngestionProcessor } from './processors/ingestion.processor';

@Module({
  imports: [
    // Register all worker queues with shared default options
    BullModule.registerQueue(
      { name: QueueName.IMPORT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.INGESTION, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.ALERT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.FORECAST, defaultJobOptions: DEFAULT_JOB_OPTIONS },
    ),
    JobsModule,
    ImportsModule,
    IngestionModule,
  ],
  providers: [OpendosmImportProcessor, IngestionProcessor],
  exports: [BullModule],
})
export class WorkerModule {}
