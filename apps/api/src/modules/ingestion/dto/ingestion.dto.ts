import {
  IsOptional,
  IsString,
  IsUUID,
  IsEnum,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DiscoveredProductStatus } from '@valuetrack/shared-types';

export class TriggerIngestionDto {
  @IsUUID()
  @IsOptional()
  supermarketId?: string;
}

export class UpdateDiscoveredProductStatusDto {
  @IsEnum(DiscoveredProductStatus)
  status!: DiscoveredProductStatus;
}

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
