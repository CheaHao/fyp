import {
  Controller,
  Post,
  Body,
  Get,
  Res,
  HttpStatus,
  NotFoundException,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Response } from 'express';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName, JobType, TriggerType, UserRole } from '@valuetrack/shared-types';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { STAFF_AND_ABOVE, hasMinRole } from '@common/constants/permissions';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { ApprovalsService } from '@modules/approvals/services';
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
@UseInterceptors(AuditInterceptor)
export class IngestionController {
  constructor(
    private readonly ingestionService: IngestionService,
    private readonly productSeedingService: ProductSeedingService,
    private readonly jobStopRequestsService: JobStopRequestsService,
    private readonly jobsService: JobsService,
    private readonly approvalsService: ApprovalsService,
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
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'trigger_ingestion', entityType: 'ingestion_job' })
  async triggerIngestion(
    @Body() dto: TriggerIngestionDto,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    // Staff must go through the approval workflow
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'trigger_ingestion',
        requestedBy: user.userId,
        entityType: 'ingestion_job',
        payload: {
          supermarketId: dto.supermarketId ?? 'all',
          entityName: `Scrape Prices (${dto.supermarketId ?? 'all'})`,
        },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }

    // Manager+ executes directly
    const run = await this.jobsService.createRun({
      jobName: 'ingestion-manual',
      jobType: JobType.INGESTION,
      triggerType: TriggerType.MANUAL,
      queueName: QueueName.INGESTION,
      status: 'pending',
      userId: user.userId,
    });

    const job = await this.ingestionQueue.add('ingestion-manual', {
      supermarketId: dto.supermarketId,
      triggerType: TriggerType.MANUAL,
      userId: user.userId,
      jobRunId: run.jobRunId,
    });

    await this.jobsService.updateRunBullmqJobId(run.jobRunId, job.id!);

    return {
      message: 'Ingestion job queued',
      jobId: job.id,
      jobRunId: run.jobRunId,
      supermarketId: dto.supermarketId ?? 'all',
    };
  }

  @Post('stop')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'stop_ingestion', entityType: 'ingestion_job' })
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
  @Roles(...STAFF_AND_ABOVE)
  getAdapters() {
    return { adapters: this.ingestionService.getRegisteredAdapters() };
  }

  /**
   * Trigger the product seeding pipeline as an async BullMQ job.
   * Seeds baseline retailer as canonical products, then matches
   * remaining retailers against those products.
   * Now runs automatically after scraping too — see IngestionProcessor.
   */
  @Post('seed')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'trigger_seed', entityType: 'seed_job' })
  async triggerSeed(
    @Body() dto: TriggerSeedDto,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    // Staff must go through the approval workflow
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'trigger_seed',
        requestedBy: user.userId,
        entityType: 'seed_job',
        payload: {
          supermarketId: dto.baselineSupermarketId ?? 'all',
          entityName: `Seed Products (${dto.baselineSupermarketId ?? 'all'})`,
        },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }

    // Manager+ executes directly
    const run = await this.jobsService.createRun({
      jobName: 'seed-manual',
      jobType: JobType.SEED,
      triggerType: TriggerType.MANUAL,
      queueName: QueueName.INGESTION,
      status: 'pending',
      userId: user.userId,
    });

    const job = await this.ingestionQueue.add('seed-products', {
      baselineSupermarketId: dto.baselineSupermarketId,
      triggerType: TriggerType.MANUAL,
      userId: user.userId,
      jobRunId: run.jobRunId,
    });

    await this.jobsService.updateRunBullmqJobId(run.jobRunId, job.id!);

    return {
      message: 'Seed job queued',
      jobId: job.id,
      jobRunId: run.jobRunId,
    };
  }
}
