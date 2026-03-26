// ─── Job Runs Repository (Drizzle ORM) ───────────────────────────────────────
//
// Data-access layer for the job_runs table. Provides CRUD + filtered
// pagination used by JobsService.
//// Key method: stopStaleRuns(queueName)
//   Atomically marks all running job_runs on a queue as 'stopped'. Called by
//   the worker's onActive hook so that orphaned records from crashed workers
//   are cleaned up before a new run is tracked.
//// All queries use Drizzle’s type-safe builder (no raw SQL) so column
// renames or type changes are caught at compile time.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, ne, sql, desc, gte } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { jobRuns } from '@database/schema';
import { JobRun, NewJobRun } from '../interfaces';

@Injectable()
export class JobRunsRepository {
  private readonly logger = new Logger(JobRunsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewJobRun): Promise<JobRun> {
    const [run] = await this.db.insert(jobRuns).values(data).returning();
    return run;
  }

  async update(
    id: string,
    data: Partial<Omit<NewJobRun, 'jobRunId'>>,
  ): Promise<JobRun | undefined> {
    const [run] = await this.db
      .update(jobRuns)
      .set(data)
      .where(eq(jobRuns.jobRunId, id))
      .returning();
    return run;
  }

  /**
   * Mark all currently-running jobs for the given queue as 'stopped'.
   * Called when a new job starts so stale orphans from crashed workers
   * don't stay in 'running' status indefinitely.
   */
  async stopStaleRuns(queueName: string): Promise<number> {
    const result = await this.db
      .update(jobRuns)
      .set({
        status: 'stopped',
        finishedAt: new Date(),
        errorSummary: 'Stopped: superseded by a newer job on the same queue',
      })
      .where(and(eq(jobRuns.queueName, queueName), eq(jobRuns.status, 'running')))
      .returning();
    return result.length;
  }

  async findById(id: string): Promise<JobRun | undefined> {
    const [run] = await this.db.select().from(jobRuns).where(eq(jobRuns.jobRunId, id)).limit(1);
    return run;
  }

  async findAll(options?: {
    status?: string;
    jobType?: string;
    triggerType?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: JobRun[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (options?.status) {
      conditions.push(eq(jobRuns.status, options.status as any));
    }
    if (options?.jobType) {
      conditions.push(eq(jobRuns.jobType, options.jobType));
    }
    if (options?.triggerType) {
      conditions.push(eq(jobRuns.triggerType, options.triggerType));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(jobRuns)
        .where(whereClause)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(jobRuns.createdAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(jobRuns)
        .where(whereClause),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async getQueueStats(period: string): Promise<{
    perQueue: { queueName: string; status: string; count: number }[];
    timeSeries: { bucket: string; queueName: string; count: number }[];
    recentFailures: { queueName: string; errorSummary: string | null; createdAt: Date }[];
  }> {
    const cutoff = this.periodToCutoff(period);
    const bucketExpr =
      period === '24h'
        ? sql`to_char(date_trunc('hour', ${jobRuns.createdAt}), 'YYYY-MM-DD"T"HH24:00:00"Z"')`
        : sql`to_char(date_trunc('day', ${jobRuns.createdAt}), 'YYYY-MM-DD"T"00:00:00"Z"')`;

    const [perQueue, timeSeries, recentFailures] = await Promise.all([
      this.db
        .select({
          queueName: jobRuns.queueName,
          status: jobRuns.status,
          count: sql<number>`count(*)::int`,
        })
        .from(jobRuns)
        .where(gte(jobRuns.createdAt, cutoff))
        .groupBy(jobRuns.queueName, jobRuns.status),

      this.db
        .select({
          bucket: bucketExpr.as('bucket'),
          queueName: jobRuns.queueName,
          count: sql<number>`count(*)::int`,
        })
        .from(jobRuns)
        .where(gte(jobRuns.createdAt, cutoff))
        .groupBy(sql`bucket`, jobRuns.queueName)
        .orderBy(sql`bucket`),

      this.db
        .select({
          queueName: jobRuns.queueName,
          errorSummary: jobRuns.errorSummary,
          createdAt: jobRuns.createdAt,
        })
        .from(jobRuns)
        .where(and(gte(jobRuns.createdAt, cutoff), eq(jobRuns.status, 'failed')))
        .orderBy(desc(jobRuns.createdAt))
        .limit(20),
    ]);

    return {
      perQueue: perQueue as any,
      timeSeries: timeSeries as any,
      recentFailures: recentFailures as any,
    };
  }

  private periodToCutoff(period: string): Date {
    const now = new Date();
    switch (period) {
      case '24h':
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
      case '3d':
        return new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
      case '7d':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case '30d':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      default:
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
  }
}
