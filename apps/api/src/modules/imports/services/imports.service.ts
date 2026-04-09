// ─── OPENDOSM IMPORT PIPELINE — CORE SERVICE ─────────────────────────────────
//
// ImportsService is the domain service for the OpenDOSM pricecatcher import
// pipeline. It handles:
//
//   A. Sync lookup_item flow (called directly by controller):
//        uploadLookupItem() → parseLookupItem() → upsertBatch(opendosm_items)
//
//   B. Async pricecatcher flow (controller creates record + enqueues, worker calls):
//        uploadPricecatcher() → create(opendosm_imports) → enqueue BullMQ job
//        processImportJob()   → stream parquet → batch insert opendosm_prices
//
// Note on staging vs canonical data:
//   processImportJob() writes to opendosm_prices (raw staging table), NOT to
//   price_histories. The canonical price_histories backfill happens separately
//   via PricecatcherPriceImportService.importFromUploads(), triggered by
//   POST /imports/opendosm/price-import.
//   This two-table separation keeps raw government data distinct from the
//   app-facing price history that requires approved product mappings.
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName } from '@valuetrack/shared-types';
import {
  OpendosmImportsRepository,
  OpendosmItemsRepository,
  OpendosmPricesRepository,
} from '../repositories';
import {
  CreateOpendosmImportDto,
  UpdateOpendosmImportDto,
  OpendosmImportResponseDto,
} from '../dto';
import { OpendosmImport } from '../interfaces';
import { ParquetParserService } from './parquet-parser.service';

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(
    private readonly importsRepo: OpendosmImportsRepository,
    private readonly opendosmItemsRepo: OpendosmItemsRepository,
    private readonly opendosmPricesRepo: OpendosmPricesRepository,
    private readonly parquetParser: ParquetParserService,
    @InjectQueue(QueueName.IMPORT) private readonly importQueue: Queue,
  ) {}

  async create(userId: string, dto: CreateOpendosmImportDto): Promise<OpendosmImportResponseDto> {
    const record = await this.importsRepo.create({
      userId,
      filePath: dto.filePath,
      fileName: dto.fileName,
      datasetVersion: dto.datasetVersion ?? null,
    });

    this.logger.log(`OpenDOSM import created: ${record.opendosmImportId}`);
    return this.toResponseDto(record);
  }

  async findAll(options?: { status?: string; page?: number; limit?: number }) {
    const { data, total } = await this.importsRepo.findAll(options);

    return {
      data: data.map((r) => this.toResponseDto(r)),
      total,
      page: options?.page ?? 1,
      limit: options?.limit ?? 20,
    };
  }

  async findById(id: string): Promise<OpendosmImportResponseDto> {
    const record = await this.getOrThrow(id);
    return this.toResponseDto(record);
  }

  async update(id: string, dto: UpdateOpendosmImportDto): Promise<OpendosmImportResponseDto> {
    await this.getOrThrow(id);

    const updateData: Record<string, unknown> = {};
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.rowsRead !== undefined) updateData.rowsRead = dto.rowsRead;
    if (dto.rowsLoaded !== undefined) updateData.rowsLoaded = dto.rowsLoaded;
    if (dto.rowsRejected !== undefined) updateData.rowsRejected = dto.rowsRejected;
    if (dto.rowsSkipped !== undefined) updateData.rowsSkipped = dto.rowsSkipped;
    if (dto.errorSummary !== undefined) updateData.errorSummary = dto.errorSummary;

    const updated = await this.importsRepo.update(id, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(id: string): Promise<void> {
    await this.getOrThrow(id);

    const deleted = await this.importsRepo.delete(id);
    if (!deleted) {
      throw new NotFoundException(`OpenDOSM import ${id} not found`);
    }

    this.logger.log(`OpenDOSM import deleted: ${id}`);
  }

  private async getOrThrow(id: string): Promise<OpendosmImport> {
    const record = await this.importsRepo.findById(id);
    if (!record) {
      throw new NotFoundException(`OpenDOSM import ${id} not found`);
    }
    return record;
  }

  private toResponseDto(record: OpendosmImport): OpendosmImportResponseDto {
    return {
      opendosmImportId: record.opendosmImportId,
      jobRunId: record.jobRunId,
      userId: record.userId,
      filePath: record.filePath,
      fileName: record.fileName,
      datasetVersion: record.datasetVersion,
      status: record.status,
      rowsRead: record.rowsRead,
      rowsLoaded: record.rowsLoaded,
      rowsRejected: record.rowsRejected,
      rowsSkipped: record.rowsSkipped,
      uploadedAt: record.uploadedAt,
      startedAt: record.startedAt,
      finishedAt: record.finishedAt,
      errorSummary: record.errorSummary,
      createdAt: record.createdAt,
    };
  }

  // ─── OpenDOSM Upload Flows ──────────────────────────────────────────────

  /**
   * Stage 1 (sync): parse lookup_item.parquet and upsert all catalog items.
   *
   * Called directly by ImportsController.uploadLookupItem() — no job queue.
   * The entire operation (parse + upsert) happens within the HTTP request.
   *
   * Row filtering: items where item_code ≤ 0 or item is falsy are excluded.
   * These represent null/placeholder rows in the OpenDOSM catalog.
   *
   * The upsert uses ON CONFLICT(item_code) DO UPDATE so re-uploading an updated
   * catalog refreshes names and categories without duplicating rows.
   */
  async uploadLookupItem(
    userId: string,
    file: Express.Multer.File,
  ): Promise<{ itemsUpserted: number }> {
    this.logger.log(`Processing lookup_item upload: ${file.originalname}`);

    const rows = await this.parquetParser.parseLookupItem(file.path);

    const items = rows
      .filter((row) => row.item_code > 0 && row.item)
      .map((row) => ({
        itemCode: String(row.item_code),
        item: row.item,
        unit: row.unit ?? null,
        itemGroup: row.item_group ?? null,
        itemCategory: row.item_category ?? null,
      }));

    const upserted = await this.opendosmItemsRepo.upsertBatch(items);
    this.logger.log(`Lookup item upload complete: ${upserted} items upserted`);

    return { itemsUpserted: upserted };
  }

  /**
   * Stage 1 async variant: save pricecatcher file and enqueue background job.
   *
   * This method returns immediately (202-style) after creating the import record
   * and enqueueing the BullMQ job. The actual file processing happens asynchronously
   * in OpendosmImportProcessor → processImportJob().
   *
   * The record is created with status='processing' rather than 'pending' because
   * the job is enqueued in the same transaction-free call — there's no meaningful
   * window where it's pending but not yet enqueued.
   *
   * The optional datasetVersion field (e.g. "2024-12") is for admin reference;
   * it tags the import record so operators know which monthly dataset was uploaded.
   */
  async uploadPricecatcher(
    userId: string,
    file: Express.Multer.File,
    datasetVersion?: string,
  ): Promise<OpendosmImportResponseDto> {
    const record = await this.importsRepo.create({
      userId,
      status: 'processing',
      filePath: file.path,
      fileName: file.originalname,
      datasetVersion: datasetVersion ?? null,
    } as any);

    await this.importQueue.add('opendosm-pricecatcher', {
      importId: record.opendosmImportId,
      userId,
      triggerType: 'manual',
    });

    this.logger.log(
      `Pricecatcher import enqueued: ${record.opendosmImportId} (${file.originalname})`,
    );

    return this.toResponseDto(record);
  }

  /**
   * Worker handler: stream pricecatcher parquet and write to opendosm_prices.
   *
   * Called by OpendosmImportProcessor.process() — never called directly from HTTP.
   * Writes to the opendosm_prices STAGING table, not price_histories.
   *
   * Two-pass design:
   *   Pass 1 (pre-load): Load all valid item_codes from opendosm_items into a Set.
   *     This acts as a FK safety guard — any parquet row whose item_code is not in
   *     this Set would violate the opendosm_prices.item_code FK and fail on insert.
   *     Pre-loading the set avoids per-row DB lookups and makes the filter O(1).
   *
   *   Pass 2 (stream): parsePricecatcher() yields 1000-row batches (async generator).
   *     Each batch is filtered against validItemCodes, then batch-inserted with
   *     ON CONFLICT DO NOTHING (duplicate rows are silently skipped as rowsSkipped).
   *
   * Counter semantics:
   *   rowsRead     — all rows yielded by the parquet generator
   *   rowsLoaded   — rows successfully inserted (after FK filter + ON CONFLICT)
   *   rowsRejected — rows whose item_code wasn't in validItemCodes (FK violations)
   *   rowsSkipped  — rows that were valid but already existed (ON CONFLICT DO NOTHING)
   *
   * Progress is written to opendosm_imports after every batch so the admin UI
   * can show real-time progress for large files.
   *
   * On any thrown error: the record is updated to status='failed' with an
   * errorSummary and the error is re-thrown so BullMQ marks the job as failed
   * and BaseWorkerProcessor.onFailed() can write the failure to job_runs.
   */
  async processImportJob(importId: string): Promise<void> {
    const record = await this.getOrThrow(importId);

    await this.importsRepo.update(importId, {
      status: 'processing',
      startedAt: new Date(),
    } as any);

    const batchId = `pricecatcher-${importId}`;
    let rowsRead = 0;
    let rowsLoaded = 0;
    let rowsRejected = 0;
    let rowsSkipped = 0;

    try {
      // Pre-load valid item codes to filter out FK violations before insert.
      // opendosm_prices.item_code is a FK to opendosm_items.item_code.
      // Any row with an unknown item_code would cause a constraint violation.
      // With typically ~756 valid item codes, this Set is trivially small.
      const allItems = await this.opendosmItemsRepo.findAll();
      const validItemCodes = new Set(allItems.map((i) => i.itemCode));
      this.logger.log(`Loaded ${validItemCodes.size} valid item codes for FK filtering`);

      for await (const batch of this.parquetParser.parsePricecatcher(record.filePath)) {
        rowsRead += batch.length;

        // Filter rows to only those with known item_codes.
        // row.date may be a Date object (hyparquet parses DATE columns as Date)
        // or a string — normalize to YYYY-MM-DD string for the DB decimal column.
        const prices = batch
          .filter((row) => validItemCodes.has(String(row.item_code)))
          .map((row) => ({
            itemCode: String(row.item_code),
            date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date),
            price: String(row.price),
            sourceBatchId: batchId,
          }));

        const skipped = batch.length - prices.length;
        if (skipped > 0) {
          rowsRejected += skipped;
        }

        if (prices.length === 0) continue;

        try {
          const inserted = await this.opendosmPricesRepo.createBatch(prices);
          rowsLoaded += inserted;
          // rows in prices[] that weren't inserted = duplicates (ON CONFLICT DO NOTHING)
          rowsSkipped += prices.length - inserted;
        } catch (err) {
          this.logger.warn(`Batch insert failed for import ${importId}: ${(err as Error).message}`);
          rowsRejected += prices.length;
        }

        // Persist progress after each batch so the admin UI stays current
        // during long-running imports (large files can take several minutes).
        await this.importsRepo.update(importId, {
          rowsRead,
          rowsLoaded,
          rowsRejected,
          rowsSkipped,
        } as any);
      }

      await this.importsRepo.update(importId, {
        status: 'completed',
        rowsRead,
        rowsLoaded,
        rowsRejected,
        rowsSkipped,
        finishedAt: new Date(),
      } as any);

      this.logger.log(
        `Import ${importId} completed: ${rowsLoaded} loaded, ${rowsRejected} rejected of ${rowsRead} read`,
      );
    } catch (error) {
      // Persist failure state before re-throwing so the DB record reflects the
      // actual outcome even if BullMQ retries the job or the worker crashes.
      await this.importsRepo.update(importId, {
        status: 'failed',
        rowsRead,
        rowsLoaded,
        rowsRejected,
        rowsSkipped,
        finishedAt: new Date(),
        errorSummary: (error as Error).message,
      } as any);

      throw error;
    }
  }
}
