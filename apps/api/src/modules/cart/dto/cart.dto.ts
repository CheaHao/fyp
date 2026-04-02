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
  label!: 'cheapest' | 'nearest' | 'fewest_stops';
  /** All criteria this option satisfies (e.g. ['cheapest', 'fewest_stops']). */
  tags!: ('cheapest' | 'nearest' | 'fewest_stops')[];
  stores!: ComparisonStoreDto[];
  assignments!: AssignmentDto[];
  totalCost!: number;
  maxDistanceKm!: number;
  totalDistanceKm!: number;
  storeCount!: number;
  /** How much more this costs vs the cheapest option (RM). Null on cheapest itself. */
  extraCostVsCheapest!: number | null;
  /** How much farther this is vs the nearest option (km). Null on nearest itself. */
  extraDistanceKm!: number | null;
  /** How many more stops this has vs the fewest-stops option. Null on fewest_stops itself. */
  extraStopsVsFewest!: number | null;
}

export class CartComparisonResponseDto {
  cartId!: string;
  cartName!: string;
  /** Lowest-totalCost combination. */
  cheapest!: ComparisonOptionDto | null;
  /** Lowest-maxDistanceKm combination. Null if same subset as cheapest. */
  nearest!: ComparisonOptionDto | null;
  /** Fewest-stores combination. Null if same subset as cheapest or nearest. */
  fewestStops!: ComparisonOptionDto | null;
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
