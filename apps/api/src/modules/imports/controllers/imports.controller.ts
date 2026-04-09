// ─── OPENDOSM IMPORT PIPELINE — HTTP ENTRY POINTS ───────────────────────────
//
// ImportsController exposes the full OpenDOSM import pipeline via HTTP:
//
//   1A. Sync upload (lookup_item catalog):
//       POST /imports/opendosm/lookup-item
//       Accepts lookup_item.parquet (≤50MB). Multer saves the file to disk,
//       ImportsService.uploadLookupItem() parses it via ParquetParserService
//       and upserts all rows into opendosm_items. Returns immediately with count.
//
//   1B. Async upload (pricecatcher staging):
//       POST /imports/opendosm/pricecatcher
//       Accepts pricecatcher_YYYY-MM.parquet (≤500MB). Multer saves the file,
//       ImportsService.uploadPricecatcher() creates an opendosm_imports record
//       and enqueues a BullMQ job. Returns 201 immediately; the worker streams
//       the file in the background and writes to opendosm_prices (staging table).
//
//   2. Async pipeline (Stage 2 + Stage 3 — primary UI entry point):
//      POST /imports/opendosm/run-pipeline
//      Queries all completed opendosm_imports uploads then enqueues a single
//      'opendosm-pipeline' BullMQ job. The worker runs matchAll() followed
//      immediately by importFromUploads(), guaranteeing matching completes
//      before price import begins.
//
//   3. Mapping admin endpoints:
//      GET  /imports/opendosm/mappings          → paginated pending_review items
//      PATCH /imports/opendosm/mappings/:id     → approve or reject a mapping
//      These support the human review step that gates which items flow into
//      the canonical price_histories table.
//
//   (Advanced — not exposed in the UI)
//   4. Async matching only:
//      POST /imports/opendosm/match
//      Enqueues only Stage 2 (matchAll). Useful for re-running matching
//      without triggering a price import.
//
//   5. Async price import only:
//      POST /imports/opendosm/price-import
//      Enqueues only Stage 3 (importFromUploads). Useful for re-running
//      price import after approving additional mappings.
//
// File storage:
//   Both upload endpoints use the shared opendosmStorage (Multer diskStorage)
//   which saves files to uploads/opendosm/{timestamp}-{uuid}.parquet.
//   The parquetFileFilter rejects any file without a .parquet extension
//   before it reaches the controller handler.
//
// Auth: All routes require JWT + STAFF_AND_ABOVE role (no public access).
// ─────────────────────────────────────────────────────────────────────────────

import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import { ImportsService } from '../services';
import { CreateOpendosmImportDto, UpdateOpendosmImportDto, UploadOpendosmFileDto } from '../dto';
import { ProductOpendosmMappingsRepository, OpendosmImportsRepository } from '../repositories';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { QueueName, MappingStatus } from '@valuetrack/shared-types';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { STAFF_AND_ABOVE } from '@common/constants/permissions';

/**
 * Multer disk storage for OpenDOSM parquet uploads.
 *
 * Files are saved to uploads/opendosm/{timestamp}-{uuid}.parquet.
 * The timestamp prefix enables chronological sorting by filename.
 * The UUID suffix prevents collisions when two admins upload simultaneously.
 * The original extension is preserved to maintain the .parquet type for
 * downstream file-type validation.
 */
const opendosmStorage = diskStorage({
  destination: join(process.cwd(), 'uploads', 'opendosm'),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${randomUUID()}${extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

/**
 * Multer file filter — rejects any upload that isn't a .parquet file.
 * This prevents accidentally uploading CSVs or other formats that would
 * cause hyparquet to fail with a misleading error inside the service layer.
 */
const parquetFileFilter = (
  _req: any,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (extname(file.originalname).toLowerCase() !== '.parquet') {
    cb(new BadRequestException('Only .parquet files are allowed'), false);
  } else {
    cb(null, true);
  }
};

@Controller('imports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...STAFF_AND_ABOVE)
export class ImportsController {
  constructor(
    private readonly importsService: ImportsService,
    private readonly mappingsRepo: ProductOpendosmMappingsRepository,
    private readonly opendosmImportsRepo: OpendosmImportsRepository,
    @InjectQueue(QueueName.IMPORT) private readonly importQueue: Queue,
  ) {}

  @Post()
  async create(@CurrentUser('userId') userId: string, @Body() dto: CreateOpendosmImportDto) {
    return this.importsService.create(userId, dto);
  }

  @Get()
  async findAll(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.importsService.findAll({
      status,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.importsService.findById(id);
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOpendosmImportDto) {
    return this.importsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.importsService.delete(id);
  }

  // ─── OpenDOSM Parquet Upload Endpoints ──────────────────────────────────

  /**
   * Stage 1 (synchronous) — Upload lookup_item.parquet product catalog.
   *
   * Parses the file immediately in the request handler and upserts all rows
   * into the opendosm_items table. Returns the count of upserted rows.
   *
   * This is synchronous because lookup_item.parquet is small (~756 rows, ~50KB).
   * The caller receives the result before the HTTP connection closes.
   *
   * File limit: 50MB (generous — actual files are ~50KB).
   * After upload: file stays on disk at uploads/opendosm/ (not auto-deleted).
   */
  @Post('opendosm/lookup-item')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: opendosmStorage,
      fileFilter: parquetFileFilter,
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    }),
  )
  async uploadLookupItem(
    @CurrentUser('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.importsService.uploadLookupItem(userId, file);
  }

  /**
   * Stage 1 async variant — Upload pricecatcher_YYYY-MM.parquet price data.
   *
   * Does NOT parse immediately. Instead:
   *   1. Multer saves the file to disk (uploads/opendosm/).
   *   2. An opendosm_imports record is created with status='processing'.
   *   3. A BullMQ job is enqueued to the IMPORT queue.
   *   4. This handler returns 201 immediately with the import record.
   *
   * The worker (OpendosmImportProcessor) then:
   *   - Streams the parquet in 1000-row batches
   *   - Filters rows against valid item_codes (FK safety)
   *   - Writes to opendosm_prices staging table
   *   - Updates opendosm_imports progress and final status
   *
   * File limit: 500MB — pricecatcher files range from 5MB to ~250MB per month.
   * Optional datasetVersion field tags the import record for lineage tracking.
   */
  @Post('opendosm/pricecatcher')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: opendosmStorage,
      fileFilter: parquetFileFilter,
      limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
    }),
  )
  async uploadPricecatcher(
    @CurrentUser('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadOpendosmFileDto,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.importsService.uploadPricecatcher(userId, file, dto.datasetVersion);
  }

  // ─── OpenDOSM Mapping Admin Endpoints ─────────────────────────────────
  //
  // These endpoints support the human review step between Stage 2 (fuzzy match)
  // and Stage 3 (price history import). Admins review pending_review mappings
  // and approve/reject them. Only approved mappings flow into price_histories.

  /**
   * List product-opendosm mappings with pagination.
   *
   * Defaults to status=pending_review — the primary queue for admin review.
   * The response includes JOINed itemName (Malay, from opendosm_items) and
   * productName (English, from products) so reviewers can judge match quality
   * without looking up each item individually.
   */
  @Get('opendosm/mappings')
  async getMappings(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const mappingStatus = status || MappingStatus.PENDING_REVIEW;
    return this.mappingsRepo.findByStatus(
      mappingStatus,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  /**
   * Approve or reject a pending_review mapping.
   *
   * Status must be 'approved' or 'rejected' (not 'pending_review' — that is the
   * initial state set by the matching pipeline, not a valid transition target).
   * Optional adminNotes allows reviewers to document their reasoning.
   *
   * Approving a mapping makes it eligible for the next
   * POST /imports/opendosm/price-import run, which imports price data from
   * pricecatcher files into price_histories.
   */
  @Patch('opendosm/mappings/:id')
  async updateMapping(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { status: string; adminNotes?: string },
  ) {
    const validStatuses = [MappingStatus.APPROVED, MappingStatus.REJECTED];
    if (!validStatuses.includes(body.status as MappingStatus)) {
      throw new BadRequestException(`Status must be one of: ${validStatuses.join(', ')}`);
    }
    const updated = await this.mappingsRepo.updateStatus(id, body.status, body.adminNotes);
    if (!updated) {
      throw new BadRequestException(`Mapping ${id} not found`);
    }
    return updated;
  }

  // ─── OpenDOSM Pipeline Action Endpoints ─────────────────────────────────

  /**
   * Stage 2 + 3 — Run the full pipeline in one shot (primary UI entry point).
   *
   * Queries all completed opendosm_imports uploads, then enqueues a single
   * 'opendosm-pipeline' BullMQ job. The worker runs these two steps in order:
   *   1. matchAll()           — translate + fuzzy-match opendosm_items → mappings
   *   2. importFromUploads()  — write approved prices into price_histories
   *
   * Sequential execution within one job guarantees that matching (and any new
   * auto_approved mappings it creates) completes before the price import reads
   * the mappings table.
   *
   * Resume-safe: files already imported are skipped by importFromUploads().
   * Idempotent matching: items already mapped are skipped by matchAll().
   */
  @Post('opendosm/run-pipeline')
  async triggerPipeline() {
    const allUploads = [];
    let page = 1;
    const limit = 100;

    // Fetch all completed uploads (paginated to avoid memory issues)
    while (true) {
      const result = await this.opendosmImportsRepo.findAll({ status: 'completed', page, limit });
      allUploads.push(...result.data);
      if (allUploads.length >= result.total) break;
      page++;
    }

    if (allUploads.length === 0) {
      throw new BadRequestException(
        'No completed pricecatcher uploads found. Upload at least one pricecatcher file before running the pipeline.',
      );
    }

    const uploads = allUploads.map((record) => ({
      filePath: record.filePath,
      fileName: record.fileName,
      datasetVersion: record.datasetVersion ?? null,
    }));

    const job = await this.importQueue.add('opendosm-pipeline', { uploads });
    return {
      message: 'Pipeline job enqueued — matching then price import will run sequentially',
      jobId: job.id,
      filesQueued: uploads.length,
    };
  }

  /**
   * Stage 2 only — Translate + fuzzy-match (advanced, not exposed in the UI).
   *
   * Enqueues only matchAll(). Useful for re-running matching without
   * triggering a full price import, e.g. after manually editing mappings.
   */
  @Post('opendosm/match')
  async triggerMatch() {
    const job = await this.importQueue.add('opendosm-match', {});
    return { message: 'Matching job enqueued', jobId: job.id };
  }

  /**
   * Stage 3 only — Price history import (advanced, not exposed in the UI).
   *
   * Enqueues only importFromUploads(). Useful for re-running price import
   * after approving additional pending_review mappings.
   *
   * Resume-safe: files whose batchId already exists in price_histories are
   * skipped automatically by importFromUploads().
   */
  @Post('opendosm/price-import')
  async triggerPriceImport() {
    const allUploads = [];
    let page = 1;
    const limit = 100;

    // Fetch all completed uploads (paginated to avoid memory issues)
    while (true) {
      const result = await this.opendosmImportsRepo.findAll({ status: 'completed', page, limit });
      allUploads.push(...result.data);
      if (allUploads.length >= result.total) break;
      page++;
    }

    if (allUploads.length === 0) {
      throw new BadRequestException('No completed imports found to process');
    }

    const uploads = allUploads.map((record) => ({
      filePath: record.filePath,
      fileName: record.fileName,
      datasetVersion: record.datasetVersion ?? null,
    }));

    const job = await this.importQueue.add('opendosm-price-import', { uploads });
    return {
      message: 'Price import job enqueued',
      jobId: job.id,
      filesQueued: uploads.length,
    };
  }
}
