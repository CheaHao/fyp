// ─── Ingestion DTOs ─────────────────────────────────────────────────────────────
//
// Request/response DTOs for the ingestion and discovered-products endpoints.
// Validated via class-validator decorators; transformed via class-transformer.
// ─────────────────────────────────────────────────────────────────────────────

import { IsOptional, IsString, IsUUID, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { DiscoveredProductStatus } from '@valuetrack/shared-types';

/** Body for POST /ingestion/trigger — optionally target a single retailer. */
export class TriggerIngestionDto {
  /** If set, only scrape this supermarket; otherwise scrape all active adapters. */
  @IsUUID()
  @IsOptional()
  supermarketId?: string;
}

/** Body for PATCH /discovered-products/:id/status — approve or dismiss. */
export class UpdateDiscoveredProductStatusDto {
  @IsEnum(DiscoveredProductStatus)
  status!: DiscoveredProductStatus;
}

/** Query string for GET /discovered-products — filter + paginate the review queue. */
export class DiscoveredProductQueryDto {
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
  discoveredAt!: Date;
  reviewedAt!: Date | null;
  createdAt!: Date;
  updatedAt!: Date;
}
