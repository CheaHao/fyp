import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { QueueName, QueueHealthStats } from '@valuetrack/shared-types';
import { MANAGER_AND_ABOVE } from '@common/constants/permissions';
import { JobsService } from '@modules/jobs/services';

// Admin-only queue observability endpoint. This lets the API process inspect
// worker health without needing to run any jobs itself.
@Controller('admin/queues')
// Protect the queue dashboard with the same auth and role gates as other admin
// operational endpoints.
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...MANAGER_AND_ABOVE)
export class QueueAdminController {
  // Each BullMQ queue is injected separately so the controller can aggregate
  // health metrics across all worker domains in one response.
  constructor(
    @InjectQueue(QueueName.IMPORT) private readonly importQueue: Queue,
    @InjectQueue(QueueName.INGESTION) private readonly ingestionQueue: Queue,
    @InjectQueue(QueueName.ALERT) private readonly alertQueue: Queue,
    @InjectQueue(QueueName.FORECAST) private readonly forecastQueue: Queue,
    private readonly jobsService: JobsService,
  ) {}

  @Get('stats')
  async getQueueStats(@Query('period') period?: string) {
    return this.jobsService.getQueueStats(period || '7d');
  }

  /**
   * Return a lightweight health snapshot for every registered queue. The UI can
   * use this to spot backlogs, failed jobs, or workers that have stopped
   * draining tasks.
   */
  @Get()
  async getStats(): Promise<{ queues: QueueHealthStats[] }> {
    // Keep the list explicit so only the queues this API surface owns are
    // exposed to admin clients.
    const queues = [this.importQueue, this.ingestionQueue, this.alertQueue, this.forecastQueue];

    // Query every queue in parallel so the health endpoint stays fast even as
    // more background domains are added.
    const stats = await Promise.all(
      queues.map(async (queue) => {
        // BullMQ exposes per-state counts, which are enough for a simple
        // operational dashboard without enumerating individual jobs.
        const counts = await queue.getJobCounts(
          'waiting',
          'active',
          'completed',
          'failed',
          'delayed',
        );
        return {
          // Mirror the queue health type expected by shared admin clients.
          name: queue.name,
          waiting: counts.waiting ?? 0,
          active: counts.active ?? 0,
          completed: counts.completed ?? 0,
          failed: counts.failed ?? 0,
          delayed: counts.delayed ?? 0,
        };
      }),
    );

    // Wrap the array in an object so the response shape can evolve later
    // without becoming a breaking change for consumers.
    return { queues: stats };
  }
}
