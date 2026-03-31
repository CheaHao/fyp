import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesController } from '../controllers/categories.controller';
import { CategoriesService } from '../services/categories.service';
import { ApprovalsService } from '@modules/approvals/services';
import { Reflector } from '@nestjs/core';

describe('CategoriesController', () => {
  let controller: CategoriesController;
  let service: jest.Mocked<CategoriesService>;

  const mockCategoryResponse = {
    categoryId: '550e8400-e29b-41d4-a716-446655440001',
    categoryName: 'Groceries',
    parentName: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CategoriesController],
      providers: [
        {
          provide: CategoriesService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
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

    controller = module.get<CategoriesController>(CategoriesController);
    service = module.get(CategoriesService) as jest.Mocked<CategoriesService>;
  });

  describe('create', () => {
    it('should create a category', async () => {
      service.create.mockResolvedValue(mockCategoryResponse as any);

      const result = await controller.create({ categoryName: 'Groceries' });
      expect(result).toEqual(mockCategoryResponse);
      expect(service.create).toHaveBeenCalledWith({ categoryName: 'Groceries' });
    });
  });

  describe('findAll', () => {
    it('should return paginated categories', async () => {
      const paginated = { data: [mockCategoryResponse], total: 1, page: 1, limit: 50 };
      service.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '50');
      expect(result).toEqual(paginated);
    });

    it('should use defaults when no params', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 50 } as any);

      await controller.findAll();
      expect(service.findAll).toHaveBeenCalledWith(1, 50);
    });
  });

  describe('findOne', () => {
    it('should return a category by ID', async () => {
      service.findById.mockResolvedValue(mockCategoryResponse as any);

      const result = await controller.findOne(mockCategoryResponse.categoryId);
      expect(result).toEqual(mockCategoryResponse);
    });
  });

  describe('update', () => {
    it('should update and return category', async () => {
      const updated = { ...mockCategoryResponse, categoryName: 'Fresh Food' };
      service.update.mockResolvedValue(updated as any);

      const result = await controller.update(mockCategoryResponse.categoryId, {
        categoryName: 'Fresh Food',
      }, {} as any);
      expect(result.categoryName).toBe('Fresh Food');
    });
  });

  describe('remove', () => {
    it('should delete a category when user is admin', async () => {
      service.delete.mockResolvedValue(undefined);
      const mockRes = { status: jest.fn().mockReturnThis() } as any;

      await controller.remove(
        mockCategoryResponse.categoryId,
        { userId: '1', role: 'admin' },
        {} as any,
        mockRes,
      );
      expect(service.delete).toHaveBeenCalledWith(mockCategoryResponse.categoryId);
    });
  });
});
