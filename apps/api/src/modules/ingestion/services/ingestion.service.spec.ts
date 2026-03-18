import { Test, TestingModule } from '@nestjs/testing';
import { IngestionService } from './ingestion.service';
import { ProductListingsService } from '@modules/retailers/services';
import { ProductsService } from '@modules/products/services';
import { CurrentPricesService, PriceHistoriesService } from '@modules/pricing/services';
import { DiscoveredProductsRepository } from '../repositories';
import { IRetailerAdapter, ScrapeResult } from '../interfaces';

describe('IngestionService', () => {
  let service: IngestionService;
  let productListingsService: jest.Mocked<ProductListingsService>;
  let productsService: jest.Mocked<ProductsService>;
  let currentPricesService: jest.Mocked<CurrentPricesService>;
  let priceHistoriesService: jest.Mocked<PriceHistoriesService>;
  let discoveredProductsRepository: jest.Mocked<DiscoveredProductsRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IngestionService,
        {
          provide: ProductListingsService,
          useValue: {
            findByRetailerSkuAndSupermarket: jest.fn(),
          },
        },
        {
          provide: ProductsService,
          useValue: {
            findBySimilarName: jest.fn(),
          },
        },
        {
          provide: CurrentPricesService,
          useValue: {
            upsert: jest.fn(),
          },
        },
        {
          provide: PriceHistoriesService,
          useValue: {
            existsForListingToday: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: DiscoveredProductsRepository,
          useValue: {
            upsert: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<IngestionService>(IngestionService);
    productListingsService = module.get(ProductListingsService);
    productsService = module.get(ProductsService);
    currentPricesService = module.get(CurrentPricesService);
    priceHistoriesService = module.get(PriceHistoriesService);
    discoveredProductsRepository = module.get(DiscoveredProductsRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('registerAdapter', () => {
    it('should register an adapter', () => {
      const mockAdapter: IRetailerAdapter = {
        name: 'test-adapter',
        supermarketId: 'sm-1',
        scrape: jest.fn(),
      };

      service.registerAdapter(mockAdapter);
      expect(service.getRegisteredAdapters()).toEqual([
        { name: 'test-adapter', supermarketId: 'sm-1' },
      ]);
    });
  });

  describe('runIngestion', () => {
    let mockAdapter: IRetailerAdapter;

    beforeEach(() => {
      mockAdapter = {
        name: 'test-adapter',
        supermarketId: 'sm-1',
        scrape: jest.fn(),
      };
      service.registerAdapter(mockAdapter);
    });

    it('should return empty array if no adapters found', async () => {
      const result = await service.runIngestion('nonexistent-sm');
      expect(result).toEqual([]);
    });

    it('should run ingestion for a specific supermarket', async () => {
      const scrapeResult: ScrapeResult = {
        supermarketId: 'sm-1',
        adapterName: 'test-adapter',
        products: [
          {
            retailerSku: 'SKU-1',
            name: 'Test Product',
            price: 5.9,
            currency: 'MYR',
          },
        ],
        pagesScraped: 1,
        durationMs: 100,
        errors: [],
      };

      (mockAdapter.scrape as jest.Mock).mockResolvedValue(scrapeResult);

      // Product has a matching listing by SKU
      productListingsService.findByRetailerSkuAndSupermarket.mockResolvedValue({
        productListingId: 'pl-1',
        productId: 'p-1',
        supermarketId: 'sm-1',
        retailerSku: 'SKU-1',
        sourceUrl: null,
        packSize: null,
        packUnit: null,
        barcode: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // No dedup — fresh today
      priceHistoriesService.existsForListingToday.mockResolvedValue(false);

      // Upserts succeed
      currentPricesService.upsert.mockResolvedValue({} as never);
      priceHistoriesService.create.mockResolvedValue({} as never);

      const results = await service.runIngestion('sm-1');

      expect(results).toHaveLength(1);
      expect(results[0].totalScraped).toBe(1);
      expect(results[0].pricesUpdated).toBe(1);
      expect(results[0].pricesSkippedDedup).toBe(0);
      expect(results[0].discoveredNew).toBe(0);
    });

    it('should skip dedup products', async () => {
      const scrapeResult: ScrapeResult = {
        supermarketId: 'sm-1',
        adapterName: 'test-adapter',
        products: [{ retailerSku: 'SKU-1', name: 'Test', price: 5.9 }],
        pagesScraped: 1,
        durationMs: 50,
        errors: [],
      };

      (mockAdapter.scrape as jest.Mock).mockResolvedValue(scrapeResult);

      productListingsService.findByRetailerSkuAndSupermarket.mockResolvedValue({
        productListingId: 'pl-1',
        productId: 'p-1',
        supermarketId: 'sm-1',
        retailerSku: 'SKU-1',
        sourceUrl: null,
        packSize: null,
        packUnit: null,
        barcode: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Already recorded today
      priceHistoriesService.existsForListingToday.mockResolvedValue(true);

      const results = await service.runIngestion('sm-1');

      expect(results[0].pricesUpdated).toBe(0);
      expect(results[0].pricesSkippedDedup).toBe(1);
      expect(currentPricesService.upsert).not.toHaveBeenCalled();
    });

    it('should discover unmatched products', async () => {
      const scrapeResult: ScrapeResult = {
        supermarketId: 'sm-1',
        adapterName: 'test-adapter',
        products: [
          {
            retailerSku: 'NEW-SKU',
            name: 'Unknown Product',
            brand: 'NewBrand',
            price: 12.5,
          },
        ],
        pagesScraped: 1,
        durationMs: 50,
        errors: [],
      };

      (mockAdapter.scrape as jest.Mock).mockResolvedValue(scrapeResult);

      // No SKU match
      productListingsService.findByRetailerSkuAndSupermarket.mockResolvedValue(undefined);

      // No fuzzy match either
      productsService.findBySimilarName.mockResolvedValue([]);

      discoveredProductsRepository.upsert.mockResolvedValue({} as never);

      const results = await service.runIngestion('sm-1');

      expect(results[0].discoveredNew).toBe(1);
      expect(discoveredProductsRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          supermarketId: 'sm-1',
          retailerSku: 'NEW-SKU',
          name: 'Unknown Product',
          brand: 'NewBrand',
          price: '12.5',
        }),
      );
    });

    it('should handle adapter scrape failure gracefully', async () => {
      (mockAdapter.scrape as jest.Mock).mockRejectedValue(new Error('Connection refused'));

      const results = await service.runIngestion('sm-1');

      expect(results).toHaveLength(1);
      expect(results[0].totalScraped).toBe(0);
      expect(results[0].errors).toHaveLength(1);
      expect(results[0].errors[0]).toContain('Connection refused');
    });

    it('should handle individual product processing errors', async () => {
      const scrapeResult: ScrapeResult = {
        supermarketId: 'sm-1',
        adapterName: 'test-adapter',
        products: [
          { retailerSku: 'SKU-1', name: 'Good Product', price: 5.0 },
          { retailerSku: 'SKU-2', name: 'Bad Product', price: 10.0 },
        ],
        pagesScraped: 1,
        durationMs: 50,
        errors: [],
      };

      (mockAdapter.scrape as jest.Mock).mockResolvedValue(scrapeResult);

      // First product matches, second throws
      productListingsService.findByRetailerSkuAndSupermarket
        .mockResolvedValueOnce({
          productListingId: 'pl-1',
          productId: 'p-1',
          supermarketId: 'sm-1',
          retailerSku: 'SKU-1',
          sourceUrl: null,
          packSize: null,
          packUnit: null,
          barcode: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .mockRejectedValueOnce(new Error('DB connection lost'));

      priceHistoriesService.existsForListingToday.mockResolvedValue(false);
      currentPricesService.upsert.mockResolvedValue({} as never);
      priceHistoriesService.create.mockResolvedValue({} as never);

      const results = await service.runIngestion('sm-1');

      expect(results[0].pricesUpdated).toBe(1);
      expect(results[0].errors).toHaveLength(1);
      expect(results[0].errors[0]).toContain('SKU-2');
    });
  });
});
