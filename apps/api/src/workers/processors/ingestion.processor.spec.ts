import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { IngestionProcessor } from './ingestion.processor';
import { JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { IngestionService } from '@modules/ingestion/services';

describe('IngestionProcessor', () => {
  let processor: IngestionProcessor;
  let ingestionService: jest.Mocked<IngestionService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IngestionProcessor,
        {
          provide: JobsService,
          useValue: {
            stopStaleRuns: jest.fn(),
            createRun: jest.fn(),
            completeRun: jest.fn(),
            failRun: jest.fn(),
            stopRun: jest.fn(),
          },
        },
        {
          provide: JobStopRequestsService,
          useValue: {
            isStopRequested: jest.fn().mockResolvedValue(false),
            clearStopRequest: jest.fn(),
          },
        },
        {
          provide: IngestionService,
          useValue: {
            runIngestion: jest.fn(),
          },
        },
      ],
    }).compile();

    processor = module.get<IngestionProcessor>(IngestionProcessor);
    ingestionService = module.get(IngestionService);
  });

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  it('should delegate to ingestionService.runIngestion', async () => {
    ingestionService.runIngestion.mockResolvedValue([
      {
        supermarketId: 'sm-1',
        adapterName: 'test',
        totalScraped: 10,
        pricesUpdated: 8,
        pricesSkippedDedup: 1,
        discoveredNew: 1,
        errors: [],
        durationMs: 500,
      },
    ]);

    const job = {
      id: 'job-1',
      data: { supermarketId: 'sm-1' },
      name: 'ingestion-manual',
    } as unknown as Job;

    await processor.process(job);

    expect(ingestionService.runIngestion).toHaveBeenCalledWith(
      'sm-1',
      expect.objectContaining({
        assertCanContinue: expect.any(Function),
      }),
    );
  });

  it('should run all adapters when supermarketId is undefined', async () => {
    ingestionService.runIngestion.mockResolvedValue([]);

    const job = {
      id: 'job-2',
      data: {},
      name: 'ingestion-scheduled',
    } as unknown as Job;

    await processor.process(job);

    expect(ingestionService.runIngestion).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({
        assertCanContinue: expect.any(Function),
      }),
    );
  });

  it('should return "ingestion" as job type', () => {
    expect(processor['getJobType']()).toBe('ingestion');
  });
});
