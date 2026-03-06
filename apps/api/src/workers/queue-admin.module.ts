import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { QueueAdminController } from './controllers';
import { DEFAULT_JOB_OPTIONS } from './constants';

/**
 * API-side module that registers BullMQ queues for admin stats.
 * This gives the API process access to queue instances for getJobCounts()
 * without running any worker processors.
 */
@Module({
  imports: [
    BullModule.registerQueue(
      { name: QueueName.IMPORT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.INGESTION, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.ALERT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.FORECAST, defaultJobOptions: DEFAULT_JOB_OPTIONS },
    ),
  ],
  controllers: [QueueAdminController],
  exports: [BullModule],
})
export class QueueAdminModule {}
