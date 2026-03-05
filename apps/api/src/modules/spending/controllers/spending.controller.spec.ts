import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';
import { SpendingController } from '../controllers/spending.controller';
import { SpendingService } from '../services/spending.service';
import { SpendingAnalyticsService } from '../services/spending-analytics.service';
import { TransactionSource } from '@valuetrack/shared-types';

describe('SpendingController', () => {
  let controller: SpendingController;
  let spendingService: jest.Mocked<SpendingService>;
  let analyticsService: jest.Mocked<SpendingAnalyticsService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const transactionId = '550e8400-e29b-41d4-a716-446655440010';
  const user = { userId, email: 'test@example.com', role: 'consumer' };
  const adminUser = { userId, email: 'admin@example.com', role: 'admin' };

  const mockTransactionResponse = {
    spendingTransactionId: transactionId,
    userId,
    storeId: '550e8400-e29b-41d4-a716-446655440030',
    occurredAt: new Date('2026-03-15T10:00:00Z'),
    totalAmount: 45.5,
    currency: 'MYR',
    source: TransactionSource.MANUAL,
    items: [
      {
        spendingItemId: '550e8400-e29b-41d4-a716-446655440020',
        spendingTransactionId: transactionId,
        productId: '550e8400-e29b-41d4-a716-446655440040',
        quantity: 2,
        unitPrice: 10.5,
        lineTotal: 21,
      },
    ],
    createdAt: new Date('2026-03-15T10:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SpendingController],
      providers: [
        {
          provide: SpendingService,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByUserId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
            validateOwnership: jest.fn(),
          },
        },
        {
          provide: SpendingAnalyticsService,
          useValue: {
            invalidateCache: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<SpendingController>(SpendingController);
    spendingService = module.get(SpendingService) as jest.Mocked<SpendingService>;
    analyticsService = module.get(
      SpendingAnalyticsService,
    ) as jest.Mocked<SpendingAnalyticsService>;
  });

  describe('create', () => {
    it('should create a transaction for authenticated user', async () => {
      spendingService.create.mockResolvedValue(mockTransactionResponse as any);

      const dto = {
        storeId: '550e8400-e29b-41d4-a716-446655440030',
        occurredAt: '2026-03-15T10:00:00Z',
        totalAmount: 45.5,
        source: TransactionSource.MANUAL,
        items: [{ productId: '550e8400-e29b-41d4-a716-446655440040', quantity: 2, unitPrice: 10.5, lineTotal: 21 }],
      };

      const result = await controller.create(userId, dto);
      expect(result).toEqual(mockTransactionResponse);
      expect(spendingService.create).toHaveBeenCalledWith(userId, dto);
    });
  });

  describe('findAll', () => {
    it('should return paginated transactions for user', async () => {
      const paginated = { data: [mockTransactionResponse], total: 1, page: 1, limit: 20 };
      spendingService.findByUserId.mockResolvedValue(paginated as any);

      const result = await controller.findAll(userId, undefined, undefined, '1', '20');
      expect(result).toEqual(paginated);
      expect(spendingService.findByUserId).toHaveBeenCalledWith(userId, {
        startDate: undefined,
        endDate: undefined,
        page: 1,
        limit: 20,
      });
    });

    it('should pass date filters', async () => {
      const paginated = { data: [], total: 0, page: 1, limit: 20 };
      spendingService.findByUserId.mockResolvedValue(paginated as any);

      await controller.findAll(userId, '2026-01-01', '2026-12-31');
      expect(spendingService.findByUserId).toHaveBeenCalledWith(userId, {
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        page: 1,
        limit: 20,
      });
    });
  });

  describe('findOne', () => {
    it('should return a transaction for the owner', async () => {
      spendingService.findById.mockResolvedValue(mockTransactionResponse as any);

      const result = await controller.findOne(user, transactionId);
      expect(result).toEqual(mockTransactionResponse);
      expect(spendingService.findById).toHaveBeenCalledWith(transactionId, userId, false);
    });

    it('should pass isAdmin=true for admin users', async () => {
      spendingService.findById.mockResolvedValue(mockTransactionResponse as any);

      await controller.findOne(adminUser, transactionId);
      expect(spendingService.findById).toHaveBeenCalledWith(transactionId, adminUser.userId, true);
    });

    it('should propagate ForbiddenException', async () => {
      spendingService.findById.mockRejectedValue(new ForbiddenException());

      await expect(controller.findOne(user, transactionId)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update', () => {
    it('should update a transaction and invalidate cache', async () => {
      const updated = { ...mockTransactionResponse, totalAmount: 60 };
      spendingService.update.mockResolvedValue(updated as any);
      analyticsService.invalidateCache.mockResolvedValue(undefined);

      const result = await controller.update(user, transactionId, { totalAmount: 60 });
      expect(result.totalAmount).toBe(60);
      expect(spendingService.update).toHaveBeenCalledWith(transactionId, userId, false, {
        totalAmount: 60,
      });
      expect(analyticsService.invalidateCache).toHaveBeenCalledWith(userId);
    });
  });

  describe('remove', () => {
    it('should delete a transaction and invalidate cache', async () => {
      spendingService.delete.mockResolvedValue(undefined);
      analyticsService.invalidateCache.mockResolvedValue(undefined);

      await controller.remove(user, transactionId);
      expect(spendingService.delete).toHaveBeenCalledWith(transactionId, userId, false);
      expect(analyticsService.invalidateCache).toHaveBeenCalledWith(userId);
    });
  });
});
