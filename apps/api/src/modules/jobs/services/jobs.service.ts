import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { JobRunsRepository } from '../repositories';
import { JobRunResponseDto } from '../dto';
import { JobRun } from '../interfaces';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(private readonly jobRunsRepo: JobRunsRepository) {}

  async findAll(options?: {
    status?: string;
    jobType?: string;
    triggerType?: string;
    page?: number;
    limit?: number;
  }) {
    const { data, total } = await this.jobRunsRepo.findAll(options);

    return {
      data: data.map((r) => this.toResponseDto(r)),
      total,
      page: options?.page ?? 1,
      limit: options?.limit ?? 20,
    };
  }

  async findById(id: string): Promise<JobRunResponseDto> {
    const run = await this.jobRunsRepo.findById(id);
    if (!run) {
      throw new NotFoundException(`Job run ${id} not found`);
    }
    return this.toResponseDto(run);
  }

  private toResponseDto(run: JobRun): JobRunResponseDto {
    return {
      jobRunId: run.jobRunId,
      userId: run.userId,
      jobName: run.jobName,
      jobType: run.jobType,
      triggerType: run.triggerType,
      queueName: run.queueName,
      attemptNumber: run.attemptNumber,
      status: run.status,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      durationMs: run.durationMs,
      errorSummary: run.errorSummary,
      createdAt: run.createdAt,
    };
  }
}
