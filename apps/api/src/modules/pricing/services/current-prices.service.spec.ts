import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentPricesService } from '../services/current-prices.service';
import { CurrentPricesRepository } from '../repositories/current-prices.repository';
import { ProductListingsService } from '../../retailers/services/product-listings.service';
import { REDIS } from '../../../database/database.providers';

describe('CurrentPricesService', () => {
  let service: CurrentPricesService;
  let repo: jest.Mocked<CurrentPricesRepository>;
  let listingsService: jest.Mocked<ProductListingsService>;
  let mockRedis: { get: jest.Mock; set: jest.Mock; del: jest.Mock };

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

  const mockCurrentPrice = {
    currentPriceId: '550e8400-e29b-41d4-a716-446655440100',
    productListingId: mockListing.productListingId,
    price: '12.50',
    unitPrice: '12.5000',
    unitPriceUnit: 'kg',
    currency: 'MYR',
    observedAt: new Date('2026-03-01T10:00:00Z'),
    updatedAt: new Date('2026-03-01T10:00:00Z'),
  };

  beforeEach(async () => {
    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CurrentPricesService,
        {
          provide: CurrentPricesRepository,
          useValue: {
            upsert: jest.fn(),
            findById: jest.fn(),
            findByListingId: jest.fn(),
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
        { provide: REDIS, useValue: mockRedis },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(300),
          },
        },
      ],
    }).compile();

    service = module.get<CurrentPricesService>(CurrentPricesService);
    repo = module.get(CurrentPricesRepository) as jest.Mocked<CurrentPricesRepository>;
    listingsService = module.get(ProductListingsService) as jest.Mocked<ProductListingsService>;
  });

  describe('upsert', () => {
    it('should upsert a current price and invalidate cache', async () => {
      listingsService.findById.mockResolvedValue(mockListing as any);
      repo.upsert.mockResolvedValue(mockCurrentPrice as any);
      mockRedis.del.mockResolvedValue(1);

      const result = await service.upsert({
        productListingId: mockListing.productListingId,
        price: 12.5,
        unitPrice: 12.5,
        unitPriceUnit: 'kg',
        observedAt: '2026-03-01T10:00:00Z',
      });

      expect(result.currentPriceId).toBe(mockCurrentPrice.currentPriceId);
      expect(result.price).toBe('12.50');
      expect(listingsService.findById).toHaveBeenCalledWith(mockListing.productListingId);
      expect(mockRedis.del).toHaveBeenCalledWith(
        `current-price:${mockListing.productListingId}`,
      );
    });

    it('should throw NotFoundException if listing does not exist', async () => {
      listingsService.findById.mockRejectedValue(
        new NotFoundException('not found'),
      );

      await expect(
        service.upsert({
          productListingId: 'nonexistent-id',
          price: 10,
          observedAt: '2026-03-01T10:00:00Z',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findById', () => {
    it('should return a current price by id', async () => {
      repo.findById.mockResolvedValue(mockCurrentPrice as any);

      const result = await service.findById(mockCurrentPrice.currentPriceId);
      expect(result.currentPriceId).toBe(mockCurrentPrice.currentPriceId);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.findById('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByListingId', () => {
    it('should return cached data on cache hit', async () => {
      const cached = JSON.stringify({
        currentPriceId: mockCurrentPrice.currentPriceId,
        productListingId: mockCurrentPrice.productListingId,
        price: '12.50',
        unitPrice: '12.5000',
        unitPriceUnit: 'kg',
        currency: 'MYR',
        observedAt: '2026-03-01T10:00:00.000Z',
        updatedAt: '2026-03-01T10:00:00.000Z',
      });
      mockRedis.get.mockResolvedValue(cached);

      const result = await service.findByListingId(mockListing.productListingId);
      expect(result.currentPriceId).toBe(mockCurrentPrice.currentPriceId);
      expect(repo.findByListingId).not.toHaveBeenCalled();
    });

    it('should fetch from DB and cache on cache miss', async () => {
      mockRedis.get.mockResolvedValue(null);
      repo.findByListingId.mockResolvedValue(mockCurrentPrice as any);
      mockRedis.set.mockResolvedValue('OK');

      const result = await service.findByListingId(mockListing.productListingId);
      expect(result.currentPriceId).toBe(mockCurrentPrice.currentPriceId);
      expect(repo.findByListingId).toHaveBeenCalledWith(mockListing.productListingId);
      expect(mockRedis.set).toHaveBeenCalledWith(
        `current-price:${mockListing.productListingId}`,
        expect.any(String),
        'EX',
        300,
      );
    });

    it('should throw NotFoundException when not found and no cache', async () => {
      mockRedis.get.mockResolvedValue(null);
      repo.findByListingId.mockResolvedValue(undefined);

      await expect(
        service.findByListingId(mockListing.productListingId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated current prices', async () => {
      repo.findAll.mockResolvedValue({ data: [mockCurrentPrice as any], total: 1 });

      const result = await service.findAll(1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });
  });

  describe('update', () => {
    it('should update a current price', async () => {
      const updated = { ...mockCurrentPrice, price: '15.00' };
      repo.findById.mockResolvedValue(mockCurrentPrice as any);
      repo.upsert.mockResolvedValue(updated as any);
      mockRedis.del.mockResolvedValue(1);

      const result = await service.update(mockCurrentPrice.currentPriceId, {
        price: 15,
      });
      expect(result.price).toBe('15.00');
      expect(mockRedis.del).toHaveBeenCalled();
    });

    it('should throw NotFoundException if price not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(
        service.update('nonexistent', { price: 10 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should delete a current price and invalidate cache', async () => {
      repo.findById.mockResolvedValue(mockCurrentPrice as any);
      repo.delete.mockResolvedValue(true);
      mockRedis.del.mockResolvedValue(1);

      await service.delete(mockCurrentPrice.currentPriceId);
      expect(repo.delete).toHaveBeenCalledWith(mockCurrentPrice.currentPriceId);
      expect(mockRedis.del).toHaveBeenCalled();
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.delete('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });
});
