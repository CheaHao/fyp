import { Injectable, Inject, Logger } from '@nestjs/common';
import { DRIZZLE, DrizzleDB } from '../../database/database.providers';
import { REDIS } from '../../database/database.providers';
import Redis from 'ioredis';
import { sql } from 'drizzle-orm';
import { HealthStatus } from '@valuetrack/shared-types';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly startTime = Date.now();

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async check(): Promise<HealthStatus> {
    const [dbOk, redisOk] = await Promise.all([this.checkDb(), this.checkRedis()]);

    const status = dbOk && redisOk ? 'ok' : dbOk || redisOk ? 'degraded' : 'down';
    const uptimeMs = Date.now() - this.startTime;

    return {
      status,
      db: dbOk,
      redis: redisOk,
      uptime: Math.floor(uptimeMs / 1000),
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
}
