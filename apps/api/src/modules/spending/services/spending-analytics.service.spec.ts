import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SpendingAnalyticsService } from '../services/spending-analytics.service';
import { DRIZZLE } from '@database/database.providers';
import { REDIS } from '@database/database.providers';

describe('SpendingAnalyticsService', () => {
  let service: SpendingAnalyticsService;
  let mockDb: { execute: jest.Mock };
  let mockRedis: { get: jest.Mock; set: jest.Mock; keys: jest.Mock; del: jest.Mock };

  const userId = '550e8400-e29b-41d4-a716-446655440001';

  beforeEach(async () => {
    mockDb = {
      execute: jest.fn(),
    };

    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
      keys: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SpendingAnalyticsService,
        { provide: DRIZZLE, useValue: mockDb },
        { provide: REDIS, useValue: mockRedis },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(300),
          },
        },
      ],
    }).compile();

    service = module.get<SpendingAnalyticsService>(SpendingAnalyticsService);
  });

  // ─── getMonthlySummary ──────────────────────────────────────────────────────

  describe('getMonthlySummary', () => {
    const mockResult = [
      { month: '2026-03', totalAmount: 450.5, transactionCount: 5 },
      { month: '2026-02', totalAmount: 320.0, transactionCount: 3 },
    ];

    it('should return monthly summary from database', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockDb.execute.mockResolvedValue({ rows: mockResult });

      const result = await service.getMonthlySummary(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).toHaveBeenCalled();
      expect(mockRedis.set).toHaveBeenCalled();
    });

    it('should return cached result if available', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockResult));

      const result = await service.getMonthlySummary(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).not.toHaveBeenCalled();
    });

    it('should pass date filters', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockDb.execute.mockResolvedValue({ rows: [] });

      await service.getMonthlySummary(userId, '2026-01-01', '2026-12-31');
      expect(mockDb.execute).toHaveBeenCalled();
      expect(mockRedis.set).toHaveBeenCalled();
    });
  });

  // ─── getCategoryBreakdown ─────────────────────────────────────────────────

  describe('getCategoryBreakdown', () => {
    const mockResult = [
      {
        categoryId: 'cat-1',
        categoryName: 'Dairy',
        totalAmount: 120.5,
        itemCount: 8,
        percentage: 40.5,
      },
    ];

    it('should return category breakdown from database', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockDb.execute.mockResolvedValue({ rows: mockResult });

      const result = await service.getCategoryBreakdown(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).toHaveBeenCalled();
    });

    it('should return cached result if available', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockResult));

      const result = await service.getCategoryBreakdown(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).not.toHaveBeenCalled();
    });
  });

  // ─── getStoreBreakdown ────────────────────────────────────────────────────

  describe('getStoreBreakdown', () => {
    const mockResult = [
      {
        storeId: 'store-1',
        storeName: 'Tesco Ampang',
        supermarketName: 'Tesco',
        totalAmount: 200.0,
        transactionCount: 4,
        percentage: 55.5,
      },
    ];

    it('should return store breakdown from database', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockDb.execute.mockResolvedValue({ rows: mockResult });

      const result = await service.getStoreBreakdown(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).toHaveBeenCalled();
    });

    it('should return cached result if available', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockResult));

      const result = await service.getStoreBreakdown(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).not.toHaveBeenCalled();
    });
  });

  // ─── getTrends ────────────────────────────────────────────────────────────

  describe('getTrends', () => {
    const mockResult = [
      {
        period: '2026-03',
        totalAmount: 450.5,
        transactionCount: 5,
        averagePerTransaction: 90.1,
      },
    ];

    it('should return monthly trends by default', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockDb.execute.mockResolvedValue({ rows: mockResult });

      const result = await service.getTrends(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).toHaveBeenCalled();
    });

    it('should support weekly period', async () => {
      mockRedis.get.mockResolvedValue(null);
      mockDb.execute.mockResolvedValue({ rows: mockResult });

      await service.getTrends(userId, 'weekly');
      expect(mockDb.execute).toHaveBeenCalled();
    });

    it('should return cached result if available', async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify(mockResult));

      const result = await service.getTrends(userId);
      expect(result).toEqual(mockResult);
      expect(mockDb.execute).not.toHaveBeenCalled();
    });
  });

  // ─── invalidateCache ─────────────────────────────────────────────────────

  describe('invalidateCache', () => {
    it('should delete all analytics cache keys for user', async () => {
      mockRedis.keys.mockResolvedValue([
        `spending-analytics:${userId}:monthly:abc`,
        `spending-analytics:${userId}:store:def`,
      ]);

      await service.invalidateCache(userId);
      expect(mockRedis.keys).toHaveBeenCalledWith(`spending-analytics:${userId}:*`);
      expect(mockRedis.del).toHaveBeenCalledWith(
        `spending-analytics:${userId}:monthly:abc`,
        `spending-analytics:${userId}:store:def`,
      );
    });

    it('should do nothing if no cache keys exist', async () => {
      mockRedis.keys.mockResolvedValue([]);

      await service.invalidateCache(userId);
      expect(mockRedis.del).not.toHaveBeenCalled();
    });
  });
});
