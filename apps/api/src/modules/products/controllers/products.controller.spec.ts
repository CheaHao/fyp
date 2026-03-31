import { Test, TestingModule } from '@nestjs/testing';
import { ProductsController } from '../controllers/products.controller';
import { ProductsService } from '../services/products.service';
import { ApprovalsService } from '@modules/approvals/services';
import { Reflector } from '@nestjs/core';

describe('ProductsController', () => {
  let controller: ProductsController;
  let service: jest.Mocked<ProductsService>;

  const mockProductResponse = {
    productId: '550e8400-e29b-41d4-a716-446655440010',
    name: 'Test Product',
    categoryId: '550e8400-e29b-41d4-a716-446655440001',
    brand: 'TestBrand',
    unitLabel: 'kg',
    unitSize: '1',
    barcode: null,
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [
        {
          provide: ProductsService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            findByCategoryId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        Reflector,
        {
          provide: ApprovalsService,
          useValue: {
            createRequest: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ProductsController>(ProductsController);
    service = module.get(ProductsService) as jest.Mocked<ProductsService>;
  });

  describe('create', () => {
    it('should create a product', async () => {
      service.create.mockResolvedValue(mockProductResponse as any);

      const result = await controller.create({ name: 'Test Product', brand: 'TestBrand' });
      expect(result).toEqual(mockProductResponse);
    });
  });

  describe('findAll', () => {
    it('should return paginated products', async () => {
      const paginated = { data: [mockProductResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20');
      expect(result).toEqual(paginated);
    });

    it('should filter by categoryId when provided', async () => {
      const categoryId = '550e8400-e29b-41d4-a716-446655440001';
      const paginated = { data: [mockProductResponse], total: 1, page: 1, limit: 20 };
      service.findByCategoryId.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20', categoryId);
      expect(service.findByCategoryId).toHaveBeenCalledWith(categoryId, 1, 20);
      expect(result).toEqual(paginated);
    });

    it('should use defaults when no params', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 } as any);

      await controller.findAll();
      expect(service.findAll).toHaveBeenCalledWith(1, 20);
    });
  });

  describe('findOne', () => {
    it('should return a product by ID', async () => {
      service.findById.mockResolvedValue(mockProductResponse as any);

      const result = await controller.findOne(mockProductResponse.productId);
      expect(result).toEqual(mockProductResponse);
    });
  });

  describe('update', () => {
    it('should update and return product', async () => {
      const updated = { ...mockProductResponse, brand: 'NewBrand' };
      service.update.mockResolvedValue(updated as any);

      const result = await controller.update(mockProductResponse.productId, {
        brand: 'NewBrand',
      }, {} as any);
      expect(result.brand).toBe('NewBrand');
    });
  });

  describe('remove', () => {
    it('should delete a product when user is admin', async () => {
      service.delete.mockResolvedValue(undefined);
      const mockRes = { status: jest.fn().mockReturnThis() } as any;

      await controller.remove(
        mockProductResponse.productId,
        { userId: '1', role: 'admin' },
        {} as any,
        mockRes,
      );
      expect(service.delete).toHaveBeenCalledWith(mockProductResponse.productId);
    });
  });
});
