import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PricePredictionsController } from '../controllers/price-predictions.controller';
import { PricePredictionsService } from '../services/price-predictions.service';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { ApprovalsService } from '@modules/approvals/services';
import { AuditService } from '@modules/audit/services';
import { QueueName } from '@valuetrack/shared-types';

describe('PricePredictionsController', () => {
  let controller: PricePredictionsController;
  let service: jest.Mocked<PricePredictionsService>;
  let stopRequestsService: jest.Mocked<JobStopRequestsService>;
  let mockQueue: {
    add: jest.Mock;
    getJobs: jest.Mock;
  };

  const mockResponse = {
    pricePredictionId: '550e8400-e29b-41d4-a716-446655440300',
    productId: '550e8400-e29b-41d4-a716-446655440010',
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
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
      getJobs: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PricePredictionsController],
      providers: [
        {
          provide: PricePredictionsService,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByProductId: jest.fn(),
            findLatestByProductId: jest.fn(),
            findByProductIdAndHorizon: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: JobStopRequestsService,
          useValue: {
            requestStop: jest.fn(),
          },
        },
        {
          provide: JobsService,
          useValue: {
            createRun: jest.fn().mockResolvedValue({ jobRunId: 'run-1' }),
            updateRunBullmqJobId: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ApprovalsService,
          useValue: {
            createRequest: jest.fn().mockResolvedValue({ requestId: 'req-1' }),
          },
        },
        {
          provide: getQueueToken(QueueName.FORECAST),
          useValue: mockQueue,
        },
        {
          provide: AuditService,
          useValue: { log: jest.fn() },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<PricePredictionsController>(PricePredictionsController);
    service = module.get(PricePredictionsService) as jest.Mocked<PricePredictionsService>;
    stopRequestsService = module.get(JobStopRequestsService);
  });

  describe('create', () => {
    it('should create a price prediction', async () => {
      service.create.mockResolvedValue(mockResponse as any);

      const result = await controller.create({
        productId: mockResponse.productId,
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
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findOne', () => {
    it('should return a prediction by id', async () => {
      service.findById.mockResolvedValue(mockResponse as any);

      const result = await controller.findOne(mockResponse.pricePredictionId);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findByProduct', () => {
    it('should return paginated predictions for a product', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findByProductId.mockResolvedValue(paginated as any);

      const result = await controller.findByProduct(mockResponse.productId, '1', '20');
      expect(result).toEqual(paginated);
    });

    it('should use default pagination', async () => {
      const paginated = { data: [mockResponse], total: 1, page: 1, limit: 20 };
      service.findByProductId.mockResolvedValue(paginated as any);

      await controller.findByProduct(mockResponse.productId);
      expect(service.findByProductId).toHaveBeenCalledWith(mockResponse.productId, 1, 20);
    });
  });

  describe('findLatestByProduct', () => {
    it('should return the latest prediction for a product', async () => {
      service.findLatestByProductId.mockResolvedValue(mockResponse as any);

      const result = await controller.findLatestByProduct(mockResponse.productId);
      expect(result).toEqual(mockResponse);
    });
  });

  describe('findByProductAndHorizon', () => {
    it('should return predictions for product and horizon', async () => {
      service.findByProductIdAndHorizon.mockResolvedValue([mockResponse as any]);

      const result = await controller.findByProductAndHorizon(mockResponse.productId, 7);
      expect(result).toHaveLength(1);
    });
  });

  describe('remove', () => {
    it('should delete a prediction', async () => {
      service.delete.mockResolvedValue(undefined);

      await controller.remove(mockResponse.pricePredictionId);
      expect(service.delete).toHaveBeenCalledWith(mockResponse.pricePredictionId);
    });
  });

  describe('stopForecast', () => {
    it('should request stop for active forecast jobs', async () => {
      mockQueue.getJobs.mockResolvedValue([{ id: 'job-1' }]);

      const result = await controller.stopForecast();

      expect(stopRequestsService.requestStop).toHaveBeenCalledWith(QueueName.FORECAST, 'job-1');
      expect(result).toEqual({
        message: 'Stop requested for forecast job',
        jobIds: ['job-1'],
      });
    });

    it('should throw when no forecast job is running', async () => {
      mockQueue.getJobs.mockResolvedValue([]);

      await expect(controller.stopForecast()).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
