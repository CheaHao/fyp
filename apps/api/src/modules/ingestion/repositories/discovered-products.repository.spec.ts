import { Test, TestingModule } from '@nestjs/testing';
import { DiscoveredProductsRepository } from './discovered-products.repository';
import { DRIZZLE } from '@database/database.providers';

describe('DiscoveredProductsRepository', () => {
  let repository: DiscoveredProductsRepository;

  // Build a chainable mock that supports parallel Promise.all queries
  const createChain = (terminal?: unknown) => {
    const chain: Record<string, jest.Mock> = {};
    const self = () => chain;
    chain.select = jest.fn().mockImplementation(self);
    chain.from = jest.fn().mockImplementation(self);
    chain.where = jest.fn().mockImplementation(self);
    chain.limit = jest.fn().mockImplementation(self);
    chain.offset = jest.fn().mockImplementation(self);
    chain.orderBy = jest.fn().mockImplementation(() => terminal);
    chain.insert = jest.fn().mockImplementation(self);
    chain.update = jest.fn().mockImplementation(self);
    chain.delete = jest.fn().mockImplementation(self);
    chain.set = jest.fn().mockImplementation(self);
    chain.values = jest.fn().mockImplementation(self);
    chain.returning = jest.fn();
    chain.onConflictDoUpdate = jest.fn().mockImplementation(self);
    return chain;
  };

  const mockDb = createChain() as any;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscoveredProductsRepository,
        { provide: DRIZZLE, useValue: mockDb },
      ],
    }).compile();

    repository = module.get<DiscoveredProductsRepository>(DiscoveredProductsRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  describe('upsert', () => {
    it('should upsert a discovered product', async () => {
      const discoveredProduct = {
        discoveredProductId: 'dp-1',
        supermarketId: 'sm-1',
        retailerSku: 'SKU-123',
        name: 'Test Product',
        brand: 'Brand',
        price: '5.90',
        sourceUrl: 'https://example.com/product',
        categoryHint: 'Dairy',
        imageUrl: 'https://example.com/img.jpg',
        rawData: {},
        status: 'pending',
        discoveredAt: new Date(),
        reviewedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDb.returning.mockResolvedValueOnce([discoveredProduct]);

      const result = await repository.upsert({
        supermarketId: 'sm-1',
        retailerSku: 'SKU-123',
        name: 'Test Product',
        brand: 'Brand',
        price: '5.90',
        sourceUrl: 'https://example.com/product',
        categoryHint: 'Dairy',
        imageUrl: 'https://example.com/img.jpg',
        rawData: {},
      });

      expect(result).toEqual(discoveredProduct);
      expect(mockDb.insert).toHaveBeenCalled();
    });
  });

  describe('findById', () => {
    it('should find a discovered product by ID', async () => {
      const dp = {
        discoveredProductId: 'dp-1',
        supermarketId: 'sm-1',
        retailerSku: 'SKU-123',
        name: 'Test',
        status: 'pending',
      };

      mockDb.limit.mockResolvedValueOnce([dp]);

      const result = await repository.findById('dp-1');
      expect(result).toEqual(dp);
    });

    it('should return undefined if not found', async () => {
      mockDb.limit.mockResolvedValueOnce([]);

      const result = await repository.findById('nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('findByStatus', () => {
    it('should find discovered products by status with pagination', async () => {
      const items = [
        { discoveredProductId: 'dp-1', status: 'pending' },
        { discoveredProductId: 'dp-2', status: 'pending' },
      ];

      // For Promise.all — each select() spawns a separate chain
      let selectCallCount = 0;
      const dataChain = createChain();
      dataChain.orderBy.mockResolvedValue(items);
      const countChain = createChain();
      countChain.where.mockResolvedValue([{ count: 2 }]);

      mockDb.select.mockImplementation(() => {
        selectCallCount++;
        return selectCallCount === 1 ? dataChain : countChain;
      });

      const result = await repository.findByStatus('pending', 1, 20);
      expect(result.data).toEqual(items);
      expect(result.total).toBe(2);
    });

    it('should normalize uppercase and alias statuses before filtering', async () => {
      const items = [{ discoveredProductId: 'dp-3', status: 'approved' }];

      let selectCallCount = 0;
      const dataChain = createChain();
      dataChain.orderBy.mockResolvedValue(items);
      const countChain = createChain();
      countChain.where.mockResolvedValue([{ count: 1 }]);

      mockDb.select.mockImplementation(() => {
        selectCallCount++;
        return selectCallCount === 1 ? dataChain : countChain;
      });

      const result = await repository.findByStatus('CONVERTED', 1, 20);
      expect(result.data).toEqual(items);
      expect(result.total).toBe(1);
    });
  });

  describe('updateStatus', () => {
    it('should update status and set reviewedAt', async () => {
      const updated = {
        discoveredProductId: 'dp-1',
        status: 'approved',
        reviewedAt: new Date(),
      };

      mockDb.returning.mockResolvedValueOnce([updated]);

      const result = await repository.updateStatus('dp-1', 'approved');
      expect(result).toEqual(updated);
      expect(mockDb.update).toHaveBeenCalled();
    });

    it('should normalize uppercase dismiss status before updating', async () => {
      const updated = {
        discoveredProductId: 'dp-1',
        status: 'dismissed',
        reviewedAt: new Date(),
      };

      mockDb.returning.mockResolvedValueOnce([updated]);

      const result = await repository.updateStatus('dp-1', 'DISMISSED');
      expect(result).toEqual(updated);
      expect(mockDb.update).toHaveBeenCalled();
    });

    it('should return undefined if not found', async () => {
      mockDb.returning.mockResolvedValueOnce([]);

      const result = await repository.updateStatus('nonexistent', 'approved');
      expect(result).toBeUndefined();
    });
  });

  describe('delete', () => {
    it('should delete and return true if found', async () => {
      mockDb.returning.mockResolvedValueOnce([{ discoveredProductId: 'dp-1' }]);

      const result = await repository.delete('dp-1');
      expect(result).toBe(true);
    });

    it('should return false if not found', async () => {
      mockDb.returning.mockResolvedValueOnce([]);

      const result = await repository.delete('nonexistent');
      expect(result).toBe(false);
    });
  });
});
