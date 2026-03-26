import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS } from '@database/database.providers';

const STOP_REQUEST_PREFIX = 'jobs:stop-request';
const STOP_REQUEST_TTL_SECONDS = 60 * 60;

@Injectable()
export class JobStopRequestsService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async requestStop(queueName: string, jobId: string): Promise<void> {
    await this.redis.set(
      this.buildKey(queueName, jobId),
      new Date().toISOString(),
      'EX',
      STOP_REQUEST_TTL_SECONDS,
    );
  }

  async clearStopRequest(queueName: string, jobId: string): Promise<void> {
    await this.redis.del(this.buildKey(queueName, jobId));
  }

  async isStopRequested(queueName: string, jobId: string): Promise<boolean> {
    const exists = await this.redis.exists(this.buildKey(queueName, jobId));
    return exists === 1;
  }

  private buildKey(queueName: string, jobId: string): string {
    return `${STOP_REQUEST_PREFIX}:${queueName}:${jobId}`;
  }
}
