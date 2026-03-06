import { Injectable, Inject, Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DRIZZLE, DrizzleDB } from '../../database/database.providers';
import { REDIS } from '../../database/database.providers';
import Redis from 'ioredis';
import { sql } from 'drizzle-orm';
import { HealthStatus, QueueName, QueueHealthStats } from '@valuetrack/shared-types';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly startTime = Date.now();

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    @Inject(REDIS) private readonly redis: Redis,
    @Optional() @InjectQueue(QueueName.IMPORT) private readonly importQueue?: Queue,
    @Optional() @InjectQueue(QueueName.INGESTION) private readonly ingestionQueue?: Queue,
    @Optional() @InjectQueue(QueueName.ALERT) private readonly alertQueue?: Queue,
    @Optional() @InjectQueue(QueueName.FORECAST) private readonly forecastQueue?: Queue,
  ) {}

  async check(): Promise<HealthStatus> {
    const [dbOk, redisOk, queues] = await Promise.all([
      this.checkDb(),
      this.checkRedis(),
      this.checkQueues(),
    ]);

    const status = dbOk && redisOk ? 'ok' : dbOk || redisOk ? 'degraded' : 'down';
    const uptimeMs = Date.now() - this.startTime;

    return {
      status,
      db: dbOk,
      redis: redisOk,
      uptime: Math.floor(uptimeMs / 1000),
      ...(queues.length > 0 && { queues }),
    };
  }

  private async checkDb(): Promise<boolean> {
    try {
      await this.db.execute(sql`SELECT 1`);
      return true;
    } catch (error) {
      this.logger.error('Database health check failed', error);
      return false;
    }
  }

  private async checkRedis(): Promise<boolean> {
    try {
      const result = await this.redis.ping();
      return result === 'PONG';
    } catch (error) {
      this.logger.error('Redis health check failed', error);
      return false;
    }
  }

  private async checkQueues(): Promise<QueueHealthStats[]> {
    const queues = [
      this.importQueue,
      this.ingestionQueue,
      this.alertQueue,
      this.forecastQueue,
    ].filter((q): q is Queue => q !== undefined);

    if (queues.length === 0) return [];

    try {
      return await Promise.all(
        queues.map(async (queue) => {
          const counts = await queue.getJobCounts(
            'waiting',
            'active',
            'completed',
            'failed',
            'delayed',
          );
          return {
            name: queue.name,
            waiting: counts.waiting ?? 0,
            active: counts.active ?? 0,
            completed: counts.completed ?? 0,
            failed: counts.failed ?? 0,
            delayed: counts.delayed ?? 0,
          };
        }),
      );
    } catch (error) {
      this.logger.error('Queue health check failed', error);
      return [];
    }
  }
}
