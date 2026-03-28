import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsInt,
  IsEnum,
  MaxLength,
  Min,
  IsNumber,
} from 'class-validator';
import { CartStatus } from '@valuetrack/shared-types';

// ─── Cart DTOs ──────────────────────────────────────────────────────────────

export class CreateCartDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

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

// ─── Availability Check DTOs ────────────────────────────────────────────────

export class CheckAvailabilityRequestDto {
  @IsNumber()
  @IsNotEmpty()
  lat!: number;

  @IsNumber()
  @IsNotEmpty()
  lon!: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  radiusKm?: number;
}

export class AvailableItemDto {
  productId!: string;
  productName!: string;
  brand!: string | null;
  quantity!: number;
}

export class UnavailableItemDto {
  productId!: string;
  productName!: string;
  brand!: string | null;
  quantity!: number;
  cartItemId!: string;
}

export class AvailabilityResponseDto {
  cartId!: string;
  radiusKm!: number;
  availableCount!: number;
  unavailableCount!: number;
  available!: AvailableItemDto[];
  unavailable!: UnavailableItemDto[];
}

// ─── Cart Comparison DTOs (redesigned) ──────────────────────────────────────

export class ComparisonStoreDto {
  supermarketId!: string;
  supermarketName!: string;
  nearestStoreId!: string;
  storeName!: string;
  distanceKm!: number;
}

export class AssignmentDto {
  productId!: string;
  productName!: string;
  brand!: string | null;
  assignedSupermarketId!: string;
  assignedSupermarketName!: string;
  price!: string;
  unitPrice!: string | null;
  quantity!: number;
  lineTotal!: number;
}

export class ComparisonOptionDto {
  label!: 'cheapest' | 'nearest' | 'best_of_both';
  stores!: ComparisonStoreDto[];
  assignments!: AssignmentDto[];
  totalCost!: number;
  maxDistanceKm!: number;
  storeCount!: number;
  /** On the nearest option: how much more this costs vs cheapest (RM). Null if same combo. */
  extraCostVsCheapest!: number | null;
  /** On the cheapest option: how much farther this is vs nearest (km). Null if same combo. */
  extraDistanceKm!: number | null;
}

export class CartComparisonResponseDto {
  cartId!: string;
  cartName!: string;
  /** Lowest-totalCost combination. Label = 'cheapest' unless same as nearest. */
  cheapest!: ComparisonOptionDto | null;
  /** Lowest-maxDistanceKm combination. Null if identical to cheapest. */
  nearest!: ComparisonOptionDto | null;
}

// ─── Legacy DTOs kept for backward compatibility ─────────────────────────────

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
