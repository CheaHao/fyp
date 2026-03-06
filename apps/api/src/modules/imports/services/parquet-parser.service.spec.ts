import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ParquetParserService } from './parquet-parser.service';
import { parquetReadObjects } from 'hyparquet';

// Mock fs for asyncBufferFromFile helper
jest.mock('fs', () => ({
  createReadStream: jest.fn(),
  promises: {
    stat: jest.fn(),
  },
}));

import { promises as fs, createReadStream } from 'fs';

const mockParquetReadObjects = parquetReadObjects as jest.Mock;
const mockStat = fs.stat as jest.Mock;
const mockCreateReadStream = createReadStream as jest.Mock;

describe('ParquetParserService', () => {
  let service: ParquetParserService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ParquetParserService],
    }).compile();

    service = module.get<ParquetParserService>(ParquetParserService);

    // Setup default fs mocks for asyncBufferFromFile
    mockStat.mockResolvedValue({ size: 1024 });
    mockCreateReadStream.mockReturnValue({
      on: jest.fn((event: string, cb: (...args: any[]) => void) => {
        if (event === 'data') {
          cb(Buffer.from('test'));
        }
        if (event === 'end') {
          cb();
        }
        return { on: jest.fn().mockReturnThis() };
      }),
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── parseLookupItem ────────────────────────────────────────────────────

  describe('parseLookupItem', () => {
    const mockLookupRows = [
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
      {
        item_code: 3,
        item: 'Minyak Masak',
        unit: 'kg',
        item_group: 'Minyak',
        item_category: 'Makanan',
      },
    ];

    it('should parse all rows from a lookup_item file', async () => {
      mockParquetReadObjects.mockResolvedValue(mockLookupRows);

      const result = await service.parseLookupItem('/path/to/lookup.parquet');

      expect(result).toHaveLength(3);
      expect(result[0]).toEqual(mockLookupRows[0]);
      expect(mockParquetReadObjects).toHaveBeenCalledWith(
        expect.objectContaining({
          rowFormat: 'object',
          columns: ['item_code', 'item', 'unit', 'item_group', 'item_category'],
        }),
      );
    });

    it('should throw BadRequestException for empty file', async () => {
      mockParquetReadObjects.mockResolvedValue([]);

      await expect(service.parseLookupItem('/path/to/empty.parquet')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for missing columns', async () => {
      mockParquetReadObjects.mockResolvedValue([
        { item_code: 1, item: 'Beras' }, // missing unit, item_group, item_category
      ]);

      await expect(service.parseLookupItem('/path/to/bad.parquet')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ─── parsePricecatcher ──────────────────────────────────────────────────

  describe('parsePricecatcher', () => {
    it('should yield rows in batches of 1000', async () => {
      // Create 2500 mock rows
      const rows = Array.from({ length: 2500 }, (_, i) => ({
        date: '2026-01-15',
        premise_code: 1001,
        item_code: i + 1,
        price: 5.5,
      }));

      mockParquetReadObjects.mockResolvedValue(rows);

      const batches: any[][] = [];
      for await (const batch of service.parsePricecatcher('/path/to/pricecatcher.parquet')) {
        batches.push(batch);
      }

      expect(batches).toHaveLength(3); // 1000 + 1000 + 500
      expect(batches[0]).toHaveLength(1000);
      expect(batches[1]).toHaveLength(1000);
      expect(batches[2]).toHaveLength(500);
    });

    it('should yield a single batch for small files', async () => {
      const rows = [
        { date: '2026-01-15', premise_code: 1001, item_code: 1, price: 3.5 },
        { date: '2026-01-15', premise_code: 1001, item_code: 2, price: 4.0 },
      ];

      mockParquetReadObjects.mockResolvedValue(rows);

      const batches: any[][] = [];
      for await (const batch of service.parsePricecatcher('/path/to/small.parquet')) {
        batches.push(batch);
      }

      expect(batches).toHaveLength(1);
      expect(batches[0]).toHaveLength(2);
    });

    it('should validate columns in pricecatcher file', async () => {
      mockParquetReadObjects.mockResolvedValue([
        { date: '2026-01-15', item_code: 1 }, // missing premise_code, price
      ]);

      const gen = service.parsePricecatcher('/path/to/bad.parquet');
      await expect(gen.next()).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for empty pricecatcher file', async () => {
      mockParquetReadObjects.mockResolvedValue([]);

      const gen = service.parsePricecatcher('/path/to/empty.parquet');
      await expect(gen.next()).rejects.toThrow(BadRequestException);
    });
  });
});
