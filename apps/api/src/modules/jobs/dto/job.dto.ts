// ─── Job DTOs ──────────────────────────────────────────────────────────────────
//
// Request/response DTOs for the admin jobs audit endpoint (GET /jobs).
// ─────────────────────────────────────────────────────────────────────────────

import { IsOptional, IsString, IsEnum } from 'class-validator';
import { JobStatus, JobType, TriggerType } from '@valuetrack/shared-types';

// ─── Job Run Response DTO ───────────────────────────────────────────────────

export class JobRunResponseDto {
  jobRunId!: string;
  userId!: string | null;
  bullmqJobId!: string | null;
  jobName!: string;
  jobType!: string;
  triggerType!: string;
  queueName!: string;
  attemptNumber!: number;
  status!: string;
  startedAt!: Date | null;
  finishedAt!: Date | null;
  durationMs!: number | null;
  errorSummary!: string | null;
  errorStack!: string | null;
  createdAt!: Date;
}

// ─── Query DTOs ─────────────────────────────────────────────────────────────

export class JobRunsQueryDto {
  @IsOptional()
  @IsEnum(JobStatus)
  status?: JobStatus;

  @IsOptional()
  @IsEnum(JobType)
  jobType?: JobType;

  @IsOptional()
  @IsEnum(TriggerType)
  triggerType?: TriggerType;

  @IsOptional()
  @IsString()
  page?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}
