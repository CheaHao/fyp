import { Test, TestingModule } from '@nestjs/testing';
import { PostgresFtsEngine } from '../repositories/postgres-fts.engine';
import { DRIZZLE } from '@database/database.providers';
import { SearchSortBy } from '@valuetrack/shared-types';

describe('PostgresFtsEngine', () => {
  let engine: PostgresFtsEngine;
  let mockDb: { execute: jest.Mock };

  beforeEach(async () => {
    mockDb = {
      execute: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostgresFtsEngine,
        {
          provide: DRIZZLE,
          useValue: mockDb,
        },
      ],
    }).compile();

    engine = module.get<PostgresFtsEngine>(PostgresFtsEngine);
  });

  describe('searchProducts', () => {
    const baseOptions = {
      query: 'gardenia',
      sortBy: SearchSortBy.RELEVANCE,
      page: 1,
      limit: 20,
    };

    it('should return search results with correct shape', async () => {
      mockDb.execute
        .mockResolvedValueOnce({
          rows: [
            {
              productId: '550e8400-e29b-41d4-a716-446655440001',
              name: 'Gardenia White Bread',
              brand: 'Gardenia',
              unitLabel: 'g',
              unitSize: '400',
              categoryId: '550e8400-e29b-41d4-a716-446655440010',
              categoryName: 'Bread',
              cheapestPrice: '3.50',
              cheapestRetailer: '99 Speedmart',
              retailerCount: 3,
              isActive: true,
            },
          ],
        })
        .mockResolvedValueOnce({
          rows: [{ total: 1 }],
        });

      const result = await engine.searchProducts(baseOptions);

      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toEqual({
        productId: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Gardenia White Bread',
        brand: 'Gardenia',
        unitLabel: 'g',
        unitSize: '400',
        categoryId: '550e8400-e29b-41d4-a716-446655440010',
        categoryName: 'Bread',
        cheapestPrice: 3.5,
        cheapestRetailer: '99 Speedmart',
        retailerCount: 3,
        isActive: true,
      });
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should return empty results when no matches', async () => {
      mockDb.execute
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ total: 0 }] });

      const result = await engine.searchProducts(baseOptions);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should handle null price and retailer fields', async () => {
      mockDb.execute
        .mockResolvedValueOnce({
          rows: [
            {
              productId: '550e8400-e29b-41d4-a716-446655440001',
              name: 'Test Product',
              brand: null,
              unitLabel: null,
              unitSize: null,
              categoryId: null,
              categoryName: null,
              cheapestPrice: null,
              cheapestRetailer: null,
              retailerCount: 0,
              isActive: true,
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ total: 1 }] });

      const result = await engine.searchProducts(baseOptions);

      expect(result.data[0].cheapestPrice).toBeNull();
      expect(result.data[0].cheapestRetailer).toBeNull();
      expect(result.data[0].retailerCount).toBe(0);
    });

    it('should apply pagination correctly', async () => {
      mockDb.execute
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ total: 50 }] });

      const result = await engine.searchProducts({ ...baseOptions, page: 3, limit: 10 });

      expect(result.page).toBe(3);
      expect(result.limit).toBe(10);
      expect(result.total).toBe(50);
      // Verify execute was called (SQL contains OFFSET 20)
      expect(mockDb.execute).toHaveBeenCalledTimes(2);
    });
  });

  describe('indexProduct', () => {
    it('should be a no-op', async () => {
      await expect(engine.indexProduct('some-id')).resolves.toBeUndefined();
    });
  });

  describe('removeProduct', () => {
    it('should be a no-op', async () => {
      await expect(engine.removeProduct('some-id')).resolves.toBeUndefined();
    });
  });
});
