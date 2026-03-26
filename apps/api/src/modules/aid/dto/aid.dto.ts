/**
 * Aid Module DTOs — Data Transfer Objects for government aid management.
 *
 * Covers three entity groups:
 * 1. Aid Programs        — top-level program metadata (e.g. SARA, BSH)
 * 2. Product Eligibility — links products to programs with eligible flag
 * 3. Supermarket Eligibility — links supermarkets to programs with eligible flag
 *
 * The AidSource enum (from shared-types) indicates how an eligibility record
 * was created: 'manual' for admin CRUD, 'mykasih' for SARA sync, etc.
 */
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsBoolean,
  IsEnum,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { AidSource } from '@valuetrack/shared-types';

// ─── Aid Program DTOs ───────────────────────────────────────────────────────

export class CreateAidProgramDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateAidProgramDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;
}

export class AidProgramResponseDto {
  aidProgramId!: string;
  name!: string;
  description!: string | null;
  createdAt!: Date;
}

export class AidProgramDetailResponseDto extends AidProgramResponseDto {
  productEligibility!: AidProductEligibilityResponseDto[];
  supermarketEligibility!: AidSupermarketEligibilityResponseDto[];
}

// ─── Aid Product Eligibility DTOs ───────────────────────────────────────────
// Written to by both:
// • AidEligibilityService (manual admin CRUD with Redis caching)
// • SaraEligibilitySyncService (automated bulk sync from MyKasih API)

export class CreateAidProductEligibilityDto {
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @IsBoolean()
  @IsOptional()
  eligible?: boolean;

  @IsDateString()
  @IsOptional()
  effectiveFrom?: string;

  @IsDateString()
  @IsOptional()
  effectiveTo?: string;

  @IsEnum(AidSource)
  @IsOptional()
  source?: AidSource;
}

export class UpdateAidProductEligibilityDto {
  @IsBoolean()
  @IsOptional()
  eligible?: boolean;

  @IsDateString()
  @IsOptional()
  effectiveFrom?: string;

  @IsDateString()
  @IsOptional()
  effectiveTo?: string;

  @IsEnum(AidSource)
  @IsOptional()
  source?: AidSource;
}

export class AidProductEligibilityResponseDto {
  aidProductEligibilityId!: string;
  aidProgramId!: string;
  productId!: string;
  productName!: string;
  eligible!: boolean;
  effectiveFrom!: string | null;
  effectiveTo!: string | null;
  source!: string | null;
  updatedAt!: Date;
}

// ─── Aid Supermarket Eligibility DTOs ───────────────────────────────────────

export class CreateAidSupermarketEligibilityDto {
  @IsUUID()
  @IsNotEmpty()
  supermarketId!: string;

  @IsBoolean()
  @IsOptional()
  eligible?: boolean;

  @IsDateString()
  @IsOptional()
  effectiveFrom?: string;

  @IsDateString()
  @IsOptional()
  effectiveTo?: string;

  @IsEnum(AidSource)
  @IsOptional()
  source?: AidSource;
}

export class UpdateAidSupermarketEligibilityDto {
  @IsBoolean()
  @IsOptional()
  eligible?: boolean;

  @IsDateString()
  @IsOptional()
  effectiveFrom?: string;

  @IsDateString()
  @IsOptional()
  effectiveTo?: string;

  @IsEnum(AidSource)
  @IsOptional()
  source?: AidSource;
}

export class AidSupermarketEligibilityResponseDto {
  aidSupermarketEligibilityId!: string;
  aidProgramId!: string;
  supermarketId!: string;
  eligible!: boolean;
  effectiveFrom!: string | null;
  effectiveTo!: string | null;
  source!: string | null;
  updatedAt!: Date;
}

// ─── Query DTOs ─────────────────────────────────────────────────────────────
// Used by GET endpoints to optionally include expired eligibility records.

export class EligibilityQueryDto {
  @IsOptional()
  @IsString()
  includeExpired?: string; // 'true' to include expired records
}
