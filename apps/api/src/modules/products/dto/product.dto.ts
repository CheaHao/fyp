import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsBoolean,
  IsArray,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { DietaryTag } from '@valuetrack/shared-types';

/**
 * Product DTOs for the canonical products table.
 *
 * These DTOs are shared by admin CRUD endpoints AND the ingestion pipeline.
 * The barcode field in UpdateProductDto and ProductResponseDto is critical
 * to the Pandan scrape → barcode propagation → SARA eligibility flow.
 */

// ─── Category DTOs ──────────────────────────────────────────────────────────

export class CreateCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  categoryName!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  parentName?: string;
}

export class UpdateCategoryDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  categoryName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  parentName?: string;
}

export class CategoryResponseDto {
  categoryId!: string;
  categoryName!: string;
  parentName!: string | null;
}

// ─── Product DTOs ───────────────────────────────────────────────────────────

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsUUID()
  @IsOptional()
  categoryId?: string;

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

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsArray()
  @IsEnum(DietaryTag, { each: true })
  @Transform(({ value }) => value ?? [])
  @IsOptional()
  dietaryTags?: DietaryTag[];
}

export class UpdateProductDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsUUID()
  @IsOptional()
  categoryId?: string;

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

  @IsString()
  @IsOptional()
  imageUrl?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  /**
   * EAN/UPC barcode scraped from the product detail page.
   *
   * The ingestion pipeline (IngestionService Step 0/1) calls
   * ProductsService.update(id, { barcode }) to propagate barcodes from
   * product_listings up to the canonical products table.
   *
   * Once set, SaraEligibilitySyncService reads products.barcode to check
   * each product's eligibility against the MyKasih API.
   */
  @IsString()
  @IsOptional()
  @MaxLength(50)
  barcode?: string;

  @IsArray()
  @IsEnum(DietaryTag, { each: true })
  @Transform(({ value }) => value ?? [])
  @IsOptional()
  dietaryTags?: DietaryTag[];
}

export class ProductResponseDto {
  productId!: string;
  name!: string;
  categoryId!: string | null;
  brand!: string | null;
  unitLabel!: string | null;
  unitSize!: string | null;
  /** Barcode propagated from product_listings; null if never scraped from a retailer with barcodes. */
  barcode!: string | null;
  imageUrl!: string | null;
  dietaryTags!: string[];
  isActive!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}
