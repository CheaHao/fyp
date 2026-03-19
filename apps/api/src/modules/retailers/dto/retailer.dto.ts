import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  IsUUID,
  IsNumber,
  IsUrl,
  MaxLength,
} from 'class-validator';

// ─── Supermarket DTOs ───────────────────────────────────────────────────────

export class CreateSupermarketDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsUrl()
  @IsOptional()
  websiteUrl?: string;
}

export class UpdateSupermarketDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsUrl()
  @IsOptional()
  websiteUrl?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class SupermarketResponseDto {
  supermarketId!: string;
  name!: string;
  websiteUrl!: string | null;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}

// ─── Store DTOs ─────────────────────────────────────────────────────────────

export class CreateStoreDto {
  @IsUUID()
  @IsNotEmpty()
  supermarketId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsNumber()
  @IsOptional()
  lat?: number;

  @IsNumber()
  @IsOptional()
  lon?: number;

  @IsString()
  @IsOptional()
  openingHours?: string;
}

export class UpdateStoreDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsNumber()
  @IsOptional()
  lat?: number;

  @IsNumber()
  @IsOptional()
  lon?: number;

  @IsString()
  @IsOptional()
  openingHours?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class StoreResponseDto {
  storeId!: string;
  supermarketId!: string;
  name!: string;
  address!: string | null;
  lat!: number | null;
  lon!: number | null;
  openingHours!: string | null;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}

// ─── Product Listing DTOs ───────────────────────────────────────────────────
//
// DTOs for CRUD operations on product_listings — the junction table linking
// canonical products to supermarkets with retailer-specific data (SKU, URL,
// pack size, barcode). Created automatically by the ingestion pipeline
// (Steps 0-2) or manually by an admin.

export class CreateProductListingDto {
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @IsUUID()
  @IsNotEmpty()
  supermarketId!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  retailerSku?: string;

  @IsUrl()
  @IsOptional()
  sourceUrl?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  packSize?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  packUnit?: string;

  /** EAN-13 barcode from the retailer (populated by PandanAdapter Step 0) */
  @IsString()
  @IsOptional()
  @MaxLength(50)
  barcode?: string;
}

export class UpdateProductListingDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  retailerSku?: string;

  @IsUrl()
  @IsOptional()
  sourceUrl?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  packSize?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  packUnit?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  barcode?: string;
}

export class ProductListingResponseDto {
  productListingId!: string;
  productId!: string;
  supermarketId!: string;
  retailerSku!: string | null;
  sourceUrl!: string | null;
  packSize!: string | null;
  packUnit!: string | null;
  barcode!: string | null;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}
