import { Test, TestingModule } from '@nestjs/testing';
import { SupermarketsController } from '../controllers/supermarkets.controller';
import { SupermarketsService } from '../services/supermarkets.service';
import { ApprovalsService } from '@modules/approvals/services';
import { Reflector } from '@nestjs/core';

describe('SupermarketsController', () => {
  let controller: SupermarketsController;
  let service: jest.Mocked<SupermarketsService>;

  const mockResponse = {
    supermarketId: '550e8400-e29b-41d4-a716-446655440020',
    name: 'Tesco',
    websiteUrl: 'https://tesco.com.my',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SupermarketsController],
      providers: [
        {
          provide: SupermarketsService,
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

    controller = module.get<SupermarketsController>(SupermarketsController);
    service = module.get(SupermarketsService) as jest.Mocked<SupermarketsService>;
  });

  describe('create', () => {
    it('should create a supermarket', async () => {
      service.create.mockResolvedValue(mockResponse as any);

      const result = await controller.create({ name: 'Tesco' });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findAll', () => {
    it('should return paginated supermarkets', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20');
      expect(result).toEqual(paginated);
    });
  });

  describe('findOne', () => {
    it('should return a supermarket by ID', async () => {
      service.findById.mockResolvedValue(mockResponse as any);

      const result = await controller.findOne(mockResponse.supermarketId);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('update', () => {
    it('should update and return supermarket', async () => {
      const updated = { ...mockResponse, name: 'Lotus' };
      service.update.mockResolvedValue(updated as any);

      const result = await controller.update(mockResponse.supermarketId, { name: 'Lotus' }, {} as any);
      expect(result.name).toBe('Lotus');
    });
  });

  describe('remove', () => {
    it('should delete a supermarket when user is admin', async () => {
      service.delete.mockResolvedValue(undefined);
      const mockRes = { status: jest.fn().mockReturnThis() } as any;

      await controller.remove(mockResponse.supermarketId, { userId: '1', role: 'admin' }, {} as any, mockRes);
      expect(service.delete).toHaveBeenCalledWith(mockResponse.supermarketId);
    });
  });
});
