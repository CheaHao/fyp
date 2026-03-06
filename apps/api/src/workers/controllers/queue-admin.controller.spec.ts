import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { QueueAdminController } from './queue-admin.controller';
import { QueueName } from '@valuetrack/shared-types';

describe('QueueAdminController', () => {
  let controller: QueueAdminController;

  const mockCounts = {
    waiting: 5,
    active: 2,
    completed: 100,
    failed: 3,
    delayed: 1,
  };

  const createMockQueue = (name: string) => ({
    name,
    getJobCounts: jest.fn().mockResolvedValue({ ...mockCounts }),
  });

  const mockImportQueue = createMockQueue(QueueName.IMPORT);
  const mockIngestionQueue = createMockQueue(QueueName.INGESTION);
  const mockAlertQueue = createMockQueue(QueueName.ALERT);
  const mockForecastQueue = createMockQueue(QueueName.FORECAST);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [QueueAdminController],
      providers: [
        { provide: getQueueToken(QueueName.IMPORT), useValue: mockImportQueue },
        { provide: getQueueToken(QueueName.INGESTION), useValue: mockIngestionQueue },
        { provide: getQueueToken(QueueName.ALERT), useValue: mockAlertQueue },
        { provide: getQueueToken(QueueName.FORECAST), useValue: mockForecastQueue },
      ],
    }).compile();

    controller = module.get<QueueAdminController>(QueueAdminController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getStats', () => {
    it('should return stats for all 4 queues', async () => {
      const result = await controller.getStats();

      expect(result.queues).toHaveLength(4);
      expect(result.queues.map((q) => q.name)).toEqual([
        QueueName.IMPORT,
        QueueName.INGESTION,
        QueueName.ALERT,
        QueueName.FORECAST,
      ]);
    });

    it('should return correct counts for each queue', async () => {
      const result = await controller.getStats();

      for (const queue of result.queues) {
        expect(queue.waiting).toBe(5);
        expect(queue.active).toBe(2);
        expect(queue.completed).toBe(100);
        expect(queue.failed).toBe(3);
        expect(queue.delayed).toBe(1);
      }
    });

    it('should call getJobCounts on each queue', async () => {
      await controller.getStats();

      expect(mockImportQueue.getJobCounts).toHaveBeenCalledWith(
        'waiting',
        'active',
        'completed',
        'failed',
        'delayed',
      );
      expect(mockIngestionQueue.getJobCounts).toHaveBeenCalled();
      expect(mockAlertQueue.getJobCounts).toHaveBeenCalled();
      expect(mockForecastQueue.getJobCounts).toHaveBeenCalled();
    });

    it('should default missing counts to 0', async () => {
      mockImportQueue.getJobCounts.mockResolvedValue({});

      const result = await controller.getStats();

      const importStats = result.queues.find((q) => q.name === QueueName.IMPORT);
      expect(importStats!.waiting).toBe(0);
      expect(importStats!.active).toBe(0);
      expect(importStats!.completed).toBe(0);
      expect(importStats!.failed).toBe(0);
      expect(importStats!.delayed).toBe(0);
    });
  });
});
