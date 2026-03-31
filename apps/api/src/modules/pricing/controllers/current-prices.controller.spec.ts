import { Test, TestingModule } from '@nestjs/testing';
import { CurrentPricesController } from '../controllers/current-prices.controller';
import { CurrentPricesService } from '../services/current-prices.service';
import { Reflector } from '@nestjs/core';

describe('CurrentPricesController', () => {
  let controller: CurrentPricesController;
  let service: jest.Mocked<CurrentPricesService>;

  const mockResponse = {
    currentPriceId: '550e8400-e29b-41d4-a716-446655440100',
    productListingId: '550e8400-e29b-41d4-a716-446655440020',
    price: '12.50',
    unitPrice: '12.5000',
    unitPriceUnit: 'kg',
    currency: 'MYR',
    observedAt: new Date('2026-03-01T10:00:00Z'),
    updatedAt: new Date('2026-03-01T10:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CurrentPricesController],
      providers: [
        {
          provide: CurrentPricesService,
          useValue: {
            upsert: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            findByListingId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<CurrentPricesController>(CurrentPricesController);
    service = module.get(CurrentPricesService) as jest.Mocked<CurrentPricesService>;
  });

  describe('upsert', () => {
    it('should upsert a current price', async () => {
      service.upsert.mockResolvedValue(mockResponse as any);

      const result = await controller.upsert({
        productListingId: mockResponse.productListingId,
        price: 12.5,
        observedAt: '2026-03-01T10:00:00Z',
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findAll', () => {
    it('should return paginated current prices', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20');
      expect(result).toEqual(paginated);
    });

    it('should use default pagination', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paginated as any);

      await controller.findAll();
      expect(service.findAll).toHaveBeenCalledWith(1, 20);
    });
  });

  describe('findOne', () => {
    it('should return a current price by id', async () => {
      service.findById.mockResolvedValue(mockResponse as any);

      const result = await controller.findOne(mockResponse.currentPriceId);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findByListing', () => {
    it('should return a current price by listing id', async () => {
      service.findByListingId.mockResolvedValue(mockResponse as any);

      const result = await controller.findByListing(mockResponse.productListingId);
      expect(result).toEqual(mockResponse);
      expect(service.findByListingId).toHaveBeenCalledWith(mockResponse.productListingId);
    });
  });

  describe('update', () => {
    it('should update a current price', async () => {
      const updated = { ...mockResponse, price: '15.00' };
      service.update.mockResolvedValue(updated as any);

      const result = await controller.update(mockResponse.currentPriceId, {
        price: 15,
      });
      expect(result.price).toBe('15.00');
    });
  });

  describe('remove', () => {
    it('should delete a current price', async () => {
      service.delete.mockResolvedValue(undefined);

      await controller.remove(mockResponse.currentPriceId, {} as any);
      expect(service.delete).toHaveBeenCalledWith(mockResponse.currentPriceId);
    });
  });
});
