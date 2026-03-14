import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { createReadStream, promises as fs } from 'fs';

// Dynamic import for ESM-only hyparquet package
async function loadHyparquet() {
  const mod = await (Function('return import("hyparquet")')() as Promise<
    typeof import('hyparquet')
  >);
  return mod.parquetReadObjects;
}

// ─── AsyncBuffer helper (equivalent to hyparquet/node asyncBufferFromFile) ──

async function asyncBufferFromFile(filename: string) {
  const { size } = await fs.stat(filename);
  return {
    byteLength: size,
    slice(start: number, end: number) {
      const reader = createReadStream(filename, { start, end });
      return new Promise<ArrayBuffer>((resolve, reject) => {
        const chunks: Buffer[] = [];
        reader.on('data', (chunk) => chunks.push(chunk as Buffer));
        reader.on('error', reject);
        reader.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
        });
      });
    },
  };
}

// ─── Row Interfaces ─────────────────────────────────────────────────────────

export interface PricecatcherRow {
  date: string;
  premise_code: number;
  item_code: number;
  price: number;
}

export interface LookupItemRow {
  item_code: number;
  item: string;
  unit: string;
  item_group: string;
  item_category: string;
}

const PRICECATCHER_COLUMNS = ['date', 'premise_code', 'item_code', 'price'];
const LOOKUP_ITEM_COLUMNS = ['item_code', 'item', 'unit', 'item_group', 'item_category'];

const BATCH_SIZE = 1000;

@Injectable()
export class ParquetParserService {
  private readonly logger = new Logger(ParquetParserService.name);

  /**
   * Parse a pricecatcher parquet file and yield rows in batches of 1000.
   */
  async *parsePricecatcher(filePath: string): AsyncGenerator<PricecatcherRow[]> {
    const parquetReadObjects = await loadHyparquet();
    const file = await asyncBufferFromFile(filePath);

    const allRows = (await parquetReadObjects({
      file,
      rowFormat: 'object',
      columns: PRICECATCHER_COLUMNS,
    })) as PricecatcherRow[];

    this.validateColumns(allRows[0], PRICECATCHER_COLUMNS, 'pricecatcher');

    this.logger.log(`Pricecatcher file loaded: ${allRows.length} rows from ${filePath}`);

    for (let i = 0; i < allRows.length; i += BATCH_SIZE) {
      yield allRows.slice(i, i + BATCH_SIZE);
    }
  }

  /**
   * Parse a lookup_item parquet file and return all rows (small file).
   */
  async parseLookupItem(filePath: string): Promise<LookupItemRow[]> {
    const parquetReadObjects = await loadHyparquet();
    const file = await asyncBufferFromFile(filePath);

    const allRows = (await parquetReadObjects({
      file,
      rowFormat: 'object',
      columns: LOOKUP_ITEM_COLUMNS,
    })) as LookupItemRow[];

    this.validateColumns(allRows[0], LOOKUP_ITEM_COLUMNS, 'lookup_item');

    this.logger.log(`Lookup item file loaded: ${allRows.length} rows from ${filePath}`);
    return allRows;
  }

  private validateColumns(
    sampleRow: Record<string, any> | undefined,
    expectedColumns: string[],
    fileType: string,
  ): void {
    if (!sampleRow) {
      throw new BadRequestException(`Parquet file is empty (${fileType})`);
    }

    const actualColumns = Object.keys(sampleRow);
    const missing = expectedColumns.filter((col) => !actualColumns.includes(col));

    if (missing.length > 0) {
      throw new BadRequestException(
        `Invalid ${fileType} parquet file. Missing columns: ${missing.join(', ')}`,
      );
    }
  }
}
