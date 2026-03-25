import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { SpendingService } from '../services/spending.service';
import { SpendingTransactionsRepository } from '../repositories/spending-transactions.repository';
import { SpendingItemsRepository } from '../repositories/spending-items.repository';
import { TransactionSource } from '@valuetrack/shared-types';
import { DRIZZLE } from '@database/database.providers';

describe('SpendingService', () => {
  let service: SpendingService;
  let transactionsRepo: jest.Mocked<SpendingTransactionsRepository>;
  let itemsRepo: jest.Mocked<SpendingItemsRepository>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const otherUserId = '550e8400-e29b-41d4-a716-446655440002';
  const transactionId = '550e8400-e29b-41d4-a716-446655440010';
  const storeId = '550e8400-e29b-41d4-a716-446655440030';
  const itemId = '550e8400-e29b-41d4-a716-446655440020';
  const productId = '550e8400-e29b-41d4-a716-446655440040';
  const tx = {} as any;

  const mockTransaction = {
    spendingTransactionId: transactionId,
    userId,
    storeId,
    occurredAt: new Date('2026-03-15T10:00:00Z'),
    totalAmount: '45.50',
    currency: 'MYR',
    source: TransactionSource.MANUAL,
    createdAt: new Date('2026-03-15T10:00:00Z'),
  };

  const mockItem = {
    spendingItemId: itemId,
    spendingTransactionId: transactionId,
    productId,
    quantity: '2.000',
    unitPrice: '10.50',
    lineTotal: '21.00',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SpendingService,
        {
          provide: SpendingTransactionsRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByUserId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: SpendingItemsRepository,
          useValue: {
            createBatch: jest.fn(),
            findByTransactionId: jest.fn(),
            deleteByTransactionId: jest.fn(),
          },
        },
        {
          provide: DRIZZLE,
          useValue: {
            transaction: jest.fn(async (callback: any) => callback(tx)),
          },
        },
      ],
    }).compile();

    service = module.get<SpendingService>(SpendingService);
    transactionsRepo = module.get(
      SpendingTransactionsRepository,
    ) as jest.Mocked<SpendingTransactionsRepository>;
    itemsRepo = module.get(SpendingItemsRepository) as jest.Mocked<SpendingItemsRepository>;
  });

  // ─── create ─────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('should create a transaction with items', async () => {
      transactionsRepo.create.mockResolvedValue(mockTransaction as any);
      itemsRepo.createBatch.mockResolvedValue([mockItem] as any);
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      const result = await service.create(userId, {
        storeId,
        occurredAt: '2026-03-15T10:00:00Z',
        totalAmount: 45.5,
        source: TransactionSource.MANUAL,
        items: [{ productId, quantity: 2, unitPrice: 10.5, lineTotal: 21 }],
      });

      expect(result.spendingTransactionId).toBe(transactionId);
      expect(result.totalAmount).toBe(45.5);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(2);
      expect(transactionsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId, storeId, source: TransactionSource.MANUAL }),
      );
      expect(itemsRepo.createBatch).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            spendingTransactionId: transactionId,
            productId,
          }),
        ]),
      );
    });

    it('should default currency to MYR', async () => {
      transactionsRepo.create.mockResolvedValue(mockTransaction as any);
      itemsRepo.createBatch.mockResolvedValue([mockItem] as any);
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      await service.create(userId, {
        occurredAt: '2026-03-15T10:00:00Z',
        totalAmount: 10,
        source: TransactionSource.MANUAL,
        items: [{ quantity: 1, unitPrice: 10, lineTotal: 10 }],
      });

      expect(transactionsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ currency: 'MYR', storeId: null }),
      );
    });
  });

  // ─── findById ───────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('should return transaction with items for the owner', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      const result = await service.findById(transactionId, userId, false);
      expect(result.spendingTransactionId).toBe(transactionId);
      expect(result.items).toHaveLength(1);
    });

    it('should allow admin to view any transaction', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      const result = await service.findById(transactionId, otherUserId, true);
      expect(result.spendingTransactionId).toBe(transactionId);
    });

    it('should throw NotFoundException if not found', async () => {
      transactionsRepo.findById.mockResolvedValue(undefined);

      await expect(service.findById('nonexistent', userId, false)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException for non-owner non-admin', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);

      await expect(service.findById(transactionId, otherUserId, false)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ─── findByUserId ─────────────────────────────────────────────────────────

  describe('findByUserId', () => {
    it('should return paginated transactions with items', async () => {
      transactionsRepo.findByUserId.mockResolvedValue({ data: [mockTransaction as any], total: 1 });
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      const result = await service.findByUserId(userId, { page: 1, limit: 20 });
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.data[0].items).toHaveLength(1);
    });

    it('should pass date filters to repository', async () => {
      transactionsRepo.findByUserId.mockResolvedValue({ data: [], total: 0 });

      await service.findByUserId(userId, {
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });

      expect(transactionsRepo.findByUserId).toHaveBeenCalledWith(userId, {
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
    });
  });

  // ─── update ─────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('should update transaction fields for owner', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);
      const updatedTransaction = { ...mockTransaction, totalAmount: '60.00' };
      transactionsRepo.update.mockResolvedValue(updatedTransaction as any);
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      const result = await service.update(transactionId, userId, false, { totalAmount: 60 });
      expect(result.totalAmount).toBe(60);
      expect(transactionsRepo.update).toHaveBeenCalledWith(
        transactionId,
        expect.objectContaining({ totalAmount: '60' }),
        tx,
      );
    });

    it('should replace items when provided', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);
      transactionsRepo.update.mockResolvedValue(mockTransaction as any);
      itemsRepo.deleteByTransactionId.mockResolvedValue(1);
      itemsRepo.createBatch.mockResolvedValue([mockItem] as any);
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      await service.update(transactionId, userId, false, {
        items: [
          {
            productId,
            quantity: 3,
            unitPrice: 5,
            lineTotal: 15,
          },
        ],
      });

      expect(itemsRepo.deleteByTransactionId).toHaveBeenCalledWith(transactionId, tx);
      expect(itemsRepo.createBatch).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            spendingTransactionId: transactionId,
            productId,
            quantity: '3',
            unitPrice: '5',
            lineTotal: '15',
          }),
        ],
        tx,
      );
      expect(transactionsRepo.update).toHaveBeenCalledWith(
        transactionId,
        expect.objectContaining({ totalAmount: '15' }),
        tx,
      );
    });

    it('should throw ForbiddenException for non-owner non-admin', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);

      await expect(
        service.update(transactionId, otherUserId, false, { totalAmount: 60 }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow admin to update any transaction', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);
      transactionsRepo.update.mockResolvedValue(mockTransaction as any);
      itemsRepo.findByTransactionId.mockResolvedValue([mockItem] as any);

      await expect(
        service.update(transactionId, otherUserId, true, { totalAmount: 60 }),
      ).resolves.toBeDefined();
    });
  });

  // ─── delete ─────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('should delete a transaction for owner', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);
      transactionsRepo.delete.mockResolvedValue(true);

      await expect(service.delete(transactionId, userId, false)).resolves.toBeUndefined();
      expect(transactionsRepo.delete).toHaveBeenCalledWith(transactionId);
    });

    it('should throw NotFoundException if not found', async () => {
      transactionsRepo.findById.mockResolvedValue(undefined);

      await expect(service.delete('nonexistent', userId, false)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException for non-owner non-admin', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);

      await expect(service.delete(transactionId, otherUserId, false)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should allow admin to delete any transaction', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);
      transactionsRepo.delete.mockResolvedValue(true);

      await expect(service.delete(transactionId, otherUserId, true)).resolves.toBeUndefined();
    });
  });

  // ─── validateOwnership ────────────────────────────────────────────────────

  describe('validateOwnership', () => {
    it('should return transaction for owner', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);

      const result = await service.validateOwnership(transactionId, userId, false);
      expect(result.spendingTransactionId).toBe(transactionId);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);

      await expect(
        service.validateOwnership(transactionId, otherUserId, false),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow admin to bypass ownership check', async () => {
      transactionsRepo.findById.mockResolvedValue(mockTransaction as any);

      const result = await service.validateOwnership(transactionId, otherUserId, true);
      expect(result.spendingTransactionId).toBe(transactionId);
    });

    it('should throw NotFoundException if not found', async () => {
      transactionsRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.validateOwnership('nonexistent', userId, false),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
