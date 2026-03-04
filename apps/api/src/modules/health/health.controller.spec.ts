import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { HealthStatus } from '@valuetrack/shared-types';

describe('HealthController', () => {
  let controller: HealthController;
  let service: jest.Mocked<HealthService>;

  beforeEach(async () => {
    const mockHealthService = {
      check: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthService,
          useValue: mockHealthService,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    service = module.get(HealthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getHealth', () => {
    it('should return health status when all services are up', async () => {
      const expected: HealthStatus = {
        status: 'ok',
        db: true,
        redis: true,
        uptime: 120,
      };
      service.check.mockResolvedValue(expected);

      const result = await controller.getHealth();

      expect(result).toEqual(expected);
      expect(service.check).toHaveBeenCalledTimes(1);
    });

    it('should return degraded status when one service is down', async () => {
      const expected: HealthStatus = {
        status: 'degraded',
        db: true,
        redis: false,
        uptime: 60,
      };
      service.check.mockResolvedValue(expected);

      const result = await controller.getHealth();

      expect(result.status).toBe('degraded');
      expect(result.db).toBe(true);
      expect(result.redis).toBe(false);
    });

    it('should return down status when all services are down', async () => {
      const expected: HealthStatus = {
        status: 'down',
        db: false,
        redis: false,
        uptime: 0,
      };
      service.check.mockResolvedValue(expected);

      const result = await controller.getHealth();

      expect(result.status).toBe('down');
    });
  });
});
