import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { ImportsService } from './imports.service';
import { ParquetParserService } from './parquet-parser.service';
import { OpendosmImportsRepository } from '../repositories/opendosm-imports.repository';
import { OpendosmItemsRepository } from '../repositories/opendosm-items.repository';
import { OpendosmPricesRepository } from '../repositories/opendosm-prices.repository';

describe('ImportsService', () => {
  let service: ImportsService;
  let repo: jest.Mocked<OpendosmImportsRepository>;
  let itemsRepo: jest.Mocked<OpendosmItemsRepository>;
  let pricesRepo: jest.Mocked<OpendosmPricesRepository>;
  let parquetParser: jest.Mocked<ParquetParserService>;
  let importQueue: { add: jest.Mock };

  const importId = '550e8400-e29b-41d4-a716-446655440010';
  const userId = '550e8400-e29b-41d4-a716-446655440002';
  const jobRunId = '550e8400-e29b-41d4-a716-446655440001';

  const mockImport = {
    opendosmImportId: importId,
    jobRunId: null,
    userId,
    filePath: '/data/opendosm/cpi-2026-01.csv',
    fileName: 'cpi-2026-01.csv',
    datasetVersion: '2026-01',
    status: 'pending',
    rowsRead: null,
    rowsLoaded: null,
    rowsRejected: null,
    uploadedAt: new Date('2026-01-15T10:00:00Z'),
    startedAt: null,
    finishedAt: null,
    errorSummary: null,
    createdAt: new Date('2026-01-15T10:00:00Z'),
  };

  beforeEach(async () => {
    importQueue = { add: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImportsService,
        {
          provide: OpendosmImportsRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findAll: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: OpendosmItemsRepository,
          useValue: {
            upsertBatch: jest.fn(),
            findByItemCode: jest.fn(),
            findAll: jest.fn(),
          },
        },
        {
          provide: OpendosmPricesRepository,
          useValue: {
            createBatch: jest.fn(),
            deleteByBatchId: jest.fn(),
          },
        },
        {
          provide: ParquetParserService,
          useValue: {
            parseLookupItem: jest.fn(),
            parsePricecatcher: jest.fn(),
          },
        },
        {
          provide: getQueueToken(QueueName.IMPORT),
          useValue: importQueue,
        },
      ],
    }).compile();

    service = module.get<ImportsService>(ImportsService);
    repo = module.get(OpendosmImportsRepository) as jest.Mocked<OpendosmImportsRepository>;
    itemsRepo = module.get(OpendosmItemsRepository) as jest.Mocked<OpendosmItemsRepository>;
    pricesRepo = module.get(OpendosmPricesRepository) as jest.Mocked<OpendosmPricesRepository>;
    parquetParser = module.get(ParquetParserService) as jest.Mocked<ParquetParserService>;
  });

  // ─── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('should create an import record', async () => {
      repo.create.mockResolvedValue(mockImport as any);

      const result = await service.create(userId, {
        filePath: '/data/opendosm/cpi-2026-01.csv',
        fileName: 'cpi-2026-01.csv',
        datasetVersion: '2026-01',
      });

      expect(result.opendosmImportId).toBe(importId);
      expect(result.userId).toBe(userId);
      expect(result.fileName).toBe('cpi-2026-01.csv');
      expect(repo.create).toHaveBeenCalledWith({
        userId,
        filePath: '/data/opendosm/cpi-2026-01.csv',
        fileName: 'cpi-2026-01.csv',
        datasetVersion: '2026-01',
      });
    });

    it('should pass null for optional datasetVersion', async () => {
      repo.create.mockResolvedValue(mockImport as any);

      await service.create(userId, {
        filePath: '/data/opendosm/cpi-2026-01.csv',
        fileName: 'cpi-2026-01.csv',
      });

      expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ datasetVersion: null }));
    });
  });

  // ─── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return paginated imports', async () => {
      repo.findAll.mockResolvedValue({ data: [mockImport as any], total: 1 });

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });

    it('should pass status filter to repository', async () => {
      repo.findAll.mockResolvedValue({ data: [], total: 0 });

      await service.findAll({ status: 'completed' });

      expect(repo.findAll).toHaveBeenCalledWith({ status: 'completed' });
    });

    it('should default page and limit', async () => {
      repo.findAll.mockResolvedValue({ data: [], total: 0 });

      const result = await service.findAll();

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });
  });

  // ─── findById ──────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('should return an import by id', async () => {
      repo.findById.mockResolvedValue(mockImport as any);

      const result = await service.findById(importId);

      expect(result.opendosmImportId).toBe(importId);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.findById(importId)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── update ────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('should update an import record', async () => {
      const updated = { ...mockImport, status: 'completed', rowsRead: 500, rowsLoaded: 498 };
      repo.findById.mockResolvedValue(mockImport as any);
      repo.update.mockResolvedValue(updated as any);

      const result = await service.update(importId, {
        status: 'completed' as any,
        rowsRead: 500,
        rowsLoaded: 498,
      });

      expect(result.status).toBe('completed');
      expect(result.rowsRead).toBe(500);
      expect(result.rowsLoaded).toBe(498);
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.update(importId, { status: 'failed' as any })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should only include defined fields in update', async () => {
      repo.findById.mockResolvedValue(mockImport as any);
      repo.update.mockResolvedValue({ ...mockImport, rowsRead: 100 } as any);

      await service.update(importId, { rowsRead: 100 });

      expect(repo.update).toHaveBeenCalledWith(importId, { rowsRead: 100 });
    });
  });

  // ─── delete ────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('should delete an import record', async () => {
      repo.findById.mockResolvedValue(mockImport as any);
      repo.delete.mockResolvedValue(mockImport as any);

      await expect(service.delete(importId)).resolves.toBeUndefined();
      expect(repo.delete).toHaveBeenCalledWith(importId);
    });

    it('should throw NotFoundException if not found before delete', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.delete(importId)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── response mapping ─────────────────────────────────────────────────────

  describe('response mapping', () => {
    it('should map all 15 fields correctly', async () => {
      repo.findById.mockResolvedValue(mockImport as any);

      const result = await service.findById(importId);

      expect(result).toEqual({
        opendosmImportId: importId,
        jobRunId: null,
        userId,
        filePath: '/data/opendosm/cpi-2026-01.csv',
        fileName: 'cpi-2026-01.csv',
        datasetVersion: '2026-01',
        status: 'pending',
        rowsRead: null,
        rowsLoaded: null,
        rowsRejected: null,
        uploadedAt: mockImport.uploadedAt,
        startedAt: null,
        finishedAt: null,
        errorSummary: null,
        createdAt: mockImport.createdAt,
      });
    });
  });

  // ─── uploadLookupItem ─────────────────────────────────────────────────────

  describe('uploadLookupItem', () => {
    const mockFile = {
      path: '/uploads/opendosm/lookup.parquet',
      originalname: 'lookup_item.parquet',
    } as Express.Multer.File;

    it('should parse parquet and upsert items', async () => {
      parquetParser.parseLookupItem.mockResolvedValue([
        {
          item_code: 1,
          item: 'Beras Tempatan',
          unit: 'kg',
          item_group: 'Beras',
          item_category: 'Makanan',
        },
        {
          item_code: 2,
          item: 'Gula Pasir',
          unit: 'kg',
          item_group: 'Gula',
          item_category: 'Makanan',
        },
      ]);
      itemsRepo.upsertBatch.mockResolvedValue(2);

      const result = await service.uploadLookupItem(userId, mockFile);

      expect(result.itemsUpserted).toBe(2);
      expect(parquetParser.parseLookupItem).toHaveBeenCalledWith(mockFile.path);
      expect(itemsRepo.upsertBatch).toHaveBeenCalledWith([
        {
          itemCode: '1',
          item: 'Beras Tempatan',
          unit: 'kg',
          itemGroup: 'Beras',
          itemCategory: 'Makanan',
        },
        {
          itemCode: '2',
          item: 'Gula Pasir',
          unit: 'kg',
          itemGroup: 'Gula',
          itemCategory: 'Makanan',
        },
      ]);
    });

    it('should handle null optional fields', async () => {
      parquetParser.parseLookupItem.mockResolvedValue([
        {
          item_code: 1,
          item: 'Beras',
          unit: undefined as any,
          item_group: undefined as any,
          item_category: undefined as any,
        },
      ]);
      itemsRepo.upsertBatch.mockResolvedValue(1);

      const result = await service.uploadLookupItem(userId, mockFile);

      expect(result.itemsUpserted).toBe(1);
      expect(itemsRepo.upsertBatch).toHaveBeenCalledWith([
        expect.objectContaining({ unit: null, itemGroup: null, itemCategory: null }),
      ]);
    });
  });

  // ─── uploadPricecatcher ───────────────────────────────────────────────────

  describe('uploadPricecatcher', () => {
    const mockFile = {
      path: '/uploads/opendosm/pricecatcher.parquet',
      originalname: 'pricecatcher_2026-01.parquet',
    } as Express.Multer.File;

    it('should create import record and enqueue job', async () => {
      repo.create.mockResolvedValue(mockImport as any);

      const result = await service.uploadPricecatcher(userId, mockFile, '2026-01');

      expect(result.opendosmImportId).toBe(importId);
      expect(repo.create).toHaveBeenCalledWith({
        userId,
        filePath: mockFile.path,
        fileName: mockFile.originalname,
        datasetVersion: '2026-01',
      });
      expect(importQueue.add).toHaveBeenCalledWith('opendosm-pricecatcher', {
        importId,
        userId,
        triggerType: 'manual',
      });
    });

    it('should pass null datasetVersion when not provided', async () => {
      repo.create.mockResolvedValue(mockImport as any);

      await service.uploadPricecatcher(userId, mockFile);

      expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ datasetVersion: null }));
    });
  });

  // ─── processImportJob ─────────────────────────────────────────────────────

  describe('processImportJob', () => {
    async function* mockBatchGenerator(batches: any[][]) {
      for (const batch of batches) {
        yield batch;
      }
    }

    it('should process batches and update import record', async () => {
      const batch1 = [
        { date: '2026-01-15', premise_code: 1001, item_code: 1, price: 5.5 },
        { date: '2026-01-15', premise_code: 1001, item_code: 2, price: 3.2 },
      ];
      repo.findById.mockResolvedValue(mockImport as any);
      repo.update.mockResolvedValue(mockImport as any);
      parquetParser.parsePricecatcher.mockReturnValue(mockBatchGenerator([batch1]) as any);
      pricesRepo.createBatch.mockResolvedValue(2);

      await service.processImportJob(importId);

      expect(repo.update).toHaveBeenCalledWith(
        importId,
        expect.objectContaining({ status: 'processing' }),
      );
      expect(pricesRepo.createBatch).toHaveBeenCalledWith(
        batch1.map((row) => ({
          itemCode: String(row.item_code),
          date: row.date,
          price: String(row.price),
          sourceBatchId: `pricecatcher-${importId}`,
        })),
      );
      // Final completion update
      expect(repo.update).toHaveBeenCalledWith(
        importId,
        expect.objectContaining({
          status: 'completed',
          rowsRead: 2,
          rowsLoaded: 2,
          rowsRejected: 0,
        }),
      );
    });

    it('should count rejected rows on batch insert failure', async () => {
      const batch1 = [{ date: '2026-01-15', premise_code: 1001, item_code: 1, price: 5.5 }];
      repo.findById.mockResolvedValue(mockImport as any);
      repo.update.mockResolvedValue(mockImport as any);
      parquetParser.parsePricecatcher.mockReturnValue(mockBatchGenerator([batch1]) as any);
      pricesRepo.createBatch.mockRejectedValue(new Error('FK violation'));

      await service.processImportJob(importId);

      expect(repo.update).toHaveBeenCalledWith(
        importId,
        expect.objectContaining({
          status: 'completed',
          rowsRead: 1,
          rowsLoaded: 0,
          rowsRejected: 1,
        }),
      );
    });

    it('should set failed status on parser error', async () => {
      repo.findById.mockResolvedValue(mockImport as any);
      repo.update.mockResolvedValue(mockImport as any);

      async function* failingGenerator() {
        throw new Error('Corrupt parquet');
      }
      parquetParser.parsePricecatcher.mockReturnValue(failingGenerator() as any);

      await expect(service.processImportJob(importId)).rejects.toThrow('Corrupt parquet');

      expect(repo.update).toHaveBeenCalledWith(
        importId,
        expect.objectContaining({ status: 'failed', errorSummary: 'Corrupt parquet' }),
      );
    });

    it('should throw NotFoundException for unknown import', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.processImportJob('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });
});
