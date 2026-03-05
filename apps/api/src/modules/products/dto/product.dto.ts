import { IsNotEmpty, IsOptional, IsString, IsUUID, IsBoolean, MaxLength } from 'class-validator';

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

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class ProductResponseDto {
  productId!: string;
  name!: string;
  categoryId!: string | null;
  brand!: string | null;
  unitLabel!: string | null;
  unitSize!: string | null;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}
