import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from '../services';

describe('IngestionController', () => {
  let controller: IngestionController;
  let ingestionService: jest.Mocked<IngestionService>;
  let mockQueue: {
    add: jest.Mock;
  };

  beforeEach(async () => {
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-123' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [IngestionController],
      providers: [
        {
          provide: IngestionService,
          useValue: {
            getRegisteredAdapters: jest.fn(),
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
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('triggerIngestion', () => {
    it('should queue an ingestion job for a specific supermarket', async () => {
      const result = await controller.triggerIngestion({
        supermarketId: 'sm-1',
      });

      expect(mockQueue.add).toHaveBeenCalledWith('ingestion-manual', {
        supermarketId: 'sm-1',
        triggerType: 'manual',
      });
      expect(result).toEqual({
        message: 'Ingestion job queued',
        jobId: 'job-123',
        supermarketId: 'sm-1',
      });
    });

    it('should queue an ingestion job for all supermarkets when none specified', async () => {
      const result = await controller.triggerIngestion({});

      expect(mockQueue.add).toHaveBeenCalledWith('ingestion-manual', {
        supermarketId: undefined,
        triggerType: 'manual',
      });
      expect(result).toEqual({
        message: 'Ingestion job queued',
        jobId: 'job-123',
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
});
