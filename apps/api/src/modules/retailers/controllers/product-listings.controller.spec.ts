import { Test, TestingModule } from '@nestjs/testing';
import { ProductListingsController } from '../controllers/product-listings.controller';
import { ProductListingsService } from '../services/product-listings.service';
import { Reflector } from '@nestjs/core';

describe('ProductListingsController', () => {
  let controller: ProductListingsController;
  let service: jest.Mocked<ProductListingsService>;

  const mockResponse = {
    productListingId: '550e8400-e29b-41d4-a716-446655440040',
    productId: '550e8400-e29b-41d4-a716-446655440010',
    supermarketId: '550e8400-e29b-41d4-a716-446655440020',
    retailerSku: 'SKU-001',
    sourceUrl: 'https://tesco.com.my/product/1',
    packSize: '500',
    packUnit: 'g',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductListingsController],
      providers: [
        {
          provide: ProductListingsService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            findByProductId: jest.fn(),
            findBySupermarketId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<ProductListingsController>(ProductListingsController);
    service = module.get(ProductListingsService) as jest.Mocked<ProductListingsService>;
  });

  describe('create', () => {
    it('should create a product listing', async () => {
      service.create.mockResolvedValue(mockResponse as any);

      const result = await controller.create({
        productId: mockResponse.productId,
        supermarketId: mockResponse.supermarketId,
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findAll', () => {
    it('should return paginated listings', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20');
      expect(result).toEqual(paginated);
    });

    it('should filter by productId', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findByProductId.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20', mockResponse.productId);
      expect(service.findByProductId).toHaveBeenCalledWith(mockResponse.productId, 1, 20);
    });

    it('should filter by supermarketId', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findBySupermarketId.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20', undefined, mockResponse.supermarketId);
      expect(service.findBySupermarketId).toHaveBeenCalledWith(mockResponse.supermarketId, 1, 20);
    });
  });

  describe('findOne', () => {
    it('should return a listing by ID', async () => {
      service.findById.mockResolvedValue(mockResponse as any);

      const result = await controller.findOne(mockResponse.productListingId);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('update', () => {
    it('should update and return listing', async () => {
      const updated = { ...mockResponse, retailerSku: 'SKU-002' };
      service.update.mockResolvedValue(updated as any);

      const result = await controller.update(mockResponse.productListingId, {
        retailerSku: 'SKU-002',
      });
      expect(result.retailerSku).toBe('SKU-002');
    });
  });

  describe('remove', () => {
    it('should delete a listing', async () => {
      service.delete.mockResolvedValue(undefined);

      await expect(controller.remove(mockResponse.productListingId, {} as any)).resolves.toBeUndefined();
    });
  });
});
