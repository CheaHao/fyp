import { Controller, Post, Body, Get, UseGuards } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { TriggerIngestionDto } from '../dto';
import { IngestionService } from '../services';

@Controller('ingestion')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IngestionController {
  constructor(
    private readonly ingestionService: IngestionService,
    @InjectQueue(QueueName.INGESTION) private readonly ingestionQueue: Queue,
  ) {}

  /**
   * Trigger an ingestion run immediately (async via queue).
   */
  @Post('trigger')
  @Roles('admin')
  async triggerIngestion(@Body() dto: TriggerIngestionDto) {
    const job = await this.ingestionQueue.add('ingestion-manual', {
      supermarketId: dto.supermarketId,
      triggerType: 'manual',
    });

    return {
      message: 'Ingestion job queued',
      jobId: job.id,
      supermarketId: dto.supermarketId ?? 'all',
    };
  }

  /**
   * List registered adapters.
   */
  @Get('adapters')
  @Roles('admin')
  getAdapters() {
    return { adapters: this.ingestionService.getRegisteredAdapters() };
  }
}
