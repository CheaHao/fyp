// ─── SCRAPING FLOW — Job Run Lifecycle Service ───────────────────────────────
//
// Domain service for job_runs — the audit log of every BullMQ job execution.
//
// Used by two callers:
//   1. BaseWorkerProcessor (worker container) — calls stopStaleRuns /
//      createRun / completeRun / failRun as lifecycle hooks around each
//      job's execute() method.
//   2. JobsController (API container) — calls findAll / findById for the
//      admin dashboard (GET /jobs endpoints).
//
// Stale-run recovery:
//   stopStaleRuns(queueName) is invoked by the worker's onActive hook before
//   creating a new run. It marks any rows still in 'running' status on that
//   queue as 'stopped', preventing orphaned records when workers crash or
//   restart between the active and completed/failed lifecycle events.
//
// Maps DB rows to JobRunResponseDto for API responses.
// ─────────────────────────────────────────────────────────────────────────────

import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { JobRunsRepository } from '../repositories';
import { JobRunResponseDto } from '../dto';
import { JobRun, NewJobRun } from '../interfaces';
import { JobStopRequestsService } from './job-stop-requests.service';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(private readonly jobRunsRepo: JobRunsRepository) {}

  // ─── Worker Lifecycle Methods ────────────────────────────────────────────

  /**
   * Mark any still-running job_runs on the given queue as 'stopped'
   * before a new job starts processing.
   *
   * Why: BullMQ job ↔ job_runs mapping lives in an in-memory Map
   * (`BaseWorkerProcessor.runIdMap`). If the worker process crashes after
   * onActive (which creates a 'running' row) but before onCompleted/onFailed
   * (which would update it), the row is orphaned forever.
   *
   * By calling this at the start of every onActive, we guarantee that at
   * most one row per queue can remain in 'running' — the current one.
   */
  async stopStaleRuns(queueName: string): Promise<number> {
    const count = await this.jobRunsRepo.stopStaleRuns(queueName);
    if (count > 0) {
      this.logger.warn(`Stopped ${count} stale running job(s) on queue [${queueName}]`);
    }
    return count;
  }

  async createRun(data: NewJobRun): Promise<JobRun> {
    const run = await this.jobRunsRepo.create(data);
    this.logger.log(`Job run created: ${run.jobRunId} [${run.queueName}/${run.jobName}]`);
    return run;
  }

  async updateRunBullmqJobId(jobRunId: string, bullmqJobId: string): Promise<void> {
    await this.jobRunsRepo.update(jobRunId, { bullmqJobId });
  }

  async startRun(id: string, bullmqJobId?: string): Promise<void> {
    await this.jobRunsRepo.update(id, {
      status: 'running',
      startedAt: new Date(),
      ...(bullmqJobId ? { bullmqJobId } : {}),
    });
    this.logger.log(`Job run started: ${id}`);
  }

  async completeRun(id: string, durationMs: number): Promise<void> {
    await this.jobRunsRepo.update(id, {
      status: 'completed',
      finishedAt: new Date(),
      durationMs,
    });
    this.logger.log(`Job run completed: ${id} (${durationMs}ms)`);
  }

  async failRun(id: string, error: Error | string, durationMs: number): Promise<void> {
    const errorSummary = typeof error === 'string' ? error : error.message;
    const errorStack = typeof error === 'string' ? undefined : error.stack;

    await this.jobRunsRepo.update(id, {
      status: 'failed',
      finishedAt: new Date(),
      durationMs,
      errorSummary,
      errorStack,
    });
    this.logger.error(`Job run failed: ${id} — ${errorSummary}`);
  }

  // ─── Query Methods ──────────────────────────────────────────────────────

  async stopById(
    jobRunId: string,
    stopRequestsService: JobStopRequestsService,
  ): Promise<{ message: string }> {
    const run = await this.jobRunsRepo.findById(jobRunId);
    if (!run) {
      throw new NotFoundException(`Job run ${jobRunId} not found`);
    }

    if (run.status !== 'running' && run.status !== 'pending') {
      throw new BadRequestException(
        `Cannot stop job with status '${run.status}'. Only running or pending jobs can be stopped.`,
      );
    }

    if (run.status === 'pending') {
      await this.jobRunsRepo.update(jobRunId, {
        status: 'stopped',
        finishedAt: new Date(),
        errorSummary: 'Stopped by admin before processing started',
      });
      return { message: `Pending job ${jobRunId} stopped` };
    }

    if (!run.bullmqJobId) {
      throw new BadRequestException('Cannot stop job: no BullMQ job ID associated');
    }

    await stopRequestsService.requestStop(run.queueName, run.bullmqJobId);
    return { message: `Stop requested for job ${jobRunId}` };
  }

  async stopRun(id: string, durationMs: number, reason: string): Promise<void> {
    await this.jobRunsRepo.update(id, {
      status: 'stopped',
      finishedAt: new Date(),
      durationMs,
      errorSummary: reason,
    });
    this.logger.warn(`Job run stopped: ${id} - ${reason}`);
  }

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

  async getQueueStats(period: string) {
    return this.jobRunsRepo.getQueueStats(period);
  }

  private toResponseDto(run: JobRun): JobRunResponseDto {
    return {
      jobRunId: run.jobRunId,
      userId: run.userId,
      bullmqJobId: run.bullmqJobId ?? null,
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
      errorStack: run.errorStack,
      createdAt: run.createdAt,
    };
  }
}
