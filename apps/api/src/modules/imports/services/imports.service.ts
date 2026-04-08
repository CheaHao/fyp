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
   * Sync flow: parse lookup_item parquet and upsert all items immediately.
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
   * Async flow: save pricecatcher file, create import record, enqueue job.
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
   * Called by the worker processor. Streams pricecatcher parquet in batches.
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
      // Pre-load valid item codes to filter out FK violations
      const allItems = await this.opendosmItemsRepo.findAll();
      const validItemCodes = new Set(allItems.map((i) => i.itemCode));
      this.logger.log(`Loaded ${validItemCodes.size} valid item codes for FK filtering`);

      for await (const batch of this.parquetParser.parsePricecatcher(record.filePath)) {
        rowsRead += batch.length;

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
          rowsSkipped += prices.length - inserted;
        } catch (err) {
          this.logger.warn(`Batch insert failed for import ${importId}: ${(err as Error).message}`);
          rowsRejected += prices.length;
        }

        // Update progress periodically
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
