import { Test, TestingModule } from '@nestjs/testing';
import { JobsController } from './jobs.controller';
import { JobsService } from '../services/jobs.service';

describe('JobsController', () => {
  let controller: JobsController;
  let service: jest.Mocked<JobsService>;

  const runId = '550e8400-e29b-41d4-a716-446655440001';

  const mockResponseDto = {
    jobRunId: runId,
    userId: '550e8400-e29b-41d4-a716-446655440002',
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
    createdAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [JobsController],
      providers: [
        {
          provide: JobsService,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<JobsController>(JobsController);
    service = module.get(JobsService) as jest.Mocked<JobsService>;
  });

  // ─── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return paginated job runs', async () => {
      const paged = { data: [mockResponseDto], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paged as any);

      const result = await controller.findAll();

      expect(result).toEqual(paged);
      expect(service.findAll).toHaveBeenCalledWith({
        status: undefined,
        jobType: undefined,
        triggerType: undefined,
        page: 1,
        limit: 20,
      });
    });

    it('should parse query params to integers', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 2, limit: 10 } as any);

      await controller.findAll(undefined, undefined, undefined, '2', '10');

      expect(service.findAll).toHaveBeenCalledWith({
        status: undefined,
        jobType: undefined,
        triggerType: undefined,
        page: 2,
        limit: 10,
      });
    });

    it('should pass filter params to service', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 } as any);

      await controller.findAll('failed', 'ingestion', 'manual');

      expect(service.findAll).toHaveBeenCalledWith({
        status: 'failed',
        jobType: 'ingestion',
        triggerType: 'manual',
        page: 1,
        limit: 20,
      });
    });
  });

  // ─── findOne ───────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('should return a single job run', async () => {
      service.findById.mockResolvedValue(mockResponseDto as any);

      const result = await controller.findOne(runId);

      expect(result).toEqual(mockResponseDto);
      expect(service.findById).toHaveBeenCalledWith(runId);
    });
  });
});
