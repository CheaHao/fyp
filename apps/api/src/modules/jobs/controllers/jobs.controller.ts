// ─── Jobs Controller (admin read-only) ────────────────────────────────────────
//
// Exposes the job_runs audit log via GET endpoints so admins can monitor
// past and in-progress scraping / forecast / alert / import jobs.
//
//   GET /jobs       — paginated, filterable list of job runs
//   GET /jobs/:id   — single job run detail (includes error info)
// ─────────────────────────────────────────────────────────────────────────────

import { Controller, Get, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { JobsService } from '../services';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { UserRole } from '@valuetrack/shared-types';

@Controller('jobs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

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

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.jobsService.findById(id);
  }
}
