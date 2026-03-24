import { Test, TestingModule } from '@nestjs/testing';
import { SearchService } from '../services/search.service';
import { SEARCH_ENGINE, ISearchEngine } from '../interfaces';
import { REDIS } from '@database/database.providers';
import { ConfigService } from '@nestjs/config';
import { SearchSortBy } from '@valuetrack/shared-types';

describe('SearchService', () => {
  let service: SearchService;
  let searchEngine: jest.Mocked<ISearchEngine>;
  let redis: jest.Mocked<Record<string, jest.Mock>>;

  const mockSearchResult = {
    data: [
      {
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
        imageUrl: null,
        isAidEligible: false,
      },
    ],
    total: 1,
    page: 1,
    limit: 20,
  };

  beforeEach(async () => {
    redis = {
      get: jest.fn(),
      set: jest.fn(),
      keys: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        {
          provide: SEARCH_ENGINE,
          useValue: {
            searchProducts: jest.fn(),
            indexProduct: jest.fn(),
            removeProduct: jest.fn(),
          },
        },
        {
          provide: REDIS,
          useValue: redis,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(60),
          },
        },
      ],
    }).compile();

    service = module.get<SearchService>(SearchService);
    searchEngine = module.get(SEARCH_ENGINE) as jest.Mocked<ISearchEngine>;
  });

  describe('search', () => {
    it('should delegate to search engine on cache miss', async () => {
      redis.get.mockResolvedValue(null);
      searchEngine.searchProducts.mockResolvedValue(mockSearchResult);
      redis.set.mockResolvedValue('OK');

      const result = await service.search({ q: 'gardenia' });

      expect(searchEngine.searchProducts).toHaveBeenCalledWith({
        query: 'gardenia',
        categoryId: undefined,
        supermarketId: undefined,
        minPrice: undefined,
        maxPrice: undefined,
        sortBy: SearchSortBy.RELEVANCE,
        page: 1,
        limit: 20,
      });
      expect(result).toEqual(mockSearchResult);
      expect(redis.set).toHaveBeenCalledWith(
        expect.stringMatching(/^search:/),
        JSON.stringify(mockSearchResult),
        'EX',
        60,
      );
    });

    it('should return cached result on cache hit', async () => {
      redis.get.mockResolvedValue(JSON.stringify(mockSearchResult));

      const result = await service.search({ q: 'gardenia' });

      expect(searchEngine.searchProducts).not.toHaveBeenCalled();
      expect(result).toEqual(mockSearchResult);
    });

    it('should pass all filter options to search engine', async () => {
      redis.get.mockResolvedValue(null);
      searchEngine.searchProducts.mockResolvedValue({ data: [], total: 0, page: 1, limit: 10 });
      redis.set.mockResolvedValue('OK');

      await service.search({
        q: 'bread',
        categoryId: 'cat-uuid',
        supermarketId: 'sm-uuid',
        minPrice: 1,
        maxPrice: 10,
        sort: SearchSortBy.PRICE_ASC,
        page: 2,
        limit: 10,
      });

      expect(searchEngine.searchProducts).toHaveBeenCalledWith({
        query: 'bread',
        categoryId: 'cat-uuid',
        supermarketId: 'sm-uuid',
        minPrice: 1,
        maxPrice: 10,
        sortBy: SearchSortBy.PRICE_ASC,
        page: 2,
        limit: 10,
      });
    });

    it('should use default sort, page, and limit when not provided', async () => {
      redis.get.mockResolvedValue(null);
      searchEngine.searchProducts.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });
      redis.set.mockResolvedValue('OK');

      await service.search({ q: 'rice' });

      expect(searchEngine.searchProducts).toHaveBeenCalledWith(
        expect.objectContaining({
          sortBy: SearchSortBy.RELEVANCE,
          page: 1,
          limit: 20,
        }),
      );
    });
  });

  describe('invalidateCache', () => {
    it('should delete all search cache keys', async () => {
      redis.keys.mockResolvedValue(['search:abc', 'search:def']);
      redis.del.mockResolvedValue(2);

      await service.invalidateCache();

      expect(redis.keys).toHaveBeenCalledWith('search:*');
      expect(redis.del).toHaveBeenCalledWith('search:abc', 'search:def');
    });

    it('should skip del when no cache keys exist', async () => {
      redis.keys.mockResolvedValue([]);

      await service.invalidateCache();

      expect(redis.del).not.toHaveBeenCalled();
    });
  });
});
