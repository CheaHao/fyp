import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OpendosmImportsRepository } from '../repositories';
import {
  CreateOpendosmImportDto,
  UpdateOpendosmImportDto,
  OpendosmImportResponseDto,
} from '../dto';
import { OpendosmImport } from '../interfaces';

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(private readonly importsRepo: OpendosmImportsRepository) {}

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
      uploadedAt: record.uploadedAt,
      startedAt: record.startedAt,
      finishedAt: record.finishedAt,
      errorSummary: record.errorSummary,
      createdAt: record.createdAt,
    };
  }
}
