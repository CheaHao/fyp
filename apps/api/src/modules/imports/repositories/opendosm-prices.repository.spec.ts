import { Test, TestingModule } from '@nestjs/testing';
import { OpendosmPricesRepository } from './opendosm-prices.repository';
import { DRIZZLE } from '@database/database.providers';

describe('OpendosmPricesRepository', () => {
  let repository: OpendosmPricesRepository;
  let mockDb: {
    insert: jest.Mock;
    delete: jest.Mock;
  };

  beforeEach(async () => {
    // Chain mocks for insert
    const returningMock = jest.fn().mockResolvedValue([{ id: 'uuid-1' }, { id: 'uuid-2' }]);
    const valuesMock = jest.fn().mockReturnValue({ returning: returningMock });
    const insertMock = jest.fn().mockReturnValue({ values: valuesMock });

    // Chain mocks for delete
    const deleteReturningMock = jest.fn().mockResolvedValue([{ id: 'uuid-1' }]);
    const deleteWhereMock = jest.fn().mockReturnValue({ returning: deleteReturningMock });
    const deleteMock = jest.fn().mockReturnValue({ where: deleteWhereMock });

    mockDb = {
      insert: insertMock,
      delete: deleteMock,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [OpendosmPricesRepository, { provide: DRIZZLE, useValue: mockDb }],
    }).compile();

    repository = module.get<OpendosmPricesRepository>(OpendosmPricesRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  // ─── createBatch ──────────────────────────────────────────────────────────

  describe('createBatch', () => {
    it('should insert prices and return count', async () => {
      const prices = [
        { itemCode: '1', date: '2026-01-15', price: '5.50', sourceBatchId: 'batch-1' },
        { itemCode: '2', date: '2026-01-15', price: '3.20', sourceBatchId: 'batch-1' },
      ];

      const result = await repository.createBatch(prices);

      expect(result).toBe(2);
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should return 0 for empty array', async () => {
      const result = await repository.createBatch([]);

      expect(result).toBe(0);
      expect(mockDb.insert).not.toHaveBeenCalled();
    });
  });

  // ─── deleteByBatchId ──────────────────────────────────────────────────────

  describe('deleteByBatchId', () => {
    it('should delete prices by batch id and return count', async () => {
      const result = await repository.deleteByBatchId('batch-1');

      expect(result).toBe(1);
      expect(mockDb.delete).toHaveBeenCalled();
    });

    it('should return 0 when no records match', async () => {
      // Override returning to return empty
      const deleteReturningMock = jest.fn().mockResolvedValue([]);
      const deleteWhereMock = jest.fn().mockReturnValue({ returning: deleteReturningMock });
      mockDb.delete.mockReturnValue({ where: deleteWhereMock });

      const result = await repository.deleteByBatchId('nonexistent-batch');

      expect(result).toBe(0);
    });
  });
});
