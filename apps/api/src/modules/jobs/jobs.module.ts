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
