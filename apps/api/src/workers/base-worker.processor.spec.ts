import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { BaseWorkerProcessor } from './base-worker.processor';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { StopRequestedError } from './errors/stop-requested.error';

// ─── Concrete test implementation ───────────────────────────────────────────

class TestProcessor extends BaseWorkerProcessor {
  protected readonly logger = new Logger('TestProcessor');

  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    jobLoggerService: JobLoggerService,
  ) {
    super(jobsService, jobStopRequestsService, jobLoggerService);
  }

  protected getJobType(): string {
    return 'import';
  }

  async process(job: Job): Promise<void> {
    // no-op for testing
  }
}

describe('BaseWorkerProcessor', () => {
  let processor: TestProcessor;
  let jobsService: jest.Mocked<JobsService>;
  let jobStopRequestsService: jest.Mocked<JobStopRequestsService>;
  let jobLoggerService: jest.Mocked<JobLoggerService>;

  const jobRunId = '550e8400-e29b-41d4-a716-446655440001';
  const userId = '550e8400-e29b-41d4-a716-446655440002';

  const mockJob = {
    id: 'job-123',
    name: 'test-job',
    queueName: 'import',
    attemptsMade: 0,
    processedOn: 1000,
    finishedOn: 2000,
    data: { triggerType: 'manual', userId },
  } as unknown as Job;

  beforeEach(() => {
    jobsService = {
      stopStaleRuns: jest.fn().mockResolvedValue(0),
      createRun: jest.fn().mockResolvedValue({ jobRunId }),
      completeRun: jest.fn().mockResolvedValue(undefined),
      failRun: jest.fn().mockResolvedValue(undefined),
      stopRun: jest.fn().mockResolvedValue(undefined),
    } as any;

    jobStopRequestsService = {
      clearStopRequest: jest.fn().mockResolvedValue(undefined),
    } as any;

    jobLoggerService = {
      log: jest.fn().mockResolvedValue(undefined),
      flush: jest.fn().mockResolvedValue(undefined),
      findByJobRunId: jest.fn().mockResolvedValue([]),
    } as any;

    processor = new TestProcessor(jobsService, jobStopRequestsService, jobLoggerService);
  });

  // ─── onActive ───────────────────────────────────────────────────────────

  describe('onActive', () => {
    it('should create a job_runs record', async () => {
      await processor.onActive(mockJob);

      expect(jobsService.createRun).toHaveBeenCalledWith(
        expect.objectContaining({
          jobName: 'test-job',
          jobType: 'import',
          triggerType: 'manual',
          queueName: 'import',
          attemptNumber: 1,
          status: 'running',
          userId,
        }),
      );
    });

    it('should default triggerType to scheduled when not in job data', async () => {
      const job = { ...mockJob, data: {} } as unknown as Job;

      await processor.onActive(job);

      expect(jobsService.createRun).toHaveBeenCalledWith(
        expect.objectContaining({ triggerType: 'scheduled' }),
      );
    });

    it('should not throw when createRun fails', async () => {
      jobsService.createRun.mockRejectedValue(new Error('DB down'));

      await expect(processor.onActive(mockJob)).resolves.not.toThrow();
    });
  });

  // ─── onCompleted ────────────────────────────────────────────────────────

  describe('onCompleted', () => {
    it('should call completeRun with correct duration', async () => {
      await processor.onActive(mockJob);
      await processor.onCompleted(mockJob);

      expect(jobsService.completeRun).toHaveBeenCalledWith(jobRunId, 1000);
      expect(jobStopRequestsService.clearStopRequest).toHaveBeenCalledWith('import', 'job-123');
    });

    it('should handle missing run ID gracefully', async () => {
      // Don't call onActive first — no run ID stored
      await expect(processor.onCompleted(mockJob)).resolves.not.toThrow();
      expect(jobsService.completeRun).not.toHaveBeenCalled();
    });

    it('should calculate 0ms duration when timestamps are missing', async () => {
      const job = { ...mockJob, processedOn: undefined, finishedOn: undefined } as unknown as Job;

      await processor.onActive(job);
      await processor.onCompleted(job);

      expect(jobsService.completeRun).toHaveBeenCalledWith(jobRunId, 0);
    });

    it('should not throw when completeRun fails', async () => {
      jobsService.completeRun.mockRejectedValue(new Error('DB down'));

      await processor.onActive(mockJob);
      await expect(processor.onCompleted(mockJob)).resolves.not.toThrow();
    });
  });

  // ─── onFailed ───────────────────────────────────────────────────────────

  describe('onFailed', () => {
    it('should call failRun with error and duration', async () => {
      const error = new Error('Something went wrong');

      await processor.onActive(mockJob);
      await processor.onFailed(mockJob, error);

      expect(jobsService.failRun).toHaveBeenCalledWith(jobRunId, error, 1000);
      expect(jobStopRequestsService.clearStopRequest).toHaveBeenCalledWith('import', 'job-123');
    });

    it('should mark stopped jobs as stopped instead of failed', async () => {
      const error = new StopRequestedError('Stopped by admin');

      await processor.onActive(mockJob);
      await processor.onFailed(mockJob, error);

      expect(jobsService.stopRun).toHaveBeenCalledWith(jobRunId, 1000, 'Stopped by admin');
      expect(jobsService.failRun).not.toHaveBeenCalled();
    });

    it('should handle missing run ID gracefully', async () => {
      const error = new Error('Something went wrong');

      await expect(processor.onFailed(mockJob, error)).resolves.not.toThrow();
      expect(jobsService.failRun).not.toHaveBeenCalled();
    });

    it('should not throw when failRun fails', async () => {
      jobsService.failRun.mockRejectedValue(new Error('DB down'));
      const error = new Error('Job error');

      await processor.onActive(mockJob);
      await expect(processor.onFailed(mockJob, error)).resolves.not.toThrow();
    });
  });

  // ─── Cleanup ────────────────────────────────────────────────────────────

  describe('run ID cleanup', () => {
    it('should clean up run ID after completion', async () => {
      await processor.onActive(mockJob);
      await processor.onCompleted(mockJob);

      // Second completion should not call completeRun again
      await processor.onCompleted(mockJob);

      expect(jobsService.completeRun).toHaveBeenCalledTimes(1);
    });

    it('should clean up run ID after failure', async () => {
      const error = new Error('fail');

      await processor.onActive(mockJob);
      await processor.onFailed(mockJob, error);

      // Second failure should not call failRun again
      await processor.onFailed(mockJob, error);

      expect(jobsService.failRun).toHaveBeenCalledTimes(1);
    });
  });
});
