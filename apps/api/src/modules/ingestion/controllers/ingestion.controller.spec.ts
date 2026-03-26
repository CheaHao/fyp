import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { NotFoundException } from '@nestjs/common';
import { IngestionController } from './ingestion.controller';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { IngestionService, ProductSeedingService } from '../services';

describe('IngestionController', () => {
  let controller: IngestionController;
  let ingestionService: jest.Mocked<IngestionService>;
  let jobsService: jest.Mocked<JobsService>;
  let stopRequestsService: jest.Mocked<JobStopRequestsService>;
  let mockQueue: {
    add: jest.Mock;
    getJobs: jest.Mock;
  };

  beforeEach(async () => {
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-123' }),
      getJobs: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [IngestionController],
      providers: [
        {
          provide: IngestionService,
          useValue: {
            getRegisteredAdapters: jest.fn(),
            getAdapterMap: jest.fn(),
          },
        },
        {
          provide: ProductSeedingService,
          useValue: {
            seedAll: jest.fn(),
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
          provide: getQueueToken(QueueName.INGESTION),
          useValue: mockQueue,
        },
      ],
    }).compile();

    controller = module.get<IngestionController>(IngestionController);
    ingestionService = module.get(IngestionService);
    jobsService = module.get(JobsService);
    stopRequestsService = module.get(JobStopRequestsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('triggerIngestion', () => {
    it('should queue an ingestion job for a specific supermarket', async () => {
      const result = await controller.triggerIngestion(
        {
          supermarketId: 'sm-1',
        },
        'user-1',
      );

      expect(jobsService.createRun).toHaveBeenCalled();
      expect(mockQueue.add).toHaveBeenCalledWith(
        'ingestion-manual',
        expect.objectContaining({
          supermarketId: 'sm-1',
          triggerType: 'manual',
        }),
      );
      expect(result).toEqual({
        message: 'Ingestion job queued',
        jobId: 'job-123',
        jobRunId: 'run-1',
        supermarketId: 'sm-1',
      });
    });

    it('should queue an ingestion job for all supermarkets when none specified', async () => {
      const result = await controller.triggerIngestion({}, 'user-1');

      expect(jobsService.createRun).toHaveBeenCalled();
      expect(mockQueue.add).toHaveBeenCalledWith(
        'ingestion-manual',
        expect.objectContaining({
          supermarketId: undefined,
          triggerType: 'manual',
        }),
      );
      expect(result).toEqual({
        message: 'Ingestion job queued',
        jobId: 'job-123',
        jobRunId: 'run-1',
        supermarketId: 'all',
      });
    });
  });

  describe('getAdapters', () => {
    it('should return registered adapters', () => {
      ingestionService.getRegisteredAdapters.mockReturnValue([
        { name: 'jaya-grocer', supermarketId: 'sm-1' },
      ]);

      const result = controller.getAdapters();

      expect(result).toEqual({
        adapters: [{ name: 'jaya-grocer', supermarketId: 'sm-1' }],
      });
    });
  });

  describe('stopIngestion', () => {
    it('should request stop for active ingestion jobs', async () => {
      mockQueue.getJobs.mockResolvedValue([{ id: 'job-123' }]);

      const result = await controller.stopIngestion();

      expect(stopRequestsService.requestStop).toHaveBeenCalledWith(QueueName.INGESTION, 'job-123');
      expect(result).toEqual({
        message: 'Stop requested for ingestion job',
        jobIds: ['job-123'],
      });
    });

    it('should throw when no ingestion job is running', async () => {
      mockQueue.getJobs.mockResolvedValue([]);

      await expect(controller.stopIngestion()).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
