import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsInt,
  IsEnum,
  MaxLength,
  Min,
} from 'class-validator';
import { CartStatus } from '@valuetrack/shared-types';

// ─── Cart DTOs ──────────────────────────────────────────────────────────────

export class CreateCartDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsEnum(CartStatus)
  @IsOptional()
  status?: CartStatus;
}

export class UpdateCartDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsEnum(CartStatus)
  @IsOptional()
  status?: CartStatus;
}

export class CartResponseDto {
  cartId!: string;
  userId!: string;
  name!: string;
  status!: string;
  createdAt!: Date;
  updatedAt!: Date;
}

// ─── Cart Item DTOs ─────────────────────────────────────────────────────────

export class AddCartItemDto {
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @IsInt()
  @Min(1)
  @IsOptional()
  quantity?: number;
}

export class UpdateCartItemDto {
  @IsInt()
  @Min(1)
  @IsNotEmpty()
  quantity!: number;
}

export class CartItemResponseDto {
  cartItemId!: string;
  cartId!: string;
  productId!: string;
  quantity!: number;
  createdAt!: Date;
  updatedAt!: Date;
}

// ─── Cart Detail DTOs ───────────────────────────────────────────────────────

export class CartDetailResponseDto {
  cartId!: string;
  userId!: string;
  name!: string;
  status!: string;
  items!: CartItemResponseDto[];
  createdAt!: Date;
  updatedAt!: Date;
}

// ─── Cart Comparison DTOs ───────────────────────────────────────────────────

export class ComparisonItemDto {
  productId!: string;
  brand!: string | null;
  unitLabel!: string | null;
  unitSize!: string | null;
  listingId!: string;
  price!: string;
  unitPrice!: string | null;
  unitPriceUnit!: string | null;
  available!: boolean;
}

export class RetailerComparisonDto {
  supermarketId!: string;
  supermarketName!: string;
  items!: ComparisonItemDto[];
  totalCost!: number;
  availableCount!: number;
  totalItems!: number;
}

export class CartComparisonResponseDto {
  cartId!: string;
  cartName!: string;
  retailers!: RetailerComparisonDto[];
}
