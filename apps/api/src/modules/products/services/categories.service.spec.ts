import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CategoriesService } from '../services/categories.service';
import { CategoriesRepository } from '../repositories/categories.repository';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let repository: jest.Mocked<CategoriesRepository>;

  const mockCategory = {
    categoryId: '550e8400-e29b-41d4-a716-446655440001',
    categoryName: 'Groceries',
    parentName: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        {
          provide: CategoriesRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByName: jest.fn(),
            findAll: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
    repository = module.get(CategoriesRepository) as jest.Mocked<CategoriesRepository>;
  });

  describe('create', () => {
    it('should create a category successfully', async () => {
      repository.findByName.mockResolvedValue(undefined);
      repository.create.mockResolvedValue(mockCategory);

      const result = await service.create({ categoryName: 'Groceries' });

      expect(result).toEqual(mockCategory);
      expect(repository.findByName).toHaveBeenCalledWith('Groceries');
      expect(repository.create).toHaveBeenCalledWith({
        categoryName: 'Groceries',
        parentName: null,
      });
    });

    it('should create a category with parentName', async () => {
      const withParent = { ...mockCategory, parentName: 'Food' };
      repository.findByName.mockResolvedValue(undefined);
      repository.create.mockResolvedValue(withParent);

      const result = await service.create({ categoryName: 'Groceries', parentName: 'Food' });

      expect(result.parentName).toBe('Food');
      expect(repository.create).toHaveBeenCalledWith({
        categoryName: 'Groceries',
        parentName: 'Food',
      });
    });

    it('should throw ConflictException if name already exists', async () => {
      repository.findByName.mockResolvedValue(mockCategory);

      await expect(service.create({ categoryName: 'Groceries' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findById', () => {
    it('should return a category by ID', async () => {
      repository.findById.mockResolvedValue(mockCategory);

      const result = await service.findById(mockCategory.categoryId);
      expect(result.categoryName).toBe('Groceries');
    });

    it('should throw NotFoundException if not found', async () => {
      repository.findById.mockResolvedValue(undefined);

      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated categories', async () => {
      repository.findAll.mockResolvedValue({ data: [mockCategory], total: 1 });

      const result = await service.findAll(1, 50);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
    });
  });

  describe('update', () => {
    it('should update category name', async () => {
      const updated = { ...mockCategory, categoryName: 'Fresh Food' };
      repository.findById.mockResolvedValue(mockCategory);
      repository.findByName.mockResolvedValue(undefined);
      repository.update.mockResolvedValue(updated);

      const result = await service.update(mockCategory.categoryId, {
        categoryName: 'Fresh Food',
      });
      expect(result.categoryName).toBe('Fresh Food');
    });

    it('should throw NotFoundException for non-existent category', async () => {
      repository.findById.mockResolvedValue(undefined);

      await expect(service.update('non-existent', { categoryName: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException if new name already taken', async () => {
      const other = { ...mockCategory, categoryId: 'other-id' };
      repository.findById.mockResolvedValue(mockCategory);
      repository.findByName.mockResolvedValue(other);

      await expect(
        service.update(mockCategory.categoryId, { categoryName: 'Taken' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should return existing if no changes provided', async () => {
      repository.findById.mockResolvedValue(mockCategory);

      const result = await service.update(mockCategory.categoryId, {});
      expect(result).toEqual(mockCategory);
      expect(repository.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should delete a category', async () => {
      repository.delete.mockResolvedValue(true);

      await expect(service.delete(mockCategory.categoryId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if category not found', async () => {
      repository.delete.mockResolvedValue(false);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});
