import { Test, TestingModule } from '@nestjs/testing';
import { PriceHistoriesController } from '../controllers/price-histories.controller';
import { PriceHistoriesService } from '../services/price-histories.service';
import { Reflector } from '@nestjs/core';
import { PriceSource } from '@valuetrack/shared-types';

describe('PriceHistoriesController', () => {
  let controller: PriceHistoriesController;
  let service: jest.Mocked<PriceHistoriesService>;

  const mockResponse = {
    priceHistoryId: '550e8400-e29b-41d4-a716-446655440200',
    productListingId: '550e8400-e29b-41d4-a716-446655440020',
    price: '12.50',
    unitPrice: null,
    unitPriceUnit: null,
    currency: 'MYR',
    observedAt: new Date('2026-03-01T10:00:00Z'),
    source: PriceSource.SCRAPE,
    sourceBatchId: 'batch-001',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PriceHistoriesController],
      providers: [
        {
          provide: PriceHistoriesService,
          useValue: {
            create: jest.fn(),
            createBatch: jest.fn(),
            findById: jest.fn(),
            findByListingId: jest.fn(),
            findByListingIdAndDateRange: jest.fn(),
            findAll: jest.fn(),
            delete: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<PriceHistoriesController>(PriceHistoriesController);
    service = module.get(PriceHistoriesService) as jest.Mocked<PriceHistoriesService>;
  });

  describe('create', () => {
    it('should create a price history record', async () => {
      service.create.mockResolvedValue(mockResponse as any);

      const result = await controller.create({
        productListingId: mockResponse.productListingId,
        price: 12.5,
        observedAt: '2026-03-01T10:00:00Z',
        source: PriceSource.SCRAPE,
        sourceBatchId: 'batch-001',
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('createBatch', () => {
    it('should create multiple price history records', async () => {
      service.createBatch.mockResolvedValue([mockResponse as any]);

      const result = await controller.createBatch({
        items: [
          {
            productListingId: mockResponse.productListingId,
            price: 12.5,
            observedAt: '2026-03-01T10:00:00Z',
            source: PriceSource.SCRAPE,
          },
        ],
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('findAll', () => {
    it('should return paginated price histories', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20');
      expect(result).toEqual(paginated);
    });

    it('should filter by productListingId', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findByListingId.mockResolvedValue(paginated as any);

      const result = await controller.findAll('1', '20', mockResponse.productListingId);
      expect(service.findByListingId).toHaveBeenCalledWith(mockResponse.productListingId, 1, 20);
      expect(result).toEqual(paginated);
    });

    it('should filter by productListingId and date range', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findByListingIdAndDateRange.mockResolvedValue(paginated as any);

      const result = await controller.findAll(
        '1',
        '20',
        mockResponse.productListingId,
        '2026-03-01',
        '2026-03-31',
      );
      expect(service.findByListingIdAndDateRange).toHaveBeenCalledWith(
        mockResponse.productListingId,
        '2026-03-01',
        '2026-03-31',
        1,
        20,
      );
      expect(result).toEqual(paginated);
    });
  });

  describe('findOne', () => {
    it('should return a price history by id', async () => {
      service.findById.mockResolvedValue(mockResponse as any);

      const result = await controller.findOne(mockResponse.priceHistoryId);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('remove', () => {
    it('should delete a price history record', async () => {
      service.delete.mockResolvedValue(undefined);

      await controller.remove(mockResponse.priceHistoryId, {} as any);
      expect(service.delete).toHaveBeenCalledWith(mockResponse.priceHistoryId);
    });
  });
});
