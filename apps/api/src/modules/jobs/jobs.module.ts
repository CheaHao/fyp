// ─── Jobs Module ───────────────────────────────────────────────────────────────
//
// NestJS module wiring for the job_runs audit log.
// Exports JobsService so other modules (e.g. Worker) can record job outcomes.

import { Module } from '@nestjs/common';
import { JobsController } from './controllers';
import { JobsService } from './services';
import { JobRunsRepository } from './repositories';

@Module({
  controllers: [JobsController],
  providers: [JobsService, JobRunsRepository],
  exports: [JobsService],
})
export class JobsModule {}
