import { Test, TestingModule } from '@nestjs/testing';
import { ImportsController } from './imports.controller';
import { ImportsService } from '../services/imports.service';
import { ProductOpendosmMappingsRepository } from '../repositories/product-opendosm-mappings.repository';

describe('ImportsController', () => {
  let controller: ImportsController;
  let service: jest.Mocked<ImportsService>;

  const importId = '550e8400-e29b-41d4-a716-446655440010';
  const userId = '550e8400-e29b-41d4-a716-446655440002';

  const mockResponseDto = {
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
      controllers: [ImportsController],
      providers: [
        {
          provide: ImportsService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
            uploadLookupItem: jest.fn(),
            uploadPricecatcher: jest.fn(),
          },
        },
        {
          provide: ProductOpendosmMappingsRepository,
          useValue: {
            findByStatus: jest.fn(),
            updateStatus: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ImportsController>(ImportsController);
    service = module.get(ImportsService) as jest.Mocked<ImportsService>;
  });

  // ─── create ────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('should create an import', async () => {
      service.create.mockResolvedValue(mockResponseDto as any);

      const result = await controller.create(userId, {
        filePath: '/data/opendosm/cpi-2026-01.csv',
        fileName: 'cpi-2026-01.csv',
        datasetVersion: '2026-01',
      });

      expect(result).toEqual(mockResponseDto);
      expect(service.create).toHaveBeenCalledWith(userId, {
        filePath: '/data/opendosm/cpi-2026-01.csv',
        fileName: 'cpi-2026-01.csv',
        datasetVersion: '2026-01',
      });
    });
  });

  // ─── findAll ───────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return paginated imports', async () => {
      const paged = { data: [mockResponseDto], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(paged as any);

      const result = await controller.findAll();

      expect(result).toEqual(paged);
      expect(service.findAll).toHaveBeenCalledWith({
        status: undefined,
        page: 1,
        limit: 20,
      });
    });

    it('should parse page and limit from strings', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 3, limit: 5 } as any);

      await controller.findAll(undefined, '3', '5');

      expect(service.findAll).toHaveBeenCalledWith({
        status: undefined,
        page: 3,
        limit: 5,
      });
    });

    it('should pass status filter', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 } as any);

      await controller.findAll('failed');

      expect(service.findAll).toHaveBeenCalledWith({
        status: 'failed',
        page: 1,
        limit: 20,
      });
    });
  });

  // ─── findOne ───────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('should return a single import', async () => {
      service.findById.mockResolvedValue(mockResponseDto as any);

      const result = await controller.findOne(importId);

      expect(result).toEqual(mockResponseDto);
      expect(service.findById).toHaveBeenCalledWith(importId);
    });
  });

  // ─── update ────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('should update an import', async () => {
      const updated = { ...mockResponseDto, status: 'completed' };
      service.update.mockResolvedValue(updated as any);

      const result = await controller.update(importId, { status: 'completed' as any });

      expect(result.status).toBe('completed');
      expect(service.update).toHaveBeenCalledWith(importId, { status: 'completed' });
    });
  });

  // ─── remove ────────────────────────────────────────────────────────────────

  describe('remove', () => {
    it('should delete an import', async () => {
      service.delete.mockResolvedValue(undefined);

      await expect(controller.remove(importId)).resolves.toBeUndefined();
      expect(service.delete).toHaveBeenCalledWith(importId);
    });
  });

  // ─── uploadLookupItem ──────────────────────────────────────────────────────

  describe('uploadLookupItem', () => {
    const mockFile = {
      path: '/uploads/opendosm/lookup.parquet',
      originalname: 'lookup_item.parquet',
    } as Express.Multer.File;

    it('should call service.uploadLookupItem with userId and file', async () => {
      service.uploadLookupItem.mockResolvedValue({ itemsUpserted: 150 } as any);

      const result = await controller.uploadLookupItem(userId, mockFile);

      expect(result).toEqual({ itemsUpserted: 150 });
      expect(service.uploadLookupItem).toHaveBeenCalledWith(userId, mockFile);
    });

    it('should throw BadRequestException when file is missing', async () => {
      await expect(controller.uploadLookupItem(userId, undefined as any)).rejects.toThrow(
        'File is required',
      );
    });
  });

  // ─── uploadPricecatcher ────────────────────────────────────────────────────

  describe('uploadPricecatcher', () => {
    const mockFile = {
      path: '/uploads/opendosm/pricecatcher.parquet',
      originalname: 'pricecatcher_2026-01.parquet',
    } as Express.Multer.File;

    it('should call service.uploadPricecatcher with userId, file, and version', async () => {
      service.uploadPricecatcher.mockResolvedValue(mockResponseDto as any);

      const result = await controller.uploadPricecatcher(userId, mockFile, {
        datasetVersion: '2026-01',
      });

      expect(result).toEqual(mockResponseDto);
      expect(service.uploadPricecatcher).toHaveBeenCalledWith(userId, mockFile, '2026-01');
    });

    it('should pass undefined datasetVersion when not provided', async () => {
      service.uploadPricecatcher.mockResolvedValue(mockResponseDto as any);

      await controller.uploadPricecatcher(userId, mockFile, {});

      expect(service.uploadPricecatcher).toHaveBeenCalledWith(userId, mockFile, undefined);
    });

    it('should throw BadRequestException when file is missing', async () => {
      await expect(controller.uploadPricecatcher(userId, undefined as any, {})).rejects.toThrow(
        'File is required',
      );
    });
  });
});
