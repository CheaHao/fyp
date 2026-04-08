import { IsNotEmpty, IsOptional, IsString, IsEnum, IsInt, MaxLength, Min } from 'class-validator';
import { ImportStatus } from '@valuetrack/shared-types';

// ─── Create / Update DTOs ───────────────────────────────────────────────────

export class CreateOpendosmImportDto {
  @IsString()
  @IsNotEmpty()
  filePath!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileName!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  datasetVersion?: string;
}

export class UpdateOpendosmImportDto {
  @IsEnum(ImportStatus)
  @IsOptional()
  status?: ImportStatus;

  @IsInt()
  @IsOptional()
  @Min(0)
  rowsRead?: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  rowsLoaded?: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  rowsRejected?: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  rowsSkipped?: number;

  @IsString()
  @IsOptional()
  errorSummary?: string;
}

// ─── Response DTO ───────────────────────────────────────────────────────────

export class OpendosmImportResponseDto {
  opendosmImportId!: string;
  jobRunId!: string | null;
  userId!: string;
  filePath!: string;
  fileName!: string;
  datasetVersion!: string | null;
  status!: string;
  rowsRead!: number | null;
  rowsLoaded!: number | null;
  rowsRejected!: number | null;
  rowsSkipped!: number | null;
  uploadedAt!: Date;
  startedAt!: Date | null;
  finishedAt!: Date | null;
  errorSummary!: string | null;
  createdAt!: Date;
}

// ─── Query DTOs ─────────────────────────────────────────────────────────────

export class ImportsQueryDto {
  @IsOptional()
  @IsEnum(ImportStatus)
  status?: ImportStatus;

  @IsOptional()
  @IsString()
  page?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}
