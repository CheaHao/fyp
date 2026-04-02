import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  IsNumber,
  IsArray,
  ValidateNested,
  MaxLength,
  IsEnum,
  IsInt,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PriceSource } from '@valuetrack/shared-types';

// ─── Current Price DTOs ─────────────────────────────────────────────────────

export class CreateCurrentPriceDto {
  @IsUUID()
  @IsNotEmpty()
  productListingId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsNotEmpty()
  price!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsOptional()
  unitPrice?: number;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  unitPriceUnit?: string;

  @IsString()
  @IsOptional()
  @MaxLength(3)
  currency?: string;

  @IsDateString()
  @IsNotEmpty()
  observedAt!: string;
}

export class UpdateCurrentPriceDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsOptional()
  price?: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsOptional()
  unitPrice?: number;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  unitPriceUnit?: string;

  @IsDateString()
  @IsOptional()
  observedAt?: string;
}

export class CurrentPriceResponseDto {
  currentPriceId!: string;
  productListingId!: string;
  productName!: string | null;
  supermarketName!: string | null;
  price!: string;
  unitPrice!: string | null;
  unitPriceUnit!: string | null;
  currency!: string;
  observedAt!: Date;
  updatedAt!: Date;
}

// ─── Price History DTOs ─────────────────────────────────────────────────────

export class CreatePriceHistoryDto {
  @IsUUID()
  @IsNotEmpty()
  productListingId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsNotEmpty()
  price!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsOptional()
  unitPrice?: number;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  unitPriceUnit?: string;

  @IsString()
  @IsOptional()
  @MaxLength(3)
  currency?: string;

  @IsDateString()
  @IsNotEmpty()
  observedAt!: string;

  @IsEnum(PriceSource)
  @IsNotEmpty()
  source!: PriceSource;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  sourceBatchId?: string;
}

export class CreatePriceHistoryBatchDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePriceHistoryDto)
  items!: CreatePriceHistoryDto[];
}

export class PriceHistoryQueryDto {
  @IsUUID()
  @IsOptional()
  productListingId?: string;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;
}

export class PriceHistoryResponseDto {
  priceHistoryId!: string;
  productListingId!: string;
  price!: string;
  unitPrice!: string | null;
  unitPriceUnit!: string | null;
  currency!: string;
  observedAt!: Date;
  source!: string;
  sourceBatchId!: string | null;
}

export class DailyPriceHistoryDto {
  date!: string;
  price!: string;
  currency!: string;
}

// ─── Price Prediction DTOs ──────────────────────────────────────────────────

export class CreatePricePredictionDto {
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @IsInt()
  @Min(1)
  horizonDays!: number;

  @IsDateString()
  @IsNotEmpty()
  predictedAt!: string;

  @IsDateString()
  @IsNotEmpty()
  targetDate!: string;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsNotEmpty()
  yhat!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsOptional()
  yhatLower?: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsOptional()
  yhatUpper?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  modelName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  modelVersion!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  datasetVersion?: string;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsNotEmpty()
  basePrice!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsNotEmpty()
  pctChange!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsOptional()
  pctChangeLower?: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  @IsOptional()
  pctChangeUpper?: number;
}

export class PricePredictionResponseDto {
  pricePredictionId!: string;
  productId!: string;
  horizonDays!: number;
  predictedAt!: Date;
  targetDate!: string;
  yhat!: string;
  yhatLower!: string | null;
  yhatUpper!: string | null;
  modelName!: string;
  modelVersion!: string;
  datasetVersion!: string | null;
  basePrice!: string;
  pctChange!: string;
  pctChangeLower!: string | null;
  pctChangeUpper!: string | null;
}

// ─── Forecast Trigger DTO ───────────────────────────────────────────────────

export class TriggerForecastDto {
  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  productIds?: string[];
}
