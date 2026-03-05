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

export class EligibilityQueryDto {
  @IsOptional()
  @IsString()
  includeExpired?: string; // 'true' to include expired records
}
