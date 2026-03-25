import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsNumber,
  IsEnum,
  IsDateString,
  IsArray,
  ValidateNested,
  ArrayMinSize,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TransactionSource } from '@valuetrack/shared-types';

// ─── Spending Item DTOs ─────────────────────────────────────────────────────

export class CreateSpendingItemDto {
  @IsUUID()
  @IsOptional()
  productId?: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @IsNotEmpty()
  quantity!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsNotEmpty()
  unitPrice!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsNotEmpty()
  lineTotal!: number;
}

export class SpendingItemResponseDto {
  spendingItemId!: string;
  spendingTransactionId!: string;
  productId!: string | null;
  quantity!: number;
  unitPrice!: number;
  lineTotal!: number;
  product!: {
    name: string;
    imageUrl: string | null;
    categoryName: string | null;
    isAidEligible: boolean;
  } | null;
}

// ─── Spending Transaction DTOs ──────────────────────────────────────────────

export class CreateSpendingTransactionDto {
  @IsUUID()
  @IsOptional()
  storeId?: string;

  @IsDateString()
  @IsNotEmpty()
  occurredAt!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsNotEmpty()
  totalAmount!: number;

  @IsString()
  @IsOptional()
  @MaxLength(3)
  currency?: string;

  @IsEnum(TransactionSource)
  @IsNotEmpty()
  source!: TransactionSource;

  @IsArray()
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @Type(() => CreateSpendingItemDto)
  items!: CreateSpendingItemDto[];
}

export class UpdateSpendingTransactionDto {
  @IsUUID()
  @IsOptional()
  storeId?: string;

  @IsDateString()
  @IsOptional()
  occurredAt?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  totalAmount?: number;

  @IsString()
  @IsOptional()
  @MaxLength(3)
  currency?: string;

  @IsEnum(TransactionSource)
  @IsOptional()
  source?: TransactionSource;

  @IsArray()
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  @Type(() => CreateSpendingItemDto)
  @IsOptional()
  items?: CreateSpendingItemDto[];
}

export class SpendingTransactionResponseDto {
  spendingTransactionId!: string;
  userId!: string;
  storeId!: string | null;
  occurredAt!: Date;
  totalAmount!: number;
  currency!: string;
  source!: string;
  items!: SpendingItemResponseDto[];
  createdAt!: Date;
}

// ─── Analytics Query DTOs ───────────────────────────────────────────────────

export class AnalyticsQueryDto {
  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsString()
  @IsOptional()
  @IsEnum(['monthly', 'weekly'])
  period?: 'monthly' | 'weekly';

  @IsUUID()
  @IsOptional()
  userId?: string; // admin override
}

// ─── Analytics Response DTOs ────────────────────────────────────────────────

export class MonthlySummaryResponseDto {
  month!: string;
  totalAmount!: number;
  transactionCount!: number;
}

export class CategoryBreakdownResponseDto {
  categoryId!: string | null;
  categoryName!: string | null;
  totalAmount!: number;
  itemCount!: number;
  percentage!: number;
}

export class StoreBreakdownResponseDto {
  storeId!: string | null;
  storeName!: string | null;
  supermarketName!: string | null;
  totalAmount!: number;
  transactionCount!: number;
  percentage!: number;
}

export class SpendingTrendResponseDto {
  period!: string;
  totalAmount!: number;
  transactionCount!: number;
  averagePerTransaction!: number;
}
