// ─── PARQUET PARSER SERVICE ──────────────────────────────────────────────────
//
// Reads Apache Parquet files from the OpenDOSM PriceCatcher dataset using
// the hyparquet library. This is the I/O layer for Step 1 and Step 3.
//
// Key challenge: hyparquet and hyparquet-compressors are ESM-only packages,
// but NestJS compiles to CommonJS. We use the `Function('return import(...)')()`
// workaround to perform dynamic ESM imports from a CJS context.
// This avoids needing to restructure the entire project as ESM.
//
// The PriceCatcher parquet files use BROTLI compression, which requires the
// hyparquet-compressors addon (standard hyparquet only supports SNAPPY).
//
// Two file types are parsed:
//   - lookup_item.parquet: ~756 rows, product catalog (item_code, item name,
//     unit, group, category). Loaded entirely into memory.
//   - pricecatcher_YYYY-MM.parquet: ~150K-200K rows per month, price observations.
//     Yielded in 1000-row batches via async generator to limit memory usage.
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { createReadStream, promises as fs } from 'fs';

/**
 * Dynamically import ESM-only hyparquet packages from a CJS context.
 *
 * NestJS compiles to CommonJS, but hyparquet (and its compressors addon)
 * only ship ES modules. The `Function('return import(...)')()` trick
 * bypasses TypeScript's static analysis — tsc would rewrite a bare
 * `import()` expression to `require()`, breaking ESM loading.
 *
 * This is a well-known workaround in the Node.js ecosystem for loading
 * ESM packages from CJS code. The alternative would be converting the
 * entire NestJS project to ESM, which is non-trivial.
 *
 * Returns:
 *   - parquetReadObjects: reads parquet file into array of row objects
 *   - compressors: codec registry (BROTLI, SNAPPY, GZIP, etc.)
 */
async function loadHyparquet() {
  const [{ parquetReadObjects }, { compressors }] = await Promise.all([
    Function('return import("hyparquet")')() as Promise<typeof import('hyparquet')>,
    Function('return import("hyparquet-compressors")')() as Promise<
      typeof import('hyparquet-compressors')
    >,
  ]);
  return { parquetReadObjects, compressors };
}

// ─── AsyncBuffer helper ───────────────────────────────────────────────────────
//
// hyparquet requires an AsyncBuffer — an object with { byteLength, slice(start, end) }
// that supports random byte-range reads. hyparquet/node ships its own
// asyncBufferFromFile, but it's ESM-only and harder to import. We implement
// our own using Node's createReadStream with start/end byte offsets.
//
// This allows hyparquet to read only the column chunks it needs rather than
// loading the entire file into memory (important for large parquet files).

/**
 * Create a hyparquet-compatible AsyncBuffer from a local file.
 * Supports byte-range reads via Node's createReadStream.
 *
 * @param filename  Absolute path to the parquet file on disk
 * @returns Object with { byteLength, slice(start, end) } for hyparquet
 */
async function asyncBufferFromFile(filename: string) {
  const { size } = await fs.stat(filename);
  return {
    byteLength: size,
    slice(start: number, end: number) {
      // Note: createReadStream 'end' option is inclusive, but hyparquet's
      // slice semantics use exclusive 'end', hence the -1 adjustment.
      const reader = createReadStream(filename, { start, end: end - 1 });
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
// TypeScript interfaces for rows parsed from PriceCatcher parquet files.
// These match the column schemas in the OpenDOSM dataset exactly.

/** A single row from a pricecatcher_YYYY-MM.parquet file */
export interface PricecatcherRow {
  /** Observation date (Date object from parquet, or string in YYYY-MM-DD format) */
  date: Date | string;
  /** Unique code identifying the retail premise (store location) */
  premise_code: number;
  /** Product identifier that maps to lookup_item.item_code */
  item_code: number;
  /** Price in MYR observed at this premise on this date */
  price: number;
}

/** A single row from lookup_item.parquet (product catalog) */
export interface LookupItemRow {
  /** Unique product code, used as FK across all PriceCatcher files */
  item_code: number;
  /** Product name in Malay (Bahasa Malaysia) */
  item: string;
  /** Unit of measure (e.g. "1kg", "1 biji", "100g") */
  unit: string;
  /** Product group (broad category in Malay) */
  item_group: string;
  /** Product sub-category (finer category in Malay) */
  item_category: string;
}

/** Column names to extract from pricecatcher parquet files */
const PRICECATCHER_COLUMNS = ['date', 'premise_code', 'item_code', 'price'];

/** Column names to extract from lookup_item parquet file */
const LOOKUP_ITEM_COLUMNS = ['item_code', 'item', 'unit', 'item_group', 'item_category'];

/** Number of rows per batch yielded by parsePricecatcher() generator */
const BATCH_SIZE = 1000;

@Injectable()
export class ParquetParserService {
  private readonly logger = new Logger(ParquetParserService.name);

  /**
   * Parse a pricecatcher_YYYY-MM.parquet file and yield rows in batches.
   *
   * Uses an async generator pattern to limit memory usage — only BATCH_SIZE
   * (1000) rows are held in memory at a time by the consumer.
   *
   * Note: hyparquet's parquetReadObjects() loads ALL rows into memory first.
   * The batching here is for the consumer's benefit (batch inserts), not for
   * reading. For truly streaming parquet reads, hyparquet's row-group-level
   * API would be needed, but the current approach works for ~200K row files.
   *
   * @param filePath  Absolute path to a pricecatcher parquet file
   * @yields Arrays of up to 1000 PricecatcherRow objects
   */
  async *parsePricecatcher(filePath: string): AsyncGenerator<PricecatcherRow[]> {
    const { parquetReadObjects, compressors } = await loadHyparquet();
    const file = await asyncBufferFromFile(filePath);

    const allRows = (await parquetReadObjects({
      file,
      rowFormat: 'object',
      columns: PRICECATCHER_COLUMNS,
      compressors,
    })) as PricecatcherRow[];

    this.validateColumns(allRows[0], PRICECATCHER_COLUMNS, 'pricecatcher');

    this.logger.log(`Pricecatcher file loaded: ${allRows.length} rows from ${filePath}`);

    for (let i = 0; i < allRows.length; i += BATCH_SIZE) {
      yield allRows.slice(i, i + BATCH_SIZE);
    }
  }

  /**
   * Parse the lookup_item.parquet product catalog file.
   *
   * Unlike pricecatcher files, this is loaded entirely into memory since
   * it's a small file (~756 rows with product names, units, categories).
   * The returned array is used by Step 1 to populate the opendosm_items table.
   *
   * @param filePath  Absolute path to lookup_item.parquet
   * @returns All rows as LookupItemRow objects
   */
  async parseLookupItem(filePath: string): Promise<LookupItemRow[]> {
    const { parquetReadObjects, compressors } = await loadHyparquet();
    const file = await asyncBufferFromFile(filePath);

    const allRows = (await parquetReadObjects({
      file,
      rowFormat: 'object',
      columns: LOOKUP_ITEM_COLUMNS,
      compressors,
    })) as LookupItemRow[];

    this.validateColumns(allRows[0], LOOKUP_ITEM_COLUMNS, 'lookup_item');

    this.logger.log(`Lookup item file loaded: ${allRows.length} rows from ${filePath}`);
    return allRows;
  }

  /**
   * Validate that a sample row contains all expected column names.
   * Throws BadRequestException if the parquet file has unexpected schema,
   * which helps catch issues like using wrong file versions or formats.
   */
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
