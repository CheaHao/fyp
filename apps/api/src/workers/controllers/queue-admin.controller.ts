import { Controller, Get, UseGuards } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { UserRole, QueueName, QueueHealthStats } from '@valuetrack/shared-types';

@Controller('admin/queues')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class QueueAdminController {
  constructor(
    @InjectQueue(QueueName.IMPORT) private readonly importQueue: Queue,
    @InjectQueue(QueueName.INGESTION) private readonly ingestionQueue: Queue,
    @InjectQueue(QueueName.ALERT) private readonly alertQueue: Queue,
    @InjectQueue(QueueName.FORECAST) private readonly forecastQueue: Queue,
  ) {}

  @Get()
  async getStats(): Promise<{ queues: QueueHealthStats[] }> {
    const queues = [this.importQueue, this.ingestionQueue, this.alertQueue, this.forecastQueue];

    const stats = await Promise.all(
      queues.map(async (queue) => {
        const counts = await queue.getJobCounts(
          'waiting',
          'active',
          'completed',
          'failed',
          'delayed',
        );
        return {
          name: queue.name,
          waiting: counts.waiting ?? 0,
          active: counts.active ?? 0,
          completed: counts.completed ?? 0,
          failed: counts.failed ?? 0,
          delayed: counts.delayed ?? 0,
        };
      }),
    );

    return { queues: stats };
  }
}
