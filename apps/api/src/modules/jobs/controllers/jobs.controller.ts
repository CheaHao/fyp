// ─── Jobs Controller (admin read-only) ────────────────────────────────────────
//
// Exposes the job_runs audit log via GET endpoints so admins can monitor
// past and in-progress scraping / forecast / alert / import jobs.
//
//   GET /jobs       — paginated, filterable list of job runs
//   GET /jobs/:id   — single job run detail (includes error info)
// ─────────────────────────────────────────────────────────────────────────────

import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { JobsService, JobLoggerService, JobStopRequestsService } from '../services';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { STAFF_AND_ABOVE, MANAGER_AND_ABOVE } from '@common/constants/permissions';

@Controller('jobs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...STAFF_AND_ABOVE)
export class JobsController {
  constructor(
    private readonly jobsService: JobsService,
    private readonly jobLoggerService: JobLoggerService,
    private readonly jobStopRequestsService: JobStopRequestsService,
  ) {}

  @Get()
  async findAll(
    @Query('status') status?: string,
    @Query('jobType') jobType?: string,
    @Query('triggerType') triggerType?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.jobsService.findAll({
      status,
      jobType,
      triggerType,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Post(':id/stop')
  @Roles(...MANAGER_AND_ABOVE)
  async stopJob(@Param('id', ParseUUIDPipe) id: string) {
    return this.jobsService.stopById(id, this.jobStopRequestsService);
  }

  @Get(':id/logs')
  async findLogs(@Param('id', ParseUUIDPipe) id: string, @Query('since') since?: string) {
    const sinceDate = since ? new Date(since) : undefined;
    return this.jobLoggerService.findByJobRunId(id, sinceDate);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.jobsService.findById(id);
  }
}
