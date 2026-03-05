import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PriceHistoriesService } from '../services/price-histories.service';
import { PriceHistoriesRepository } from '../repositories/price-histories.repository';
import { ProductListingsService } from '../../retailers/services/product-listings.service';
import { PriceSource } from '@valuetrack/shared-types';

describe('PriceHistoriesService', () => {
  let service: PriceHistoriesService;
  let repo: jest.Mocked<PriceHistoriesRepository>;
  let listingsService: jest.Mocked<ProductListingsService>;

  const mockListing = {
    productListingId: '550e8400-e29b-41d4-a716-446655440020',
    productId: '550e8400-e29b-41d4-a716-446655440010',
    supermarketId: '550e8400-e29b-41d4-a716-446655440030',
    listingUrl: 'https://example.com/item/123',
    sku: 'SKU-001',
    listingName: 'Test Product 1kg',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  const mockHistory = {
    priceHistoryId: '550e8400-e29b-41d4-a716-446655440200',
    productListingId: mockListing.productListingId,
    price: '12.50',
    unitPrice: null,
    unitPriceUnit: null,
    currency: 'MYR',
    observedAt: new Date('2026-03-01T10:00:00Z'),
    source: PriceSource.SCRAPE,
    sourceBatchId: 'batch-001',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PriceHistoriesService,
        {
          provide: PriceHistoriesRepository,
          useValue: {
            create: jest.fn(),
            createBatch: jest.fn(),
            findById: jest.fn(),
            findByListingId: jest.fn(),
            findByListingIdAndDateRange: jest.fn(),
            findAll: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: ProductListingsService,
          useValue: {
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<PriceHistoriesService>(PriceHistoriesService);
    repo = module.get(PriceHistoriesRepository) as jest.Mocked<PriceHistoriesRepository>;
    listingsService = module.get(ProductListingsService) as jest.Mocked<ProductListingsService>;
  });

  describe('create', () => {
    it('should create a price history record', async () => {
      listingsService.findById.mockResolvedValue(mockListing as any);
      repo.create.mockResolvedValue(mockHistory as any);

      const result = await service.create({
        productListingId: mockListing.productListingId,
        price: 12.5,
        observedAt: '2026-03-01T10:00:00Z',
        source: PriceSource.SCRAPE,
        sourceBatchId: 'batch-001',
      });

      expect(result.priceHistoryId).toBe(mockHistory.priceHistoryId);
      expect(result.source).toBe(PriceSource.SCRAPE);
      expect(listingsService.findById).toHaveBeenCalledWith(mockListing.productListingId);
    });

    it('should throw NotFoundException if listing does not exist', async () => {
      listingsService.findById.mockRejectedValue(new NotFoundException('not found'));

      await expect(
        service.create({
          productListingId: 'nonexistent',
          price: 10,
          observedAt: '2026-03-01T10:00:00Z',
          source: PriceSource.MANUAL,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createBatch', () => {
    it('should create multiple price history records', async () => {
      listingsService.findById.mockResolvedValue(mockListing as any);
      repo.createBatch.mockResolvedValue([mockHistory as any, mockHistory as any]);

      const result = await service.createBatch({
        items: [
          {
            productListingId: mockListing.productListingId,
            price: 12.5,
            observedAt: '2026-03-01T10:00:00Z',
            source: PriceSource.SCRAPE,
          },
          {
            productListingId: mockListing.productListingId,
            price: 13.0,
            observedAt: '2026-03-02T10:00:00Z',
            source: PriceSource.SCRAPE,
          },
        ],
      });

      expect(result).toHaveLength(2);
    });

    it('should validate all unique listing IDs exist', async () => {
      listingsService.findById.mockRejectedValue(new NotFoundException('not found'));

      await expect(
        service.createBatch({
          items: [
            {
              productListingId: 'nonexistent',
              price: 10,
              observedAt: '2026-03-01T10:00:00Z',
              source: PriceSource.MANUAL,
            },
          ],
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findById', () => {
    it('should return a price history by id', async () => {
      repo.findById.mockResolvedValue(mockHistory as any);

      const result = await service.findById(mockHistory.priceHistoryId);
      expect(result.priceHistoryId).toBe(mockHistory.priceHistoryId);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.findById('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByListingId', () => {
    it('should return paginated price histories for a listing', async () => {
      repo.findByListingId.mockResolvedValue({
        data: [mockHistory as any],
        total: 1,
      });

      const result = await service.findByListingId(mockListing.productListingId);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });
  });

  describe('findByListingIdAndDateRange', () => {
    it('should return price histories within date range', async () => {
      repo.findByListingIdAndDateRange.mockResolvedValue({
        data: [mockHistory as any],
        total: 1,
      });

      const result = await service.findByListingIdAndDateRange(
        mockListing.productListingId,
        '2026-03-01',
        '2026-03-31',
      );
      expect(result.data).toHaveLength(1);
      expect(repo.findByListingIdAndDateRange).toHaveBeenCalledWith(
        mockListing.productListingId,
        new Date('2026-03-01'),
        new Date('2026-03-31'),
        1,
        20,
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated price histories', async () => {
      repo.findAll.mockResolvedValue({ data: [mockHistory as any], total: 1 });

      const result = await service.findAll(1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('delete', () => {
    it('should delete a price history record', async () => {
      repo.delete.mockResolvedValue(true);

      await service.delete(mockHistory.priceHistoryId);
      expect(repo.delete).toHaveBeenCalledWith(mockHistory.priceHistoryId);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.delete.mockResolvedValue(false);

      await expect(service.delete('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });
});
