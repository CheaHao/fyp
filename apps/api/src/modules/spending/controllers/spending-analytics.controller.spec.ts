import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { SpendingAnalyticsController } from '../controllers/spending-analytics.controller';
import { SpendingAnalyticsService } from '../services/spending-analytics.service';

describe('SpendingAnalyticsController', () => {
  let controller: SpendingAnalyticsController;
  let analyticsService: jest.Mocked<SpendingAnalyticsService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const otherUserId = '550e8400-e29b-41d4-a716-446655440002';
  const user = { userId, email: 'test@example.com', role: 'consumer' };
  const adminUser = { userId, email: 'admin@example.com', role: 'admin' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SpendingAnalyticsController],
      providers: [
        {
          provide: SpendingAnalyticsService,
          useValue: {
            getMonthlySummary: jest.fn(),
            getCategoryBreakdown: jest.fn(),
            getStoreBreakdown: jest.fn(),
            getTrends: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<SpendingAnalyticsController>(SpendingAnalyticsController);
    analyticsService = module.get(
      SpendingAnalyticsService,
    ) as jest.Mocked<SpendingAnalyticsService>;
  });

  // ─── getMonthlySummary ──────────────────────────────────────────────────────

  describe('getMonthlySummary', () => {
    const mockSummary = [
      { month: '2026-03', totalAmount: 450.5, transactionCount: 5 },
    ];

    it('should return monthly summary for current user', async () => {
      analyticsService.getMonthlySummary.mockResolvedValue(mockSummary);

      const result = await controller.getMonthlySummary(user, {});
      expect(result).toEqual(mockSummary);
      expect(analyticsService.getMonthlySummary).toHaveBeenCalledWith(
        userId,
        undefined,
        undefined,
      );
    });

    it('should pass date filters', async () => {
      analyticsService.getMonthlySummary.mockResolvedValue([]);

      await controller.getMonthlySummary(user, {
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(analyticsService.getMonthlySummary).toHaveBeenCalledWith(
        userId,
        '2026-01-01',
        '2026-12-31',
      );
    });

    it('should allow admin to query another user', async () => {
      analyticsService.getMonthlySummary.mockResolvedValue(mockSummary);

      await controller.getMonthlySummary(adminUser, { userId: otherUserId });
      expect(analyticsService.getMonthlySummary).toHaveBeenCalledWith(
        otherUserId,
        undefined,
        undefined,
      );
    });

    it('should ignore userId override for non-admin user', async () => {
      analyticsService.getMonthlySummary.mockResolvedValue(mockSummary);

      await controller.getMonthlySummary(user, { userId: otherUserId });
      expect(analyticsService.getMonthlySummary).toHaveBeenCalledWith(
        userId,
        undefined,
        undefined,
      );
    });
  });

  // ─── getCategoryBreakdown ─────────────────────────────────────────────────

  describe('getCategoryBreakdown', () => {
    const mockBreakdown = [
      {
        categoryId: 'cat-1',
        categoryName: 'Dairy',
        totalAmount: 120.5,
        itemCount: 8,
        percentage: 40.5,
      },
    ];

    it('should return category breakdown for current user', async () => {
      analyticsService.getCategoryBreakdown.mockResolvedValue(mockBreakdown);

      const result = await controller.getCategoryBreakdown(user, {});
      expect(result).toEqual(mockBreakdown);
      expect(analyticsService.getCategoryBreakdown).toHaveBeenCalledWith(
        userId,
        undefined,
        undefined,
      );
    });
  });

  // ─── getStoreBreakdown ────────────────────────────────────────────────────

  describe('getStoreBreakdown', () => {
    const mockBreakdown = [
      {
        storeId: 'store-1',
        storeName: 'Tesco Ampang',
        supermarketName: 'Tesco',
        totalAmount: 200.0,
        transactionCount: 4,
        percentage: 55.5,
      },
    ];

    it('should return store breakdown for current user', async () => {
      analyticsService.getStoreBreakdown.mockResolvedValue(mockBreakdown);

      const result = await controller.getStoreBreakdown(user, {});
      expect(result).toEqual(mockBreakdown);
      expect(analyticsService.getStoreBreakdown).toHaveBeenCalledWith(
        userId,
        undefined,
        undefined,
      );
    });
  });

  // ─── getTrends ────────────────────────────────────────────────────────────

  describe('getTrends', () => {
    const mockTrends = [
      {
        period: '2026-03',
        totalAmount: 450.5,
        transactionCount: 5,
        averagePerTransaction: 90.1,
      },
    ];

    it('should return monthly trends by default', async () => {
      analyticsService.getTrends.mockResolvedValue(mockTrends);

      const result = await controller.getTrends(user, {});
      expect(result).toEqual(mockTrends);
      expect(analyticsService.getTrends).toHaveBeenCalledWith(
        userId,
        'monthly',
        undefined,
        undefined,
      );
    });

    it('should support weekly period', async () => {
      analyticsService.getTrends.mockResolvedValue(mockTrends);

      await controller.getTrends(user, { period: 'weekly' });
      expect(analyticsService.getTrends).toHaveBeenCalledWith(
        userId,
        'weekly',
        undefined,
        undefined,
      );
    });

    it('should allow admin to query another user', async () => {
      analyticsService.getTrends.mockResolvedValue(mockTrends);

      await controller.getTrends(adminUser, { userId: otherUserId, period: 'monthly' });
      expect(analyticsService.getTrends).toHaveBeenCalledWith(
        otherUserId,
        'monthly',
        undefined,
        undefined,
      );
    });
  });
});
