import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { OpendosmImportProcessor } from './opendosm-import.processor';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { ImportsService } from '@modules/imports/services';
import { PricecatcherMatchingService } from '@modules/imports/services/pricecatcher-matching.service';
import { PricecatcherPriceImportService } from '@modules/imports/services/pricecatcher-price-import.service';

describe('OpendosmImportProcessor', () => {
  let processor: OpendosmImportProcessor;
  let jobsService: jest.Mocked<JobsService>;
  let jobStopRequestsService: jest.Mocked<JobStopRequestsService>;
  let jobLoggerService: jest.Mocked<JobLoggerService>;
  let importsService: jest.Mocked<ImportsService>;
  let matchingService: jest.Mocked<PricecatcherMatchingService>;
  let priceImportService: jest.Mocked<PricecatcherPriceImportService>;

  const importId = '550e8400-e29b-41d4-a716-446655440010';

  const mockJob = {
    id: 'job-456',
    name: 'opendosm-pricecatcher',
    queueName: 'import',
    attemptsMade: 0,
    processedOn: 1000,
    finishedOn: 5000,
    data: { importId, userId: 'user-1', triggerType: 'manual' },
  } as unknown as Job<{ importId: string }>;

  beforeEach(() => {
    jobsService = {
      stopStaleRuns: jest.fn().mockResolvedValue(0),
      createRun: jest.fn().mockResolvedValue({ jobRunId: 'run-1' }),
      completeRun: jest.fn().mockResolvedValue(undefined),
      failRun: jest.fn().mockResolvedValue(undefined),
      stopRun: jest.fn().mockResolvedValue(undefined),
    } as any;

    jobStopRequestsService = {
      clearStopRequest: jest.fn().mockResolvedValue(undefined),
    } as any;

    importsService = {
      processImportJob: jest.fn().mockResolvedValue(undefined),
    } as any;

    jobLoggerService = {
      log: jest.fn(),
      flush: jest.fn().mockResolvedValue(undefined),
      findByJobRunId: jest.fn().mockResolvedValue([]),
    } as any;

    matchingService = {
      matchAll: jest.fn().mockResolvedValue(undefined),
    } as any;

    priceImportService = {
      importFromUploads: jest.fn().mockResolvedValue(undefined),
    } as any;

    processor = new OpendosmImportProcessor(
      jobsService,
      jobStopRequestsService,
      jobLoggerService,
      importsService,
      matchingService,
      priceImportService,
    );
  });

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  describe('process', () => {
    it('should call importsService.processImportJob with importId', async () => {
      await processor.process(mockJob);

      expect(importsService.processImportJob).toHaveBeenCalledWith(importId);
    });

    it('should propagate errors from processImportJob', async () => {
      importsService.processImportJob.mockRejectedValue(new Error('Parse failed'));

      await expect(processor.process(mockJob)).rejects.toThrow('Parse failed');
    });
  });

  describe('getJobType', () => {
    it('should return import', () => {
      // Access protected method via bracket notation
      expect((processor as any).getJobType()).toBe('import');
    });
  });

  describe('lifecycle hooks (inherited)', () => {
    it('should create a job_runs record on active', async () => {
      await processor.onActive(mockJob as unknown as Job);

      expect(jobsService.createRun).toHaveBeenCalledWith(
        expect.objectContaining({
          jobName: 'opendosm-pricecatcher',
          jobType: 'import',
          triggerType: 'manual',
          queueName: 'import',
        }),
      );
    });

    it('should call completeRun on completed', async () => {
      await processor.onActive(mockJob as unknown as Job);
      await processor.onCompleted(mockJob as unknown as Job);

      expect(jobsService.completeRun).toHaveBeenCalledWith('run-1', expect.any(Number));
    });

    it('should call failRun on failure', async () => {
      const error = new Error('Import crashed');
      await processor.onActive(mockJob as unknown as Job);
      await processor.onFailed(mockJob as unknown as Job, error);

      expect(jobsService.failRun).toHaveBeenCalledWith('run-1', error, expect.any(Number));
    });
  });
});
