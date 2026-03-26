import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { QueueAdminController } from './controllers';
import { DEFAULT_JOB_OPTIONS } from './constants';
import { JobsModule } from '@modules/jobs/jobs.module';

/**
 * API-side module that registers BullMQ queues for admin stats.
 * This gives the API process access to queue instances for getJobCounts()
 * without running any worker processors.
 */
@Module({
  imports: [
    JobsModule,
    // Register queue handles only; this module is for observability endpoints,
    // not background job execution.
    BullModule.registerQueue(
      { name: QueueName.IMPORT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.INGESTION, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.ALERT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
      { name: QueueName.FORECAST, defaultJobOptions: DEFAULT_JOB_OPTIONS },
    ),
  ],
  // The controller is the only public surface here because this module exists
  // purely to expose queue state to authenticated admins.
  // Expose the admin controller that reads queue counts for the dashboard.
  controllers: [QueueAdminController],
  // Re-export BullModule so parent modules can reuse the same queue bindings.
  exports: [BullModule],
})
export class QueueAdminModule {}
