import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ImportsService } from './imports.service';
import { OpendosmImportsRepository } from '../repositories/opendosm-imports.repository';

describe('ImportsService', () => {
  let service: ImportsService;
  let repo: jest.Mocked<OpendosmImportsRepository>;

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
      ],
    }).compile();

    service = module.get<ImportsService>(ImportsService);
    repo = module.get(OpendosmImportsRepository) as jest.Mocked<OpendosmImportsRepository>;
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

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ datasetVersion: null }),
      );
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

      await expect(
        service.update(importId, { status: 'failed' as any }),
      ).rejects.toThrow(NotFoundException);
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
});
