import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { JobRunsRepository } from '../repositories/job-runs.repository';

describe('JobsService', () => {
  let service: JobsService;
  let repo: jest.Mocked<JobRunsRepository>;

  const runId = '550e8400-e29b-41d4-a716-446655440001';
  const userId = '550e8400-e29b-41d4-a716-446655440002';

  const mockRun = {
    jobRunId: runId,
    userId,
    jobName: 'ingest-opendosm',
    jobType: 'ingestion',
    triggerType: 'scheduled',
    queueName: 'ingestion',
    attemptNumber: 1,
    status: 'completed',
    startedAt: new Date('2026-01-01T00:00:00Z'),
    finishedAt: new Date('2026-01-01T00:05:00Z'),
    durationMs: 300000,
    errorSummary: null,
    errorStack: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobsService,
        {
          provide: JobRunsRepository,
          useValue: {
            findById: jest.fn(),
            findAll: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<JobsService>(JobsService);
    repo = module.get(JobRunsRepository) as jest.Mocked<JobRunsRepository>;
  });

  // ─── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return paginated job runs', async () => {
      repo.findAll.mockResolvedValue({ data: [mockRun as any], total: 1 });

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.data[0].jobRunId).toBe(runId);
    });

    it('should pass filter options to repository', async () => {
      repo.findAll.mockResolvedValue({ data: [], total: 0 });

      await service.findAll({ status: 'failed', jobType: 'ingestion', triggerType: 'manual' });

      expect(repo.findAll).toHaveBeenCalledWith({
        status: 'failed',
        jobType: 'ingestion',
        triggerType: 'manual',
      });
    });

    it('should default page to 1 and limit to 20', async () => {
      repo.findAll.mockResolvedValue({ data: [], total: 0 });

      const result = await service.findAll();

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should not include errorStack in response DTOs', async () => {
      repo.findAll.mockResolvedValue({ data: [mockRun as any], total: 1 });

      const result = await service.findAll();

      expect(result.data[0]).not.toHaveProperty('errorStack');
    });
  });

  // ─── findById ──────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('should return a job run by id', async () => {
      repo.findById.mockResolvedValue(mockRun as any);

      const result = await service.findById(runId);

      expect(result.jobRunId).toBe(runId);
      expect(result.jobName).toBe('ingest-opendosm');
      expect(result.status).toBe('completed');
      expect(repo.findById).toHaveBeenCalledWith(runId);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.findById(runId)).rejects.toThrow(NotFoundException);
    });

    it('should map all fields correctly', async () => {
      repo.findById.mockResolvedValue(mockRun as any);

      const result = await service.findById(runId);

      expect(result).toEqual({
        jobRunId: runId,
        userId,
        jobName: 'ingest-opendosm',
        jobType: 'ingestion',
        triggerType: 'scheduled',
        queueName: 'ingestion',
        attemptNumber: 1,
        status: 'completed',
        startedAt: mockRun.startedAt,
        finishedAt: mockRun.finishedAt,
        durationMs: 300000,
        errorSummary: null,
        createdAt: mockRun.createdAt,
      });
    });
  });

  // ─── createRun ─────────────────────────────────────────────────────────────

  describe('createRun', () => {
    const newRunData = {
      jobName: 'import-csv',
      jobType: 'import',
      triggerType: 'manual',
      queueName: 'import',
      attemptNumber: 1,
      status: 'running' as const,
      startedAt: new Date(),
      userId,
    };

    it('should create a job run and return it', async () => {
      repo.create.mockResolvedValue(mockRun as any);

      const result = await service.createRun(newRunData);

      expect(repo.create).toHaveBeenCalledWith(newRunData);
      expect(result.jobRunId).toBe(runId);
    });
  });

  // ─── completeRun ───────────────────────────────────────────────────────────

  describe('completeRun', () => {
    it('should update the run with completed status and duration', async () => {
      repo.update.mockResolvedValue(mockRun as any);

      await service.completeRun(runId, 5000);

      expect(repo.update).toHaveBeenCalledWith(
        runId,
        expect.objectContaining({
          status: 'completed',
          durationMs: 5000,
        }),
      );
    });
  });

  // ─── failRun ───────────────────────────────────────────────────────────────

  describe('failRun', () => {
    it('should update the run with failed status and error from Error', async () => {
      repo.update.mockResolvedValue(mockRun as any);
      const error = new Error('Something broke');

      await service.failRun(runId, error, 3000);

      expect(repo.update).toHaveBeenCalledWith(
        runId,
        expect.objectContaining({
          status: 'failed',
          durationMs: 3000,
          errorSummary: 'Something broke',
          errorStack: expect.stringContaining('Something broke'),
        }),
      );
    });

    it('should update the run with failed status and error from string', async () => {
      repo.update.mockResolvedValue(mockRun as any);

      await service.failRun(runId, 'Timeout exceeded', 1000);

      expect(repo.update).toHaveBeenCalledWith(
        runId,
        expect.objectContaining({
          status: 'failed',
          durationMs: 1000,
          errorSummary: 'Timeout exceeded',
        }),
      );
    });
  });
});
