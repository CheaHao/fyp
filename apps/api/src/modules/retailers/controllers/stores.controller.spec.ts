import { Test, TestingModule } from '@nestjs/testing';
import { StoresController } from '../controllers/stores.controller';
import { StoresService } from '../services/stores.service';
import { ApprovalsService } from '@modules/approvals/services';
import { Reflector } from '@nestjs/core';

describe('StoresController', () => {
  let controller: StoresController;
  let service: jest.Mocked<StoresService>;

  const mockResponse = {
    storeId: '550e8400-e29b-41d4-a716-446655440030',
    supermarketId: '550e8400-e29b-41d4-a716-446655440020',
    name: 'Tesco Mutiara Damansara',
    address: '1 Jalan PJU 7/2',
    lat: 3.1569,
    lon: 101.6148,
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StoresController],
      providers: [
        {
          provide: StoresService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            findBySupermarketId: jest.fn(),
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

    controller = module.get<StoresController>(StoresController);
    service = module.get(StoresService) as jest.Mocked<StoresService>;
  });

  describe('create', () => {
    it('should create a store', async () => {
      service.create.mockResolvedValue(mockResponse as any);

      const result = await controller.create({
        supermarketId: mockResponse.supermarketId,
        name: 'Tesco Mutiara Damansara',
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findAll', () => {
    it('should return paginated stores', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20');
      expect(result).toEqual(paginated);
    });

    it('should filter by supermarketId', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findBySupermarketId.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20', mockResponse.supermarketId);
      expect(service.findBySupermarketId).toHaveBeenCalledWith(mockResponse.supermarketId, 1, 20);
      expect(result).toEqual(paginated);
    });
  });

  describe('findOne', () => {
    it('should return a store by ID', async () => {
      service.findById.mockResolvedValue(mockResponse as any);

      const result = await controller.findOne(mockResponse.storeId);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('update', () => {
    it('should update and return store', async () => {
      const updated = { ...mockResponse, name: 'Updated Store' };
      service.update.mockResolvedValue(updated as any);

      const result = await controller.update(mockResponse.storeId, { name: 'Updated Store' }, {} as any);
      expect(result.name).toBe('Updated Store');
    });
  });

  describe('remove', () => {
    it('should delete a store when user is admin', async () => {
      service.delete.mockResolvedValue(undefined);
      const mockRes = { status: jest.fn().mockReturnThis() } as any;

      await controller.remove(mockResponse.storeId, { userId: '1', role: 'admin' }, {} as any, mockRes);
      expect(service.delete).toHaveBeenCalledWith(mockResponse.storeId);
    });
  });
});
