import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { StoresService } from '../services/stores.service';
import { StoresRepository } from '../repositories/stores.repository';
import { SupermarketsRepository } from '../repositories/supermarkets.repository';

describe('StoresService', () => {
  let service: StoresService;
  let storesRepo: jest.Mocked<StoresRepository>;
  let supermarketsRepo: jest.Mocked<SupermarketsRepository>;

  const mockSupermarket = {
    supermarketId: '550e8400-e29b-41d4-a716-446655440020',
    name: 'Tesco',
    websiteUrl: 'https://tesco.com.my',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  const mockStore = {
    storeId: '550e8400-e29b-41d4-a716-446655440030',
    supermarketId: mockSupermarket.supermarketId,
    name: 'Tesco Mutiara Damansara',
    address: '1 Jalan PJU 7/2',
    lat: 3.1569,
    lon: 101.6148,
    openingHours: null,
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StoresService,
        {
          provide: StoresRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findAll: jest.fn(),
            findBySupermarketId: jest.fn(),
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
      ],
    }).compile();

    service = module.get<StoresService>(StoresService);
    storesRepo = module.get(StoresRepository) as jest.Mocked<StoresRepository>;
    supermarketsRepo = module.get(SupermarketsRepository) as jest.Mocked<SupermarketsRepository>;
  });

  describe('create', () => {
    it('should create a store with valid supermarket', async () => {
      supermarketsRepo.findById.mockResolvedValue(mockSupermarket);
      storesRepo.create.mockResolvedValue(mockStore);

      const result = await service.create({
        supermarketId: mockSupermarket.supermarketId,
        name: 'Tesco Mutiara Damansara',
        address: '1 Jalan PJU 7/2',
        lat: 3.1569,
        lon: 101.6148,
      });

      expect(result.storeId).toBe(mockStore.storeId);
      expect(result.name).toBe('Tesco Mutiara Damansara');
    });

    it('should throw NotFoundException for invalid supermarket', async () => {
      supermarketsRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.create({ supermarketId: 'non-existent', name: 'Store' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findById', () => {
    it('should return a store', async () => {
      storesRepo.findById.mockResolvedValue(mockStore);

      const result = await service.findById(mockStore.storeId);
      expect(result.name).toBe('Tesco Mutiara Damansara');
    });

    it('should throw NotFoundException', async () => {
      storesRepo.findById.mockResolvedValue(undefined);

      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated stores', async () => {
      storesRepo.findAll.mockResolvedValue({ data: [mockStore], total: 1 });

      const result = await service.findAll(1, 20);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('findBySupermarketId', () => {
    it('should return stores filtered by supermarket', async () => {
      supermarketsRepo.findById.mockResolvedValue(mockSupermarket);
      storesRepo.findBySupermarketId.mockResolvedValue({ data: [mockStore], total: 1 });

      const result = await service.findBySupermarketId(mockSupermarket.supermarketId);
      expect(result.data).toHaveLength(1);
    });

    it('should throw NotFoundException for invalid supermarket', async () => {
      supermarketsRepo.findById.mockResolvedValue(undefined);

      await expect(service.findBySupermarketId('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update store fields', async () => {
      const updated = { ...mockStore, name: 'Updated Store' };
      storesRepo.findById.mockResolvedValue(mockStore);
      storesRepo.update.mockResolvedValue(updated);

      const result = await service.update(mockStore.storeId, { name: 'Updated Store' });
      expect(result.name).toBe('Updated Store');
    });

    it('should throw NotFoundException', async () => {
      storesRepo.findById.mockResolvedValue(undefined);

      await expect(service.update('non-existent', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should return existing if no changes', async () => {
      storesRepo.findById.mockResolvedValue(mockStore);

      const result = await service.update(mockStore.storeId, {});
      expect(result.storeId).toBe(mockStore.storeId);
      expect(storesRepo.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should delete a store', async () => {
      storesRepo.delete.mockResolvedValue(true);

      await expect(service.delete(mockStore.storeId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException', async () => {
      storesRepo.delete.mockResolvedValue(false);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});
