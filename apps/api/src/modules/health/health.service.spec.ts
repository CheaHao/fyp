import { Test, TestingModule } from '@nestjs/testing';
import { HealthService } from './health.service';
import { DRIZZLE, REDIS } from '../../database/database.providers';
import { sql } from 'drizzle-orm';

describe('HealthService', () => {
  let service: HealthService;
  let mockDb: { execute: jest.Mock };
  let mockRedis: { ping: jest.Mock };

  beforeEach(async () => {
    mockDb = { execute: jest.fn() };
    mockRedis = { ping: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        { provide: DRIZZLE, useValue: mockDb },
        { provide: REDIS, useValue: mockRedis },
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
  });
});
