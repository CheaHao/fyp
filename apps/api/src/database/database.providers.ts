import { Provider, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import Redis from 'ioredis';
import * as schema from './schema';

export const DRIZZLE = Symbol('DRIZZLE');
export const REDIS = Symbol('REDIS');

export type DrizzleDB = NodePgDatabase<typeof schema>;

export const drizzleProvider: Provider = {
  provide: DRIZZLE,
  inject: [ConfigService],
  useFactory: async (configService: ConfigService): Promise<DrizzleDB> => {
    const logger = new Logger('DrizzleProvider');
    const databaseUrl = configService.getOrThrow<string>('DATABASE_URL');

    const pool = new Pool({
      connectionString: databaseUrl,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    // Verify connectivity
    try {
      const client = await pool.connect();
      client.release();
      logger.log('PostgreSQL connection established');
    } catch (error) {
      logger.error('Failed to connect to PostgreSQL', error);
      throw error;
    }

    const db = drizzle(pool, {
      schema,
      logger: configService.get<string>('NODE_ENV') === 'development',
    });

    return db;
  },
};

export const redisProvider: Provider = {
  provide: REDIS,
  inject: [ConfigService],
  useFactory: async (configService: ConfigService): Promise<Redis> => {
    const logger = new Logger('RedisProvider');
    const redisUrl = configService.getOrThrow<string>('REDIS_URL');

    const redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => {
        if (times > 3) {
          logger.error('Redis connection failed after 3 retries');
          return null;
        }
        return Math.min(times * 200, 2000);
      },
    });

    return new Promise((resolve, reject) => {
      redis.on('connect', () => {
        logger.log('Redis connection established');
        resolve(redis);
      });

      redis.on('error', (error) => {
        logger.error('Redis connection error', error);
        reject(error);
      });
    });
  },
};
