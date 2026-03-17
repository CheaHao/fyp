import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PricePredictionsService } from '../services/price-predictions.service';
import { PricePredictionsRepository } from '../repositories/price-predictions.repository';
import { ProductsService } from '../../products/services/products.service';

describe('PricePredictionsService', () => {
  let service: PricePredictionsService;
  let repo: jest.Mocked<PricePredictionsRepository>;
  let productsService: jest.Mocked<ProductsService>;

  const mockProduct = {
    productId: '550e8400-e29b-41d4-a716-446655440010',
    categoryId: '550e8400-e29b-41d4-a716-446655440001',
    brand: 'TestBrand',
    unitLabel: 'kg',
    unitSize: '1',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  const mockPrediction = {
    pricePredictionId: '550e8400-e29b-41d4-a716-446655440300',
    productId: mockProduct.productId,
    horizonDays: 7,
    predictedAt: new Date('2026-03-01T00:00:00Z'),
    targetDate: '2026-03-08',
    yhat: '13.5000',
    yhatLower: '12.0000',
    yhatUpper: '15.0000',
    modelName: 'prophet-v1',
    modelVersion: '1.0.0',
    datasetVersion: 'ds-2026-03-01',
    basePrice: '12.0000',
    pctChange: '12.5000',
    pctChangeLower: '0.0000',
    pctChangeUpper: '25.0000',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PricePredictionsService,
        {
          provide: PricePredictionsRepository,
          useValue: {
            create: jest.fn(),
            createBatch: jest.fn(),
            findById: jest.fn(),
            findByProductId: jest.fn(),
            findLatestByProductId: jest.fn(),
            findByProductIdAndHorizon: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: ProductsService,
          useValue: {
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<PricePredictionsService>(PricePredictionsService);
    repo = module.get(PricePredictionsRepository) as jest.Mocked<PricePredictionsRepository>;
    productsService = module.get(ProductsService) as jest.Mocked<ProductsService>;
  });

  describe('create', () => {
    it('should create a price prediction', async () => {
      productsService.findById.mockResolvedValue(mockProduct as any);
      repo.create.mockResolvedValue(mockPrediction as any);

      const result = await service.create({
        productId: mockProduct.productId,
        horizonDays: 7,
        predictedAt: '2026-03-01T00:00:00Z',
        targetDate: '2026-03-08',
        yhat: 13.5,
        yhatLower: 12.0,
        yhatUpper: 15.0,
        modelName: 'prophet-v1',
        modelVersion: '1.0.0',
        datasetVersion: 'ds-2026-03-01',
        basePrice: 12.0,
        pctChange: 12.5,
        pctChangeLower: 0.0,
        pctChangeUpper: 25.0,
      });

      expect(result.pricePredictionId).toBe(mockPrediction.pricePredictionId);
      expect(result.yhat).toBe('13.5000');
      expect(productsService.findById).toHaveBeenCalledWith(mockProduct.productId);
    });

    it('should throw NotFoundException if product does not exist', async () => {
      productsService.findById.mockRejectedValue(new NotFoundException('not found'));

      await expect(
        service.create({
          productId: 'nonexistent',
          horizonDays: 7,
          predictedAt: '2026-03-01T00:00:00Z',
          targetDate: '2026-03-08',
          yhat: 13.5,
          modelName: 'prophet-v1',
          modelVersion: '1.0.0',
          basePrice: 12.0,
          pctChange: 12.5,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findById', () => {
    it('should return a prediction by id', async () => {
      repo.findById.mockResolvedValue(mockPrediction as any);

      const result = await service.findById(mockPrediction.pricePredictionId);
      expect(result.pricePredictionId).toBe(mockPrediction.pricePredictionId);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.findById('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByProductId', () => {
    it('should return paginated predictions for a product', async () => {
      productsService.findById.mockResolvedValue(mockProduct as any);
      repo.findByProductId.mockResolvedValue({
        data: [mockPrediction as any],
        total: 1,
      });

      const result = await service.findByProductId(mockProduct.productId);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });

    it('should throw NotFoundException if product does not exist', async () => {
      productsService.findById.mockRejectedValue(new NotFoundException('not found'));

      await expect(service.findByProductId('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findLatestByProductId', () => {
    it('should return the latest prediction for a product', async () => {
      productsService.findById.mockResolvedValue(mockProduct as any);
      repo.findLatestByProductId.mockResolvedValue(mockPrediction as any);

      const result = await service.findLatestByProductId(mockProduct.productId);
      expect(result.pricePredictionId).toBe(mockPrediction.pricePredictionId);
    });

    it('should throw NotFoundException if no predictions found', async () => {
      productsService.findById.mockResolvedValue(mockProduct as any);
      repo.findLatestByProductId.mockResolvedValue(undefined);

      await expect(service.findLatestByProductId(mockProduct.productId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByProductIdAndHorizon', () => {
    it('should return predictions for product and horizon', async () => {
      productsService.findById.mockResolvedValue(mockProduct as any);
      repo.findByProductIdAndHorizon.mockResolvedValue([mockPrediction as any]);

      const result = await service.findByProductIdAndHorizon(mockProduct.productId, 7);
      expect(result).toHaveLength(1);
      expect(result[0].horizonDays).toBe(7);
    });
  });

  describe('delete', () => {
    it('should delete a prediction', async () => {
      repo.delete.mockResolvedValue(true);

      await service.delete(mockPrediction.pricePredictionId);
      expect(repo.delete).toHaveBeenCalledWith(mockPrediction.pricePredictionId);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.delete.mockResolvedValue(false);

      await expect(service.delete('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });
});
