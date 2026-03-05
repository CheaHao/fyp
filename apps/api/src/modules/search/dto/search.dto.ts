import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsNumber,
  IsEnum,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SearchSortBy } from '@valuetrack/shared-types';

// ─── Search Query DTO ───────────────────────────────────────────────────────

export class SearchQueryDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  q!: string;

  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @IsUUID()
  @IsOptional()
  supermarketId?: string;

  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  minPrice?: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  maxPrice?: number;

  @IsEnum(SearchSortBy)
  @IsOptional()
  sort?: SearchSortBy;

  @IsNumber()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  @Type(() => Number)
  limit?: number;
}

// ─── Search Product Response ────────────────────────────────────────────────

export class SearchProductResponseDto {
  productId!: string;
  name!: string;
  brand!: string | null;
  unitLabel!: string | null;
  unitSize!: string | null;
  categoryId!: string | null;
  categoryName!: string | null;
  cheapestPrice!: number | null;
  cheapestRetailer!: string | null;
  retailerCount!: number;
  isActive!: boolean;
}

// ─── Search Result Response ─────────────────────────────────────────────────

export class SearchResultResponseDto {
  data!: SearchProductResponseDto[];
  total!: number;
  page!: number;
  limit!: number;
}
