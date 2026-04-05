import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  Res,
  HttpStatus,
  ParseUUIDPipe,
  ParseIntPipe,
  HttpCode,
  NotFoundException,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Response } from 'express';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName, JobType, TriggerType, UserRole } from '@valuetrack/shared-types';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { ApprovalsService } from '@modules/approvals/services';
import { PricePredictionsService } from '../services';
import { CreatePricePredictionDto, TriggerForecastDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { STAFF_AND_ABOVE, hasMinRole } from '@common/constants/permissions';

/**
 * REST controller for price predictions (forecast results).
 *
 * Serves two purposes:
 *   1. CRUD endpoints for reading/managing prediction rows in the
 *      price_predictions table (populated by the Python forecast worker).
 *   2. A trigger endpoint (POST /forecast/trigger) that enqueues a new
 *      forecast job to the BullMQ "forecast" queue.
 *
 * All endpoints require JWT authentication. Write/trigger operations
 * are restricted to the "admin" role.
 *
 * Route prefix: /api/v1/price-predictions (set by global prefix + this controller)
 */
@Controller('price-predictions')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
export class PricePredictionsController {
  constructor(
    private readonly pricePredictionsService: PricePredictionsService,
    private readonly jobStopRequestsService: JobStopRequestsService,
    private readonly jobsService: JobsService,
    private readonly approvalsService: ApprovalsService,
    /** BullMQ queue handle for enqueuing forecast jobs to Redis. */
    @InjectQueue(QueueName.FORECAST) private readonly forecastQueue: Queue,
  ) {}

  /**
   * POST /price-predictions
   * Manually create a single prediction row (admin only).
   * Primarily exists for testing; the Python worker writes predictions in bulk.
   */
  @Post()
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'create_price_prediction', entityType: 'price_prediction' })
  async create(@Body() dto: CreatePricePredictionDto) {
    return this.pricePredictionsService.create(dto);
  }

  /**
   * GET /price-predictions/product/:productId?page=1&limit=20
   * List all predictions for a product (paginated, newest first).
   */
  @Get('product/:productId')
  async findByProduct(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    return this.pricePredictionsService.findByProductId(productId, pageNum, limitNum);
  }

  /**
   * GET /price-predictions/product/:productId/latest
   * Get the most recent prediction for a product (any model, any horizon).
   */
  @Get('product/:productId/latest')
  async findLatestByProduct(@Param('productId', ParseUUIDPipe) productId: string) {
    return this.pricePredictionsService.findLatestByProductId(productId);
  }

  /**
   * GET /price-predictions/product/:productId/horizon/:horizonDays
   * Get predictions for a specific product and horizon (e.g. 7-day forecast).
   * Returns Prophet predictions if available.
   */
  @Get('product/:productId/horizon/:horizonDays')
  async findByProductAndHorizon(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('horizonDays', ParseIntPipe) horizonDays: number,
  ) {
    return this.pricePredictionsService.findByProductIdAndHorizon(productId, horizonDays);
  }

  /**
   * GET /price-predictions/:id
   * Retrieve a single prediction by its UUID.
   */
  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.pricePredictionsService.findById(id);
  }

  /**
   * DELETE /price-predictions/:id
   * Remove a single prediction row (admin only).
   */
  @Delete(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({
    action: 'delete_price_prediction',
    entityType: 'price_prediction',
    entityIdParam: 'id',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.pricePredictionsService.delete(id);
  }

  /**
   * POST /price-predictions/forecast/trigger
   *
   * Manually trigger a forecast run (admin only). Enqueues a job to the
   * BullMQ "forecast" queue, which is consumed by:
   *   - Python forecast worker (apps/forecast/) → actual model training
   *   - NestJS forecast processor → job lifecycle tracking
   *
   * Request body (all optional):
   *   { productIds?: string[] }  — forecast specific products, or omit for ALL
   *
   * Returns:
   *   { message, jobId, products: number | "all" }
   */
  @Post('forecast/trigger')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'trigger_forecast', entityType: 'forecast_job' })
  async triggerForecast(
    @Body() dto: TriggerForecastDto,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    // Staff must go through the approval workflow
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'trigger_forecast',
        requestedBy: user.userId,
        entityType: 'forecast_job',
        payload: { entityName: 'Run Forecast' },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }

    // Manager+ executes directly
    const run = await this.jobsService.createRun({
      jobName: 'forecast-manual',
      jobType: JobType.FORECAST,
      triggerType: TriggerType.MANUAL,
      queueName: QueueName.FORECAST,
      status: 'pending',
      userId: user.userId,
    });

    const job = await this.forecastQueue.add('forecast-manual', {
      productIds: dto.productIds,
      triggerType: TriggerType.MANUAL,
      userId: user.userId,
      jobRunId: run.jobRunId,
    });

    await this.jobsService.updateRunBullmqJobId(run.jobRunId, job.id!);

    return {
      message: 'Forecast job queued',
      jobId: job.id,
      jobRunId: run.jobRunId,
      products: dto.productIds?.length ?? 'all',
    };
  }

  @Post('forecast/stop')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'stop_forecast', entityType: 'forecast_job' })
  async stopForecast() {
    const activeJobs = await this.forecastQueue.getJobs(['active'], 0, 20, true);
    const activeJobIds = activeJobs
      .map((job) => job.id)
      .filter((jobId): jobId is string => typeof jobId === 'string');

    if (activeJobIds.length === 0) {
      throw new NotFoundException('No running forecast job found');
    }

    await Promise.all(
      activeJobIds.map((jobId) =>
        this.jobStopRequestsService.requestStop(QueueName.FORECAST, jobId),
      ),
    );

    return {
      message: 'Stop requested for forecast job',
      jobIds: activeJobIds,
    };
  }
}
