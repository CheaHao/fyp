import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { SupermarketsService } from '../services/supermarkets.service';
import { SupermarketsRepository } from '../repositories/supermarkets.repository';

describe('SupermarketsService', () => {
  let service: SupermarketsService;
  let repository: jest.Mocked<SupermarketsRepository>;

  const mockSupermarket = {
    supermarketId: '550e8400-e29b-41d4-a716-446655440020',
    name: 'Tesco',
    websiteUrl: 'https://tesco.com.my',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupermarketsService,
        {
          provide: SupermarketsRepository,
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

    service = module.get<SupermarketsService>(SupermarketsService);
    repository = module.get(SupermarketsRepository) as jest.Mocked<SupermarketsRepository>;
  });

  describe('create', () => {
    it('should create a supermarket successfully', async () => {
      repository.findByName.mockResolvedValue(undefined);
      repository.create.mockResolvedValue(mockSupermarket);

      const result = await service.create({ name: 'Tesco', websiteUrl: 'https://tesco.com.my' });

      expect(result.name).toBe('Tesco');
      expect(repository.create).toHaveBeenCalledWith({
        name: 'Tesco',
        websiteUrl: 'https://tesco.com.my',
      });
    });

    it('should throw ConflictException if name exists', async () => {
      repository.findByName.mockResolvedValue(mockSupermarket);

      await expect(service.create({ name: 'Tesco' })).rejects.toThrow(ConflictException);
    });
  });

  describe('findById', () => {
    it('should return a supermarket', async () => {
      repository.findById.mockResolvedValue(mockSupermarket);

      const result = await service.findById(mockSupermarket.supermarketId);
      expect(result.name).toBe('Tesco');
    });

    it('should throw NotFoundException', async () => {
      repository.findById.mockResolvedValue(undefined);

      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated supermarkets', async () => {
      repository.findAll.mockResolvedValue({ data: [mockSupermarket], total: 1 });

      const result = await service.findAll(1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  describe('update', () => {
    it('should update supermarket name', async () => {
      const updated = { ...mockSupermarket, name: 'Lotus' };
      repository.findById.mockResolvedValue(mockSupermarket);
      repository.findByName.mockResolvedValue(undefined);
      repository.update.mockResolvedValue(updated);

      const result = await service.update(mockSupermarket.supermarketId, { name: 'Lotus' });
      expect(result.name).toBe('Lotus');
    });

    it('should throw ConflictException if new name taken', async () => {
      repository.findById.mockResolvedValue(mockSupermarket);
      repository.findByName.mockResolvedValue({ ...mockSupermarket, supermarketId: 'other' });

      await expect(
        service.update(mockSupermarket.supermarketId, { name: 'Taken' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException for non-existent', async () => {
      repository.findById.mockResolvedValue(undefined);

      await expect(service.update('non-existent', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return existing if no changes', async () => {
      repository.findById.mockResolvedValue(mockSupermarket);

      const result = await service.update(mockSupermarket.supermarketId, {});
      expect(result).toEqual({
        supermarketId: mockSupermarket.supermarketId,
        name: mockSupermarket.name,
        websiteUrl: mockSupermarket.websiteUrl,
        isActive: mockSupermarket.isActive,
        createdAt: mockSupermarket.createdAt,
        updatedAt: mockSupermarket.updatedAt,
      });
      expect(repository.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should delete a supermarket', async () => {
      repository.delete.mockResolvedValue(true);

      await expect(service.delete(mockSupermarket.supermarketId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException', async () => {
      repository.delete.mockResolvedValue(false);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});
