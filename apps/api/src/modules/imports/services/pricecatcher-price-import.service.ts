// ─── PRICECATCHER PRICE IMPORT SERVICE ─────────────────────────────────────────
//
// Stage 3 (final stage) of the OpenDOSM import pipeline. Responsible for:
//   1. Reading uploaded pricecatcher_YYYY-MM.parquet files (stored in opendosm_imports)
//   2. Looking up approved product mappings for each item
//   3. Creating product_listings under the virtual "OpenDOSM (DOSM)" supermarket
//   4. Inserting price observations into the price_histories table
//
// Entry point: POST /imports/opendosm/price-import
//   → enqueues BullMQ 'opendosm-price-import' job
//   → OpendosmImportProcessor calls importFromUploads()
//
// Key design decisions:
//   - Resume support: uses sourceBatchId ("opendosm-YYYY-MM") to detect and
//     skip already-imported files via countBySourceBatchId(). This makes the
//     import restartable after crashes without duplicating data.
//   - Memory efficiency: pre-loads approved mappings into a Map for O(1) lookup
//     instead of querying per-row. With ~96 approved mappings and ~150K+ rows
//     per file, this avoids millions of DB roundtrips.
//   - Listing cache: product_listing lookups are memoized in a Map since the
//     same product appears across many monthly files.
//   - Only approved mappings: pending_review and unmatched items are skipped.
//     This means ~87% of price data is currently discarded.
//
// Data flow per parquet row:
//   item_code → approved mapping? → product_listing → price_history record
//
// The virtual supermarket "OpenDOSM (DOSM)" represents government price data
// as a pseudo-retailer, allowing it to integrate with the same product_listing
// → price_history schema used for real retailer scraping.
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, Logger } from '@nestjs/common';
import { readdirSync } from 'fs';
import { join } from 'path';
import { PriceSource } from '@valuetrack/shared-types';
import { ParquetParserService } from './parquet-parser.service';
import {
  ProductOpendosmMappingsRepository,
  ProductOpendosmMapping,
} from '../repositories/product-opendosm-mappings.repository';
import { PriceHistoriesRepository } from '@modules/pricing/repositories';
import { ProductListingsRepository } from '@modules/retailers/repositories';
import { SupermarketsRepository } from '@modules/retailers/repositories';
import { NewPriceHistory } from '@modules/pricing/interfaces';

/**
 * Display name for the virtual supermarket representing OpenDOSM data.
 * This is not a real retailer — it’s a "source" that allows government pricing
 * data to coexist with real retailer data in the product_listings schema.
 */
const OPENDOSM_SUPERMARKET_NAME = 'OpenDOSM (DOSM)';

/**
 * Summary statistics returned after processing all files.
 * Used by the caller to display a final report.
 */
export interface PriceImportSummary {
  /** Number of parquet files processed (including skipped/resumed) */
  filesProcessed: number;
  /** Total price_history records inserted across all files */
  pricesInserted: number;
  /** Rows skipped because item_code had no approved mapping */
  pricesSkippedNoMapping: number;
  /** Rows that failed during batch insert (DB constraint violations, etc.) */
  errors: number;
}

@Injectable()
export class PricecatcherPriceImportService {
  private readonly logger = new Logger(PricecatcherPriceImportService.name);

  constructor(
    private readonly parquetParser: ParquetParserService,
    private readonly mappingsRepo: ProductOpendosmMappingsRepository,
    private readonly priceHistoriesRepo: PriceHistoriesRepository,
    private readonly productListingsRepo: ProductListingsRepository,
    private readonly supermarketsRepo: SupermarketsRepository,
  ) {}

  /**
   * Import prices from all completed opendosm_imports uploads into price_histories.
   *
   * Called by OpendosmImportProcessor for the 'opendosm-price-import' job, which is
   * enqueued by POST /imports/opendosm/price-import. The controller passes all
   * opendosm_imports records with status='completed' as the uploads array.
   *
   * Pipeline:
   *   1. Ensure virtual "OpenDOSM (DOSM)" supermarket exists
   *   2. Pre-load all approved mappings into an in-memory Map<itemCode, mapping>
   *   3. For each upload record:
   *      a. Derive batchId from datasetVersion (preferred) or fileName pattern
   *      b. Check resume status via countBySourceBatchId (skip if already imported)
   *      c. Call importFile() to stream parquet and insert price_histories
   *
   * BatchId derivation (for resume compatibility with historical data):
   *   datasetVersion "2024-12"        → "opendosm-2024-12"
   *   fileName "pricecatcher_2024-12" → "opendosm-2024-12"
   *   fallback                        → "opendosm-{fileName}"
   *
   * @param uploads  List of completed opendosm_imports records to process
   * @returns Summary with counts of files processed, prices inserted, skipped, and errors
   */
  async importFromUploads(
    uploads: Array<{ filePath: string; fileName: string; datasetVersion: string | null }>,
  ): Promise<PriceImportSummary> {
    const summary: PriceImportSummary = {
      filesProcessed: 0,
      pricesInserted: 0,
      pricesSkippedNoMapping: 0,
      errors: 0,
    };

    const supermarketId = await this.ensureOpendosmSupermarket();

    const approvedMappings = await this.mappingsRepo.findAllApproved();
    const mappingsByItemCode = new Map<string, ProductOpendosmMapping>();
    for (const m of approvedMappings) {
      mappingsByItemCode.set(m.itemCode, m);
    }
    this.logger.log(`Loaded ${approvedMappings.length} approved mappings`);

    if (approvedMappings.length === 0) {
      this.logger.warn('No approved mappings found — no prices will be imported');
      return summary;
    }

    const listingCache = new Map<string, string>();

    for (const upload of uploads) {
      // Derive batchId for resume detection. Prefer datasetVersion (explicit, admin-provided)
      // over filename parsing (heuristic). The "opendosm-YYYY-MM" format is the canonical
      // batchId used throughout price_histories for OpenDOSM data lineage.
      const monthMatch = upload.fileName.match(/pricecatcher_(\d{4}-\d{2})/);
      const batchId = upload.datasetVersion
        ? `opendosm-${upload.datasetVersion}`
        : monthMatch
          ? `opendosm-${monthMatch[1]}`
          : `opendosm-${upload.fileName}`;

      const existingCount = await this.priceHistoriesRepo.countBySourceBatchId(batchId);
      if (existingCount > 0) {
        summary.filesProcessed++;
        this.logger.log(
          `[${summary.filesProcessed}/${uploads.length}] ${upload.fileName}: SKIPPED (${existingCount} records already imported)`,
        );
        continue;
      }

      const fileSummary = await this.importFile(
        upload.filePath,
        upload.fileName,
        supermarketId,
        mappingsByItemCode,
        listingCache,
      );

      summary.filesProcessed++;
      summary.pricesInserted += fileSummary.inserted;
      summary.pricesSkippedNoMapping += fileSummary.skipped;
      summary.errors += fileSummary.errors;

      this.logger.log(
        `[${summary.filesProcessed}/${uploads.length}] ${upload.fileName}: ` +
          `${fileSummary.inserted} inserted, ${fileSummary.skipped} skipped`,
      );
    }

    this.logger.log(
      `Import complete: ${summary.filesProcessed} files, ` +
        `${summary.pricesInserted} prices inserted, ` +
        `${summary.pricesSkippedNoMapping} skipped (no mapping)`,
    );

    return summary;
  }

  /**
   * Import all pricecatcher_YYYY-MM.parquet files from a directory.
   *
   * Pipeline:
   *   1. Ensure virtual "OpenDOSM (DOSM)" supermarket exists
   *   2. Pre-load all approved mappings into an in-memory Map<itemCode, mapping>
   *   3. Scan directory for pricecatcher_*.parquet files, sorted chronologically
   *   4. For each file:
   *      a. Check if already imported via countBySourceBatchId (resume support)
   *      b. Parse parquet in 1000-row batches via ParquetParserService
   *      c. For each row: lookup mapping → get/create product_listing → build price record
   *      d. Batch-insert accumulated price records into price_histories
   *
   * @param directory  Path to folder containing parquet files (e.g. apps/pricecatcher/)
   * @returns Summary with counts of files processed, prices inserted, skipped, and errors
   */
  async importAll(directory: string): Promise<PriceImportSummary> {
    const summary: PriceImportSummary = {
      filesProcessed: 0,
      pricesInserted: 0,
      pricesSkippedNoMapping: 0,
      errors: 0,
    };

    // Step 1: Ensure the virtual supermarket exists (created on first run)
    const supermarketId = await this.ensureOpendosmSupermarket();

    // Step 2: Pre-load all approved mappings into a Map for O(1) item_code lookups.
    // With ~96 approved mappings, this is a trivial amount of memory.
    // This avoids a DB query for every row in every parquet file.
    const approvedMappings = await this.mappingsRepo.findAllApproved();
    const mappingsByItemCode = new Map<string, ProductOpendosmMapping>();
    for (const m of approvedMappings) {
      mappingsByItemCode.set(m.itemCode, m);
    }
    this.logger.log(`Loaded ${approvedMappings.length} approved mappings`);

    if (approvedMappings.length === 0) {
      this.logger.warn('No approved mappings found — no prices will be imported');
      return summary;
    }

    // Listing cache: Map<productId, productListingId>.
    // The same product appears in every monthly file, so caching avoids
    // redundant findOrCreateForOpendosm() calls after the first file.
    const listingCache = new Map<string, string>();

    // Step 3: Scan directory for pricecatcher parquet files.
    // Files are named pricecatcher_YYYY-MM.parquet (e.g. pricecatcher_2024-01.parquet).
    // Sorting ensures chronological processing (Jan 2022 → Feb 2026).
    const files = readdirSync(directory)
      .filter((f) => f.startsWith('pricecatcher_') && f.endsWith('.parquet'))
      .sort();

    this.logger.log(`Found ${files.length} pricecatcher files to import`);

    for (const file of files) {
      // Resume support: extract YYYY-MM from filename to build a unique batch ID.
      // Example: pricecatcher_2024-01.parquet → sourceBatchId = "opendosm-2024-01"
      // If price_histories already has records with this batch ID, skip the file.
      // This allows restarting after a crash without duplicating data.
      const match = file.match(/pricecatcher_(\d{4}-\d{2})/);
      const batchId = match ? `opendosm-${match[1]}` : `opendosm-${file}`;
      const existingCount = await this.priceHistoriesRepo.countBySourceBatchId(batchId);
      if (existingCount > 0) {
        summary.filesProcessed++;
        this.logger.log(
          `[${summary.filesProcessed}/${files.length}] ${file}: SKIPPED (${existingCount} records already imported)`,
        );
        continue;
      }

      const filePath = join(directory, file);
      const fileSummary = await this.importFile(
        filePath,
        file,
        supermarketId,
        mappingsByItemCode,
        listingCache,
      );

      summary.filesProcessed++;
      summary.pricesInserted += fileSummary.inserted;
      summary.pricesSkippedNoMapping += fileSummary.skipped;
      summary.errors += fileSummary.errors;

      this.logger.log(
        `[${summary.filesProcessed}/${files.length}] ${file}: ` +
          `${fileSummary.inserted} inserted, ${fileSummary.skipped} skipped`,
      );
    }

    this.logger.log(
      `Import complete: ${summary.filesProcessed} files, ` +
        `${summary.pricesInserted} prices inserted, ` +
        `${summary.pricesSkippedNoMapping} skipped (no mapping)`,
    );

    return summary;
  }

  /**
   * Import a single pricecatcher parquet file into price_histories.
   *
   * Reads the file in 1000-row batches (via ParquetParserService generator).
   * For each row:
   *   - Lookup item_code in the pre-loaded approved mappings Map
   *   - If no mapping → skip (item is unmapped or pending review)
   *   - Get or create a product_listing under the OpenDOSM supermarket
   *   - Build a NewPriceHistory record with MYR currency and PriceSource.OPENDOSM
   *
   * Accumulated rows are batch-inserted after each 1000-row parquet batch.
   *
   * @param filePath           Absolute path to the parquet file
   * @param fileName           File name (for logging and batchId extraction)
   * @param supermarketId      UUID of the virtual "OpenDOSM (DOSM)" supermarket
   * @param mappingsByItemCode Pre-loaded Map of approved item_code → mapping
   * @param listingCache       Shared Map<productId, productListingId> for caching
   */
  async importFile(
    filePath: string,
    fileName: string,
    supermarketId: string,
    mappingsByItemCode: Map<string, ProductOpendosmMapping>,
    listingCache: Map<string, string>,
  ): Promise<{ inserted: number; skipped: number; errors: number }> {
    let inserted = 0;
    let skipped = 0;
    let errors = 0;

    // Build batch ID from filename: "opendosm-2024-01" for pricecatcher_2024-01.parquet.
    // This ID is stored in price_histories.source_batch_id for resume tracking
    // and data lineage (which file did this price come from?).
    const match = fileName.match(/pricecatcher_(\d{4}-\d{2})/);
    const batchId = match ? `opendosm-${match[1]}` : `opendosm-${fileName}`;

    try {
      for await (const batch of this.parquetParser.parsePricecatcher(filePath)) {
        const priceRows: NewPriceHistory[] = [];

        for (const row of batch) {
          const itemCode = String(row.item_code);
          const mapping = mappingsByItemCode.get(itemCode);

          if (!mapping) {
            skipped++;
            continue;
          }

          // Get or create a product_listing that links this product to the
          // OpenDOSM supermarket. Uses ON CONFLICT DO NOTHING for idempotency.
          // Cached in listingCache to avoid DB lookups for repeated products.
          let productListingId = listingCache.get(mapping.productId);
          if (!productListingId) {
            const listing = await this.productListingsRepo.findOrCreateForOpendosm(
              mapping.productId,
              supermarketId,
              itemCode,
            );
            productListingId = listing.productListingId;
            listingCache.set(mapping.productId, productListingId);
          }

          // Build price_history record. Each row represents a single price
          // observation at a specific date and premise (store location).
          priceRows.push({
            productListingId,
            price: String(row.price),
            currency: 'MYR',
            observedAt: new Date(row.date),
            source: PriceSource.OPENDOSM,
            sourceBatchId: batchId,
          });
        }

        // Batch insert price histories
        if (priceRows.length > 0) {
          try {
            const result = await this.priceHistoriesRepo.createBatch(priceRows);
            inserted += result.length;
          } catch (err) {
            this.logger.warn(`Batch insert error in ${fileName}: ${(err as Error).message}`);
            errors += priceRows.length;
          }
        }
      }
    } catch (err) {
      this.logger.error(`Failed to process ${fileName}: ${(err as Error).message}`);
      errors++;
    }

    return { inserted, skipped, errors };
  }

  /**
   * Ensure the virtual "OpenDOSM (DOSM)" supermarket record exists.
   *
   * OpenDOSM is not a real retailer — it’s a government statistical source.
   * We model it as a supermarket so that its prices can be stored in the
   * standard product_listings → price_histories schema, alongside real
   * retailer data from Aeon, Mydin, etc.
   *
   * Created once on first import run. Subsequent runs find and reuse it.
   *
   * @returns The supermarket UUID
   */
  async ensureOpendosmSupermarket(): Promise<string> {
    const existing = await this.supermarketsRepo.findByName(OPENDOSM_SUPERMARKET_NAME);
    if (existing) {
      return existing.supermarketId;
    }

    const created = await this.supermarketsRepo.create({
      name: OPENDOSM_SUPERMARKET_NAME,
      websiteUrl: 'https://open.dosm.gov.my',
    });

    this.logger.log(`Created OpenDOSM supermarket: ${created.supermarketId}`);
    return created.supermarketId;
  }
}
