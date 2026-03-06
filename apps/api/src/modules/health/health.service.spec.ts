import { Test, TestingModule } from '@nestjs/testing';
import { HealthService } from './health.service';
import { DRIZZLE, REDIS } from '../../database/database.providers';
import { getQueueToken } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { sql } from 'drizzle-orm';

describe('HealthService', () => {
  let service: HealthService;
  let mockDb: { execute: jest.Mock };
  let mockRedis: { ping: jest.Mock };
  let mockImportQueue: { name: string; getJobCounts: jest.Mock };
  let mockIngestionQueue: { name: string; getJobCounts: jest.Mock };
  let mockAlertQueue: { name: string; getJobCounts: jest.Mock };
  let mockForecastQueue: { name: string; getJobCounts: jest.Mock };

  const mockCounts = { waiting: 0, active: 0, completed: 10, failed: 1, delayed: 0 };

  beforeEach(async () => {
    mockDb = { execute: jest.fn() };
    mockRedis = { ping: jest.fn() };
    mockImportQueue = {
      name: QueueName.IMPORT,
      getJobCounts: jest.fn().mockResolvedValue(mockCounts),
    };
    mockIngestionQueue = {
      name: QueueName.INGESTION,
      getJobCounts: jest.fn().mockResolvedValue(mockCounts),
    };
    mockAlertQueue = {
      name: QueueName.ALERT,
      getJobCounts: jest.fn().mockResolvedValue(mockCounts),
    };
    mockForecastQueue = {
      name: QueueName.FORECAST,
      getJobCounts: jest.fn().mockResolvedValue(mockCounts),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        { provide: DRIZZLE, useValue: mockDb },
        { provide: REDIS, useValue: mockRedis },
        { provide: getQueueToken(QueueName.IMPORT), useValue: mockImportQueue },
        { provide: getQueueToken(QueueName.INGESTION), useValue: mockIngestionQueue },
        { provide: getQueueToken(QueueName.ALERT), useValue: mockAlertQueue },
        { provide: getQueueToken(QueueName.FORECAST), useValue: mockForecastQueue },
      ],
    }).compile();

    service = module.get<HealthService>(HealthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('check', () => {
    it('should return ok when both db and redis are healthy', async () => {
      mockDb.execute.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.ping.mockResolvedValue('PONG');

      const result = await service.check();

      expect(result.status).toBe('ok');
      expect(result.db).toBe(true);
      expect(result.redis).toBe(true);
      expect(typeof result.uptime).toBe('number');
      expect(result.uptime).toBeGreaterThanOrEqual(0);
    });

    it('should return degraded when db is down but redis is up', async () => {
      mockDb.execute.mockRejectedValue(new Error('Connection refused'));
      mockRedis.ping.mockResolvedValue('PONG');

      const result = await service.check();

      expect(result.status).toBe('degraded');
      expect(result.db).toBe(false);
      expect(result.redis).toBe(true);
    });

    it('should return degraded when redis is down but db is up', async () => {
      mockDb.execute.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.ping.mockRejectedValue(new Error('Connection refused'));

      const result = await service.check();

      expect(result.status).toBe('degraded');
      expect(result.db).toBe(true);
      expect(result.redis).toBe(false);
    });

    it('should return down when both services are down', async () => {
      mockDb.execute.mockRejectedValue(new Error('Connection refused'));
      mockRedis.ping.mockRejectedValue(new Error('Connection refused'));

      const result = await service.check();

      expect(result.status).toBe('down');
      expect(result.db).toBe(false);
      expect(result.redis).toBe(false);
    });

    it('should return redis false when ping does not return PONG', async () => {
      mockDb.execute.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.ping.mockResolvedValue('NOT_PONG');

      const result = await service.check();

      expect(result.redis).toBe(false);
    });

    it('should include queue health stats', async () => {
      mockDb.execute.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.ping.mockResolvedValue('PONG');

      const result = await service.check();

      expect(result.queues).toBeDefined();
      expect(result.queues).toHaveLength(4);
      expect(result.queues![0]).toEqual(
        expect.objectContaining({ name: QueueName.IMPORT, waiting: 0, failed: 1 }),
      );
    });

    it('should return empty queues array when queue check fails', async () => {
      mockDb.execute.mockResolvedValue([{ '?column?': 1 }]);
      mockRedis.ping.mockResolvedValue('PONG');
      mockImportQueue.getJobCounts.mockRejectedValue(new Error('Redis down'));

      const result = await service.check();

      expect(result.queues).toBeUndefined();
    });
  });
});
