import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ProductsService } from '../services/products.service';
import { ProductsRepository } from '../repositories/products.repository';
import { CategoriesRepository } from '../repositories/categories.repository';

describe('ProductsService', () => {
  let service: ProductsService;
  let productsRepo: jest.Mocked<ProductsRepository>;
  let categoriesRepo: jest.Mocked<CategoriesRepository>;

  const mockCategory = {
    categoryId: '550e8400-e29b-41d4-a716-446655440001',
    categoryName: 'Groceries',
    parentName: null,
  };

  const mockProduct = {
    productId: '550e8400-e29b-41d4-a716-446655440010',
    name: 'Test Product',
    categoryId: mockCategory.categoryId,
    brand: 'TestBrand',
    unitLabel: 'kg',
    unitSize: '1',
    barcode: null,
    imageUrl: null,
    dietaryTags: null,
    searchVector: null,
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: ProductsRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findAll: jest.fn(),
            findByCategoryId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: CategoriesRepository,
          useValue: {
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
    productsRepo = module.get(ProductsRepository) as jest.Mocked<ProductsRepository>;
    categoriesRepo = module.get(CategoriesRepository) as jest.Mocked<CategoriesRepository>;
  });

  describe('create', () => {
    it('should create a product with valid category', async () => {
      categoriesRepo.findById.mockResolvedValue(mockCategory);
      productsRepo.create.mockResolvedValue(mockProduct);

      const result = await service.create({
        name: 'Test Product',
        categoryId: mockCategory.categoryId,
        brand: 'TestBrand',
        unitLabel: 'kg',
        unitSize: '1',
      });

      expect(result.productId).toBe(mockProduct.productId);
      expect(result.brand).toBe('TestBrand');
      expect(categoriesRepo.findById).toHaveBeenCalledWith(mockCategory.categoryId);
    });

    it('should create a product without category', async () => {
      const noCategoryProduct = { ...mockProduct, categoryId: null };
      productsRepo.create.mockResolvedValue(noCategoryProduct);

      const result = await service.create({ name: 'Test Product', brand: 'TestBrand' });

      expect(result.categoryId).toBeNull();
      expect(categoriesRepo.findById).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for invalid category', async () => {
      categoriesRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.create({ name: 'X Product', categoryId: 'non-existent', brand: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findById', () => {
    it('should return a product by ID', async () => {
      productsRepo.findById.mockResolvedValue(mockProduct);

      const result = await service.findById(mockProduct.productId);
      expect(result.productId).toBe(mockProduct.productId);
    });

    it('should throw NotFoundException if not found', async () => {
      productsRepo.findById.mockResolvedValue(undefined);

      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated products', async () => {
      productsRepo.findAll.mockResolvedValue({ data: [mockProduct], total: 1 });

      const result = await service.findAll(1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });
  });

  describe('findByCategoryId', () => {
    it('should return products filtered by category', async () => {
      categoriesRepo.findById.mockResolvedValue(mockCategory);
      productsRepo.findByCategoryId.mockResolvedValue({ data: [mockProduct], total: 1 });

      const result = await service.findByCategoryId(mockCategory.categoryId, 1, 20);
      expect(result.data).toHaveLength(1);
    });

    it('should throw NotFoundException for invalid category', async () => {
      categoriesRepo.findById.mockResolvedValue(undefined);

      await expect(service.findByCategoryId('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update product fields', async () => {
      const updated = { ...mockProduct, brand: 'NewBrand' } as typeof mockProduct;
      productsRepo.findById.mockResolvedValue(mockProduct);
      productsRepo.update.mockResolvedValue(updated);

      const result = await service.update(mockProduct.productId, { brand: 'NewBrand' });
      expect(result.brand).toBe('NewBrand');
    });

    it('should validate category on update', async () => {
      productsRepo.findById.mockResolvedValue(mockProduct);
      categoriesRepo.findById.mockResolvedValue(undefined);

      await expect(service.update(mockProduct.productId, { categoryId: 'bad-id' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException for non-existent product', async () => {
      productsRepo.findById.mockResolvedValue(undefined);

      await expect(service.update('non-existent', { brand: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return existing product if no changes', async () => {
      productsRepo.findById.mockResolvedValue(mockProduct);

      const result = await service.update(mockProduct.productId, {});
      expect(result.productId).toBe(mockProduct.productId);
      expect(productsRepo.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should delete a product', async () => {
      productsRepo.delete.mockResolvedValue(true);

      await expect(service.delete(mockProduct.productId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if product not found', async () => {
      productsRepo.delete.mockResolvedValue(false);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});
