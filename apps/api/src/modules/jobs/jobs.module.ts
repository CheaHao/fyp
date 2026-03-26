// ─── Jobs Module ───────────────────────────────────────────────────────────────
//
// NestJS module wiring for the job_runs audit log.
// Exports JobsService so other modules (e.g. Worker) can record job outcomes.

import { Module } from '@nestjs/common';
import { DatabaseModule } from '@database/database.module';
import { JobsController } from './controllers';
import { JobStopRequestsService, JobsService } from './services';
import { JobRunsRepository } from './repositories';

@Module({
  imports: [DatabaseModule],
  controllers: [JobsController],
  providers: [JobsService, JobRunsRepository, JobStopRequestsService],
  exports: [JobsService, JobStopRequestsService],
})
export class JobsModule {}
