// ─── Ingestion DTOs ─────────────────────────────────────────────────────────────
//
// Request/response DTOs for the ingestion and discovered-products endpoints.
// Validated via class-validator decorators; transformed via class-transformer.
// ─────────────────────────────────────────────────────────────────────────────

import {
  IsOptional,
  IsString,
  IsUUID,
  IsEnum,
  IsInt,
  IsArray,
  Min,
  Max,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { DiscoveredProductStatus } from '@valuetrack/shared-types';

export function normalizeDiscoveredProductStatus(
  value: unknown,
): DiscoveredProductStatus | undefined {
  if (typeof value !== 'string') {
    return value as DiscoveredProductStatus | undefined;
  }

  const normalized = value.trim().toLowerCase();

  switch (normalized) {
    case '':
    case 'all':
      return undefined;
    case DiscoveredProductStatus.PENDING:
      return DiscoveredProductStatus.PENDING;
    case DiscoveredProductStatus.APPROVED:
    case 'converted':
    case 'linked':
      return DiscoveredProductStatus.APPROVED;
    case DiscoveredProductStatus.DISMISSED:
      return DiscoveredProductStatus.DISMISSED;
    default:
      return normalized as DiscoveredProductStatus;
  }
}

/** Body for POST /ingestion/trigger — optionally target a single retailer. */
export class TriggerIngestionDto {
  /** If set, only scrape this supermarket; otherwise scrape all active adapters. */
  @IsUUID()
  @IsOptional()
  supermarketId?: string;
}

/** Body for PATCH /discovered-products/:id/status — approve or dismiss. */
export class UpdateDiscoveredProductStatusDto {
  @Transform(({ value }) => normalizeDiscoveredProductStatus(value))
  @IsEnum(DiscoveredProductStatus)
  status!: DiscoveredProductStatus;
}

/** Query string for GET /discovered-products — filter + paginate the review queue. */
export class DiscoveredProductQueryDto {
  @Transform(({ value }) => normalizeDiscoveredProductStatus(value))
  @IsEnum(DiscoveredProductStatus)
  @IsOptional()
  status?: DiscoveredProductStatus;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number;
}

/** Body for POST /ingestion/seed — trigger the product seeding pipeline. */
export class TriggerSeedDto {
  @IsUUID()
  baselineSupermarketId!: string;
}

/** Flat response shape returned by discovered-products endpoints. */
export class DiscoveredProductResponseDto {
  discoveredProductId!: string;
  supermarketId!: string;
  retailerSku!: string;
  name!: string;
  brand!: string | null;
  price!: string | null;
  sourceUrl!: string | null;
  categoryHint!: string | null;
  imageUrl!: string | null;
  status!: string;
  matchCandidateProductId!: string | null;
  matchCandidateName!: string | null;
  matchCandidateBrand!: string | null;
  discoveredAt!: Date;
  reviewedAt!: Date | null;
  createdAt!: Date;
  updatedAt!: Date;
}

/** Body for PUT /discovered-products/:id — update a discovered product. */
export class UpdateDiscoveredProductDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  brand?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  price?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  categoryHint?: string;

  @IsString()
  @IsOptional()
  sourceUrl?: string;

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  barcode?: string;
}

/** Body for POST /discovered-products/:id/convert — convert to a new canonical product. */
export class ConvertDiscoveredProductDto {
  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  brand?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  unitLabel?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  unitSize?: string;
}

/** Body for POST /discovered-products/:id/link — link to an existing product. */
export class LinkDiscoveredProductDto {
  @IsUUID()
  productId!: string;
}

/** Body for POST /discovered-products/bulk-convert. */
export class BulkConvertDto {
  @IsArray()
  @IsUUID('4', { each: true })
  discoveredProductIds!: string[];
}

/** Body for POST /discovered-products/bulk-link. */
export class BulkLinkDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkLinkItem)
  items!: BulkLinkItem[];
}

export class BulkLinkItem {
  @IsUUID()
  discoveredProductId!: string;

  @IsUUID()
  productId!: string;
}
