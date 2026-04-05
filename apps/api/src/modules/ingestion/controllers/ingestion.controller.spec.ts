import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IngestionController } from './ingestion.controller';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { ApprovalsService } from '@modules/approvals/services';
import { AuditService } from '@modules/audit/services';
import { IngestionService, ProductSeedingService } from '../services';

describe('IngestionController', () => {
  let controller: IngestionController;
  let ingestionService: jest.Mocked<IngestionService>;
  let jobsService: jest.Mocked<JobsService>;
  let stopRequestsService: jest.Mocked<JobStopRequestsService>;
  let approvalsService: jest.Mocked<ApprovalsService>;
  let mockQueue: {
    add: jest.Mock;
    getJobs: jest.Mock;
  };
  let mockRes: { status: jest.Mock };

  beforeEach(async () => {
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-123' }),
      getJobs: jest.fn(),
    };
    mockRes = { status: jest.fn() };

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
          provide: ApprovalsService,
          useValue: {
            createRequest: jest.fn().mockResolvedValue({ requestId: 'req-1' }),
          },
        },
        {
          provide: getQueueToken(QueueName.INGESTION),
          useValue: mockQueue,
        },
        {
          provide: AuditService,
          useValue: { log: jest.fn() },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<IngestionController>(IngestionController);
    ingestionService = module.get(IngestionService);
    jobsService = module.get(JobsService);
    stopRequestsService = module.get(JobStopRequestsService);
    approvalsService = module.get(ApprovalsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('triggerIngestion', () => {
    it('should queue an ingestion job for a specific supermarket (manager)', async () => {
      const result = await controller.triggerIngestion(
        {
          supermarketId: 'sm-1',
        },
        { userId: 'user-1', role: 'manager' },
        mockRes as any,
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

    it('should queue an ingestion job for all supermarkets when none specified (manager)', async () => {
      const result = await controller.triggerIngestion(
        {},
        { userId: 'user-1', role: 'manager' },
        mockRes as any,
      );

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

    it('should create approval request for staff', async () => {
      const result = await controller.triggerIngestion(
        { supermarketId: 'sm-1' },
        { userId: 'staff-1', role: 'staff' },
        mockRes as any,
      );

      expect(approvalsService.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          requestType: 'trigger_ingestion',
          requestedBy: 'staff-1',
        }),
      );
      expect(mockRes.status).toHaveBeenCalledWith(202);
      expect(result).toEqual({
        message: 'Approval request created. A manager will review your request.',
        requestId: 'req-1',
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
