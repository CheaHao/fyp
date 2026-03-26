import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { eq, gt, asc, and } from 'drizzle-orm';
import { jobLogs } from '@database/schema';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';

interface BufferedLogEntry {
  jobRunId: string;
  level: string;
  message: string;
  timestamp: Date;
}

@Injectable()
export class JobLoggerService implements OnModuleDestroy {
  private readonly logger = new Logger(JobLoggerService.name);
  private buffer: BufferedLogEntry[] = [];
  private flushInterval: ReturnType<typeof setInterval>;

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {
    this.flushInterval = setInterval(() => this.flush(), 500);
  }

  async log(jobRunId: string, level: string, message: string): Promise<void> {
    this.buffer.push({ jobRunId, level, message, timestamp: new Date() });
    if (this.buffer.length >= 50) {
      await this.flush();
    }
  }

  async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    const entries = [...this.buffer];
    this.buffer = [];

    try {
      await this.db.insert(jobLogs).values(entries);
    } catch (error) {
      this.logger.error(`Failed to flush ${entries.length} job log entries`, error);
    }
  }

  async findByJobRunId(jobRunId: string, since?: Date) {
    const conditions = [eq(jobLogs.jobRunId, jobRunId)];
    if (since) {
      conditions.push(gt(jobLogs.timestamp, since));
    }

    return this.db
      .select()
      .from(jobLogs)
      .where(and(...conditions))
      .orderBy(asc(jobLogs.timestamp));
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.flushInterval);
    await this.flush();
  }
}
