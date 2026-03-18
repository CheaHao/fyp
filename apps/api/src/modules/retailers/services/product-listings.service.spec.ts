import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ProductListingsService } from '../services/product-listings.service';
import { ProductListingsRepository } from '../repositories/product-listings.repository';
import { SupermarketsRepository } from '../repositories/supermarkets.repository';
import { ProductsService } from '../../products/services/products.service';

describe('ProductListingsService', () => {
  let service: ProductListingsService;
  let listingsRepo: jest.Mocked<ProductListingsRepository>;
  let supermarketsRepo: jest.Mocked<SupermarketsRepository>;
  let productsService: jest.Mocked<ProductsService>;

  const mockProductResponse = {
    productId: '550e8400-e29b-41d4-a716-446655440010',
    categoryId: null,
    brand: 'TestBrand',
    unitLabel: 'kg',
    unitSize: '1',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  const mockSupermarket = {
    supermarketId: '550e8400-e29b-41d4-a716-446655440020',
    name: 'Tesco',
    websiteUrl: 'https://tesco.com.my',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  const mockListing = {
    productListingId: '550e8400-e29b-41d4-a716-446655440040',
    productId: mockProductResponse.productId,
    supermarketId: mockSupermarket.supermarketId,
    retailerSku: 'SKU-001',
    sourceUrl: 'https://tesco.com.my/product/1',
    packSize: '500',
    packUnit: 'g',
    barcode: null,
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductListingsService,
        {
          provide: ProductListingsRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByProductAndSupermarket: jest.fn(),
            findByProductId: jest.fn(),
            findBySupermarketId: jest.fn(),
            findAll: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: SupermarketsRepository,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: ProductsService,
          useValue: {
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ProductListingsService>(ProductListingsService);
    listingsRepo = module.get(ProductListingsRepository) as jest.Mocked<ProductListingsRepository>;
    supermarketsRepo = module.get(SupermarketsRepository) as jest.Mocked<SupermarketsRepository>;
    productsService = module.get(ProductsService) as jest.Mocked<ProductsService>;
  });

  describe('create', () => {
    it('should create a product listing', async () => {
      productsService.findById.mockResolvedValue(mockProductResponse as any);
      supermarketsRepo.findById.mockResolvedValue(mockSupermarket);
      listingsRepo.create.mockResolvedValue(mockListing);

      const result = await service.create({
        productId: mockProductResponse.productId,
        supermarketId: mockSupermarket.supermarketId,
        retailerSku: 'SKU-001',
      });

      expect(result.productListingId).toBe(mockListing.productListingId);
      expect(productsService.findById).toHaveBeenCalledWith(mockProductResponse.productId);
    });

    it('should throw NotFoundException for invalid product', async () => {
      productsService.findById.mockRejectedValue(
        new NotFoundException('Product non-existent not found'),
      );

      await expect(
        service.create({
          productId: 'non-existent',
          supermarketId: mockSupermarket.supermarketId,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException for invalid supermarket', async () => {
      productsService.findById.mockResolvedValue(mockProductResponse as any);
      supermarketsRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.create({
          productId: mockProductResponse.productId,
          supermarketId: 'non-existent',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findById', () => {
    it('should return a listing', async () => {
      listingsRepo.findById.mockResolvedValue(mockListing);

      const result = await service.findById(mockListing.productListingId);
      expect(result.retailerSku).toBe('SKU-001');
    });

    it('should throw NotFoundException', async () => {
      listingsRepo.findById.mockResolvedValue(undefined);

      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated listings', async () => {
      listingsRepo.findAll.mockResolvedValue({ data: [mockListing], total: 1 });

      const result = await service.findAll(1, 20);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('findByProductId', () => {
    it('should return listings by product', async () => {
      productsService.findById.mockResolvedValue(mockProductResponse as any);
      listingsRepo.findByProductId.mockResolvedValue({ data: [mockListing], total: 1 });

      const result = await service.findByProductId(mockProductResponse.productId);
      expect(result.data).toHaveLength(1);
    });

    it('should throw NotFoundException for invalid product', async () => {
      productsService.findById.mockRejectedValue(new NotFoundException());

      await expect(service.findByProductId('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findBySupermarketId', () => {
    it('should return listings by supermarket', async () => {
      supermarketsRepo.findById.mockResolvedValue(mockSupermarket);
      listingsRepo.findBySupermarketId.mockResolvedValue({ data: [mockListing], total: 1 });

      const result = await service.findBySupermarketId(mockSupermarket.supermarketId);
      expect(result.data).toHaveLength(1);
    });

    it('should throw NotFoundException for invalid supermarket', async () => {
      supermarketsRepo.findById.mockResolvedValue(undefined);

      await expect(service.findBySupermarketId('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update listing fields', async () => {
      const updated = { ...mockListing, retailerSku: 'SKU-002' };
      listingsRepo.findById.mockResolvedValue(mockListing);
      listingsRepo.update.mockResolvedValue(updated);

      const result = await service.update(mockListing.productListingId, {
        retailerSku: 'SKU-002',
      });
      expect(result.retailerSku).toBe('SKU-002');
    });

    it('should throw NotFoundException', async () => {
      listingsRepo.findById.mockResolvedValue(undefined);

      await expect(service.update('non-existent', { retailerSku: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return existing if no changes', async () => {
      listingsRepo.findById.mockResolvedValue(mockListing);

      const result = await service.update(mockListing.productListingId, {});
      expect(result.productListingId).toBe(mockListing.productListingId);
      expect(listingsRepo.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should delete a listing', async () => {
      listingsRepo.delete.mockResolvedValue(true);

      await expect(service.delete(mockListing.productListingId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException', async () => {
      listingsRepo.delete.mockResolvedValue(false);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});
