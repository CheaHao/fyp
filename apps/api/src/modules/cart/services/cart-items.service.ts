import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CartItemsRepository } from '../repositories';
import { ProductsService } from '@modules/products/services';
import { ProductListingsService } from '@modules/retailers/services';
import { SupermarketsService } from '@modules/retailers/services';
import { CurrentPricesService } from '@modules/pricing/services';
import {
  AddCartItemDto,
  UpdateCartItemDto,
  CartItemResponseDto,
  CartComparisonResponseDto,
  RetailerComparisonDto,
  ComparisonItemDto,
} from '../dto';
import { CartItem, RetailerPriceComparison } from '../interfaces';

@Injectable()
export class CartItemsService {
  private readonly logger = new Logger(CartItemsService.name);

  constructor(
    private readonly cartItemsRepository: CartItemsRepository,
    private readonly productsService: ProductsService,
    private readonly productListingsService: ProductListingsService,
    private readonly supermarketsService: SupermarketsService,
    private readonly currentPricesService: CurrentPricesService,
  ) {}

  async addItem(cartId: string, dto: AddCartItemDto): Promise<CartItemResponseDto> {
    // Validate product exists (throws NotFoundException if not)
    await this.productsService.findById(dto.productId);

    const item = await this.cartItemsRepository.upsert({
      cartId,
      productId: dto.productId,
      quantity: dto.quantity ?? 1,
    });

    return this.toResponseDto(item);
  }

  async updateItem(cartItemId: string, dto: UpdateCartItemDto): Promise<CartItemResponseDto> {
    const existing = await this.cartItemsRepository.findById(cartItemId);
    if (!existing) {
      throw new NotFoundException(`Cart item ${cartItemId} not found`);
    }

    const updated = await this.cartItemsRepository.update(cartItemId, {
      quantity: dto.quantity,
    });

    return this.toResponseDto(updated!);
  }

  async removeItem(cartItemId: string): Promise<void> {
    const existing = await this.cartItemsRepository.findById(cartItemId);
    if (!existing) {
      throw new NotFoundException(`Cart item ${cartItemId} not found`);
    }

    await this.cartItemsRepository.delete(cartItemId);
  }

  async clearCart(cartId: string): Promise<number> {
    return this.cartItemsRepository.deleteByCartId(cartId);
  }

  /**
   * Cross-retailer price comparison for all items in a cart.
   * For each product in the cart, fetches all product listings across supermarkets,
   * then fetches the current price for each listing. Groups results by supermarket,
   * sorted by total cost ascending (cheapest first).
   */
  async compare(cartId: string, cartName: string): Promise<CartComparisonResponseDto> {
    const items = await this.cartItemsRepository.findByCartId(cartId);

    if (items.length === 0) {
      return { cartId, cartName, retailers: [] };
    }

    // Map: supermarketId → { supermarketName, items[] }
    const retailerMap = new Map<
      string,
      {
        supermarketName: string;
        items: ComparisonItemDto[];
        totalCost: number;
        availableCount: number;
      }
    >();

    for (const item of items) {
      // Fetch product details for display
      const product = await this.productsService.findById(item.productId);

      // Fetch all listings for this product (use large limit to get all)
      const { data: listings } = await this.productListingsService.findByProductId(
        item.productId,
        1,
        1000,
      );

      for (const listing of listings) {
        // Ensure supermarket entry exists
        if (!retailerMap.has(listing.supermarketId)) {
          const supermarket = await this.supermarketsService.findById(listing.supermarketId);
          retailerMap.set(listing.supermarketId, {
            supermarketName: supermarket.name,
            items: [],
            totalCost: 0,
            availableCount: 0,
          });
        }

        const retailerEntry = retailerMap.get(listing.supermarketId)!;

        // Try to get current price for this listing
        try {
          const price = await this.currentPricesService.findByListingId(listing.productListingId);

          const itemCost = parseFloat(price.price) * item.quantity;

          retailerEntry.items.push({
            productId: item.productId,
            brand: product.brand,
            unitLabel: product.unitLabel,
            unitSize: product.unitSize,
            listingId: listing.productListingId,
            price: price.price,
            unitPrice: price.unitPrice,
            unitPriceUnit: price.unitPriceUnit,
            available: true,
          });

          retailerEntry.totalCost += itemCost;
          retailerEntry.availableCount += 1;
        } catch (error) {
          // No current price for this listing — mark as unavailable
          if (error instanceof NotFoundException) {
            retailerEntry.items.push({
              productId: item.productId,
              brand: product.brand,
              unitLabel: product.unitLabel,
              unitSize: product.unitSize,
              listingId: listing.productListingId,
              price: '0',
              unitPrice: null,
              unitPriceUnit: null,
              available: false,
            });
          } else {
            throw error;
          }
        }
      }
    }

    // Convert map to sorted array (cheapest first)
    const retailers: RetailerComparisonDto[] = Array.from(retailerMap.entries())
      .map(([supermarketId, entry]) => ({
        supermarketId,
        supermarketName: entry.supermarketName,
        items: entry.items,
        totalCost: Math.round(entry.totalCost * 100) / 100,
        availableCount: entry.availableCount,
        totalItems: items.length,
      }))
      .sort((a, b) => a.totalCost - b.totalCost);

    return { cartId, cartName, retailers };
  }

  private toResponseDto(item: CartItem): CartItemResponseDto {
    return {
      cartItemId: item.cartItemId,
      cartId: item.cartId,
      productId: item.productId,
      quantity: item.quantity,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
