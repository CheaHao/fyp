import { Test, TestingModule } from '@nestjs/testing';
import { SearchController } from '../controllers/search.controller';
import { SearchService } from '../services/search.service';
import { Reflector } from '@nestjs/core';
import { SearchSortBy } from '@valuetrack/shared-types';

describe('SearchController', () => {
  let controller: SearchController;
  let searchService: jest.Mocked<SearchService>;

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
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SearchController],
      providers: [
        {
          provide: SearchService,
          useValue: {
            search: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<SearchController>(SearchController);
    searchService = module.get(SearchService) as jest.Mocked<SearchService>;
  });

  describe('searchProducts', () => {
    it('should return search results for a query', async () => {
      searchService.search.mockResolvedValue(mockSearchResult);

      const result = await controller.searchProducts({ q: 'gardenia' });

      expect(searchService.search).toHaveBeenCalledWith({ q: 'gardenia' });
      expect(result).toEqual(mockSearchResult);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should pass all query parameters to service', async () => {
      searchService.search.mockResolvedValue({ data: [], total: 0, page: 2, limit: 10 });

      const dto = {
        q: 'bread',
        categoryId: 'cat-uuid',
        supermarketId: 'sm-uuid',
        minPrice: 1,
        maxPrice: 10,
        sort: SearchSortBy.PRICE_ASC,
        page: 2,
        limit: 10,
      };

      const result = await controller.searchProducts(dto);

      expect(searchService.search).toHaveBeenCalledWith(dto);
      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
    });

    it('should return empty results when no matches', async () => {
      searchService.search.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });

      const result = await controller.searchProducts({ q: 'nonexistent' });

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });
});
