import { Controller, Post, Body, Get, NotFoundException, UseGuards } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { JobStopRequestsService } from '@modules/jobs/services';
import { TriggerIngestionDto, TriggerSeedDto } from '../dto';
import { IngestionService, ProductSeedingService } from '../services';

// ─── SCRAPING FLOW — STEP 1 (API Container) ──────────────────────────────────
//
// This controller is the ENTRY POINT for the entire scraping pipeline.
// It runs inside the API container (valuetrack-api) and exposes REST endpoints
// under POST /api/v1/ingestion/trigger.
//
// The controller does NOT scrape anything itself. It only enqueues a BullMQ job
// into the Redis-backed "ingestion" queue. The actual scraping happens in the
// Worker container (valuetrack-worker) which picks up jobs from that queue.
//
// Flow: Client → IngestionController → Redis Queue → (worker picks it up)
//
// Triggering methods:
//   - Manual (current):  POST /api/v1/ingestion/trigger with admin JWT
//   - Automatic (future): Add @nestjs/schedule CronJob to call ingestionQueue.add()
// ──────────────────────────────────────────────────────────────────────────────
@Controller('ingestion')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IngestionController {
  constructor(
    private readonly ingestionService: IngestionService,
    private readonly productSeedingService: ProductSeedingService,
    private readonly jobStopRequestsService: JobStopRequestsService,
    @InjectQueue(QueueName.INGESTION) private readonly ingestionQueue: Queue,
  ) {}

  /**
   * Trigger an ingestion run immediately (async via queue).
   *
   * This endpoint pushes a job message into the BullMQ "ingestion" queue
   * stored in Redis. It returns immediately with the jobId — the caller
   * does not wait for the scrape to finish.
   *
   * The job payload tells the worker which supermarket to scrape:
   *   - If supermarketId is provided → scrape only that retailer
   *   - If omitted → scrape ALL registered adapters
   *
   * The job is then picked up by IngestionProcessor in the Worker container.
   *
   * Usage:
   *   POST /api/v1/ingestion/trigger
   *   Headers: Authorization: Bearer <admin-jwt>
   *   Body: { "supermarketId": "<uuid>" }  (optional — omit to scrape all)
   */
  @Post('trigger')
  @Roles('admin')
  async triggerIngestion(@Body() dto: TriggerIngestionDto) {
    // Enqueue the job into Redis. The worker container listens on this queue.
    // 'ingestion-manual' is the job name — used for logging and job_runs tracking.
    const job = await this.ingestionQueue.add('ingestion-manual', {
      supermarketId: dto.supermarketId,
      triggerType: 'manual',
    });

    // Return immediately — scraping happens asynchronously in the worker.
    return {
      message: 'Ingestion job queued',
      jobId: job.id,
      supermarketId: dto.supermarketId ?? 'all',
    };
  }

  @Post('stop')
  @Roles('admin')
  async stopIngestion() {
    const activeJobs = await this.ingestionQueue.getJobs(['active'], 0, 20, true);
    const activeJobIds = activeJobs
      .map((job) => job.id)
      .filter((jobId): jobId is string => typeof jobId === 'string');

    if (activeJobIds.length === 0) {
      throw new NotFoundException('No running ingestion job found');
    }

    await Promise.all(
      activeJobIds.map((jobId) =>
        this.jobStopRequestsService.requestStop(QueueName.INGESTION, jobId),
      ),
    );

    return {
      message: 'Stop requested for ingestion job',
      jobIds: activeJobIds,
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

  /**
   * Trigger the one-time product seeding pipeline.
   * Seeds baseline retailer as canonical products, then matches
   * remaining retailers against those products.
   */
  @Post('seed')
  @Roles('admin')
  async triggerSeed(@Body() dto: TriggerSeedDto) {
    const adapterMap = this.ingestionService.getAdapterMap();

    const summaries = await this.productSeedingService.seedAll(
      adapterMap,
      dto.baselineSupermarketId,
    );

    return { message: 'Seeding complete', summaries };
  }
}
