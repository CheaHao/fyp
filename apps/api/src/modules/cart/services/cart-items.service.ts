import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CartItemsRepository } from '../repositories';
import { ProductsService } from '@modules/products/services';
import { ProductListingsRepository } from '@modules/retailers/repositories';
import { SupermarketsService, StoresService } from '@modules/retailers/services';
import { CurrentPricesService } from '@modules/pricing/services';
import { PreferencesService } from '@modules/preferences/services';
import {
  AddCartItemDto,
  UpdateCartItemDto,
  CartItemResponseDto,
  CartComparisonResponseDto,
  ComparisonOptionDto,
  ComparisonStoreDto,
  AssignmentDto,
  CheckAvailabilityRequestDto,
  AvailabilityResponseDto,
  AvailableItemDto,
  UnavailableItemDto,
} from '../dto';
import { CartItem } from '../interfaces';

// ─── Internal helpers ───────────────────────────────────────────────────────

/** Generates all non-empty subsets of an array (power set minus empty). */
function powerSet<T>(arr: T[]): T[][] {
  const result: T[][] = [];
  const n = arr.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const subset: T[] = [];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) subset.push(arr[i]);
    }
    result.push(subset);
  }
  return result;
}

@Injectable()
export class CartItemsService {
  private readonly logger = new Logger(CartItemsService.name);

  constructor(
    private readonly cartItemsRepository: CartItemsRepository,
    private readonly productsService: ProductsService,
    private readonly productListingsRepository: ProductListingsRepository,
    private readonly supermarketsService: SupermarketsService,
    private readonly storesService: StoresService,
    private readonly currentPricesService: CurrentPricesService,
    private readonly preferencesService: PreferencesService,
  ) {}

  async addItem(cartId: string, dto: AddCartItemDto): Promise<CartItemResponseDto> {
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
    const updated = await this.cartItemsRepository.update(cartItemId, { quantity: dto.quantity });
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
   * Pre-comparison availability check.
   * Returns which cart items are available (priced at >= 1 nearby supermarket)
   * and which are unavailable within the given radius.
   */
  async checkAvailability(
    cartId: string,
    dto: CheckAvailabilityRequestDto,
    userId?: string,
  ): Promise<AvailabilityResponseDto> {
    let radiusKm = dto.radiusKm;
    if (radiusKm == null && userId) {
      const prefs = await this.preferencesService.getOrCreate(userId);
      radiusKm = parseFloat(prefs.searchRadiusKm) || 15;
    }
    radiusKm = radiusKm ?? 15;
    const items = await this.cartItemsRepository.findByCartId(cartId);

    if (items.length === 0) {
      return {
        cartId,
        radiusKm,
        availableCount: 0,
        unavailableCount: 0,
        available: [],
        unavailable: [],
      };
    }

    const nearbyStores = await this.storesService.findNearby(dto.lat, dto.lon, radiusKm);
    const supermarketIds = [...new Set(nearbyStores.map((s) => s.supermarketId))];

    const available: AvailableItemDto[] = [];
    const unavailable: UnavailableItemDto[] = [];

    for (const item of items) {
      const product = await this.productsService.findById(item.productId);
      let hasPrice = false;

      for (const supermarketId of supermarketIds) {
        const listing = await this.productListingsRepository.findByProductAndSupermarket(
          item.productId,
          supermarketId,
        );
        if (!listing) continue;

        try {
          await this.currentPricesService.findByListingId(listing.productListingId);
          hasPrice = true;
          break;
        } catch (err) {
          if (!(err instanceof NotFoundException)) throw err;
        }
      }

      if (hasPrice) {
        available.push({
          productId: item.productId,
          productName: product.name,
          brand: product.brand,
          quantity: item.quantity,
        });
      } else {
        unavailable.push({
          productId: item.productId,
          productName: product.name,
          brand: product.brand,
          quantity: item.quantity,
          cartItemId: item.cartItemId,
        });
      }
    }

    return {
      cartId,
      radiusKm,
      availableCount: available.length,
      unavailableCount: unavailable.length,
      available,
      unavailable,
    };
  }

  /**
   * Comparison: returns up to 3 options (cheapest, nearest, fewest_stops).
   * Duplicate subsets are merged via tags on the surviving option.
   */
  async compare(
    cartId: string,
    cartName: string,
    lat: number,
    lon: number,
    radiusKm?: number,
    userId?: string,
  ): Promise<CartComparisonResponseDto> {
    if (radiusKm == null && userId) {
      const prefs = await this.preferencesService.getOrCreate(userId);
      radiusKm = parseFloat(prefs.searchRadiusKm) || 15;
    }
    radiusKm = radiusKm ?? 15;
    const items = await this.cartItemsRepository.findByCartId(cartId);

    if (items.length === 0) {
      return { cartId, cartName, cheapest: null, nearest: null, fewestStops: null };
    }

    // ── Step 1: Find stores within radius, grouped by supermarket ──────────
    const nearbyStores = await this.storesService.findNearby(lat, lon, radiusKm);

    if (nearbyStores.length === 0) {
      return { cartId, cartName, cheapest: null, nearest: null, fewestStops: null };
    }

    // Keep the nearest store per supermarket
    const nearestStoreBySuper = new Map<
      string,
      { storeId: string; storeName: string; distanceKm: number }
    >();
    for (const ns of nearbyStores) {
      const existing = nearestStoreBySuper.get(ns.supermarketId);
      if (!existing || ns.distanceKm < existing.distanceKm) {
        nearestStoreBySuper.set(ns.supermarketId, {
          storeId: ns.store.storeId,
          storeName: ns.store.name,
          distanceKm: ns.distanceKm,
        });
      }
    }

    const supermarketIds = [...nearestStoreBySuper.keys()];

    // ── Step 2: Fetch product + price data per (product, supermarket) ──────
    // priceMatrix: supermarketId → productId → { price, unitPrice }
    const priceMatrix = new Map<
      string,
      Map<string, { price: string; unitPrice: string | null; listingId: string }>
    >();

    // productNames: productId → { name, brand }
    const productMeta = new Map<string, { name: string; brand: string | null }>();

    // supermarketNames: supermarketId → name
    const supermarketNames = new Map<string, string>();

    // Prefetch product metadata
    for (const item of items) {
      if (!productMeta.has(item.productId)) {
        const product = await this.productsService.findById(item.productId);
        productMeta.set(item.productId, { name: product.name, brand: product.brand });
      }
    }

    // Prefetch supermarket names + price matrix
    for (const supermarketId of supermarketIds) {
      const supermarket = await this.supermarketsService.findById(supermarketId);
      supermarketNames.set(supermarketId, supermarket.name);

      const colMap = new Map<
        string,
        { price: string; unitPrice: string | null; listingId: string }
      >();

      for (const item of items) {
        const listing = await this.productListingsRepository.findByProductAndSupermarket(
          item.productId,
          supermarketId,
        );
        if (!listing) continue;

        try {
          const currentPrice = await this.currentPricesService.findByListingId(
            listing.productListingId,
          );
          colMap.set(item.productId, {
            price: currentPrice.price,
            unitPrice: currentPrice.unitPrice ?? null,
            listingId: listing.productListingId,
          });
        } catch (err) {
          if (!(err instanceof NotFoundException)) throw err;
        }
      }

      if (colMap.size > 0) {
        priceMatrix.set(supermarketId, colMap);
      }
    }

    // Only keep supermarkets that have at least 1 cart item priced
    const eligibleSuperIds = [...priceMatrix.keys()];

    if (eligibleSuperIds.length === 0) {
      return { cartId, cartName, cheapest: null, nearest: null, fewestStops: null };
    }

    const productIds = items.map((i) => i.productId);

    // ── Step 3: Generate valid subsets ──────────────────────────────────────
    // Valid = covers ALL products
    const subsets = powerSet(eligibleSuperIds).filter((subset) =>
      productIds.every((pid) => subset.some((sid) => priceMatrix.get(sid)?.has(pid))),
    );

    if (subsets.length === 0) {
      return { cartId, cartName, cheapest: null, nearest: null, fewestStops: null };
    }

    // ── Step 4: Score each valid subset ─────────────────────────────────────
    interface ScoredSubset {
      superIds: string[];
      totalCost: number;
      maxDistanceKm: number;
      totalDistanceKm: number;
      assignments: Array<{
        productId: string;
        supermarketId: string;
        price: string;
        unitPrice: string | null;
        lineTotal: number;
      }>;
    }

    const scored: ScoredSubset[] = subsets.map((subset) => {
      let totalCost = 0;
      const assignments: ScoredSubset['assignments'] = [];

      for (const item of items) {
        let cheapestPrice = Infinity;
        let cheapestSid = '';
        let cheapestUnitPrice: string | null = null;
        let cheapestPriceStr = '0';

        for (const sid of subset) {
          const col = priceMatrix.get(sid);
          if (!col) continue;
          const entry = col.get(item.productId);
          if (!entry) continue;
          const p = parseFloat(entry.price);
          if (p < cheapestPrice) {
            cheapestPrice = p;
            cheapestSid = sid;
            cheapestUnitPrice = entry.unitPrice;
            cheapestPriceStr = entry.price;
          }
        }

        if (cheapestSid) {
          const lineTotal = cheapestPrice * item.quantity;
          totalCost += lineTotal;
          assignments.push({
            productId: item.productId,
            supermarketId: cheapestSid,
            price: cheapestPriceStr,
            unitPrice: cheapestUnitPrice,
            lineTotal: Math.round(lineTotal * 100) / 100,
          });
        }
      }

      const distances = subset.map((sid) => nearestStoreBySuper.get(sid)?.distanceKm ?? 0);
      const maxDistanceKm = Math.max(...distances);
      const totalDistanceKm = distances.reduce((sum, d) => sum + d, 0);

      return {
        superIds: subset,
        totalCost: Math.round(totalCost * 100) / 100,
        maxDistanceKm: Math.round(maxDistanceKm * 100) / 100,
        totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
        assignments,
      };
    });

    // ── Step 5: Pick cheapest, nearest, and fewest-stops ──────────────────
    const cheapestSubset = scored.reduce((best, cur) => {
      if (cur.totalCost < best.totalCost) return cur;
      if (cur.totalCost === best.totalCost && cur.superIds.length < best.superIds.length)
        return cur;
      return best;
    });

    const nearestSubset = scored.reduce((best, cur) => {
      if (cur.totalDistanceKm < best.totalDistanceKm) return cur;
      if (
        cur.totalDistanceKm === best.totalDistanceKm &&
        cur.superIds.length < best.superIds.length
      )
        return cur;
      if (
        cur.totalDistanceKm === best.totalDistanceKm &&
        cur.superIds.length === best.superIds.length &&
        cur.totalCost < best.totalCost
      )
        return cur;
      return best;
    });

    const fewestStopsSubset = scored.reduce((best, cur) => {
      if (cur.superIds.length < best.superIds.length) return cur;
      if (cur.superIds.length === best.superIds.length && cur.totalCost < best.totalCost)
        return cur;
      return best;
    });

    // ── Helper: check if two subsets use the same supermarkets ──────────────
    const sameCombo = (a: ScoredSubset, b: ScoredSubset) =>
      a.superIds.length === b.superIds.length && a.superIds.every((id) => b.superIds.includes(id));

    const cheapestIsNearest = sameCombo(cheapestSubset, nearestSubset);
    const cheapestIsFewest = cheapestSubset.superIds.length === fewestStopsSubset.superIds.length;
    const nearestIsFewest = nearestSubset.superIds.length === fewestStopsSubset.superIds.length;

    // ── Build option with tags ──────────────────────────────────────────────
    const buildOption = (
      scored: ScoredSubset,
      label: 'cheapest' | 'nearest' | 'fewest_stops',
      tags: ('cheapest' | 'nearest' | 'fewest_stops')[],
      extraCostVsCheapest: number | null,
      extraDistanceKm: number | null,
      extraStopsVsFewest: number | null,
    ): ComparisonOptionDto => {
      const stores: ComparisonStoreDto[] = scored.superIds.map((sid) => {
        const storeInfo = nearestStoreBySuper.get(sid)!;
        return {
          supermarketId: sid,
          supermarketName: supermarketNames.get(sid) ?? sid,
          nearestStoreId: storeInfo.storeId,
          storeName: storeInfo.storeName,
          distanceKm: Math.round(storeInfo.distanceKm * 10) / 10,
        };
      });

      const assignments: AssignmentDto[] = scored.assignments.map((a) => {
        const meta = productMeta.get(a.productId) ?? { name: a.productId, brand: null };
        const item = items.find((i) => i.productId === a.productId)!;
        return {
          productId: a.productId,
          productName: meta.name,
          brand: meta.brand,
          assignedSupermarketId: a.supermarketId,
          assignedSupermarketName: supermarketNames.get(a.supermarketId) ?? a.supermarketId,
          price: a.price,
          unitPrice: a.unitPrice,
          quantity: item.quantity,
          lineTotal: a.lineTotal,
        };
      });

      return {
        label,
        tags,
        stores,
        assignments,
        totalCost: scored.totalCost,
        maxDistanceKm: scored.maxDistanceKm,
        totalDistanceKm: Math.round(stores.reduce((sum, s) => sum + s.distanceKm, 0) * 10) / 10,
        storeCount: scored.superIds.length,
        extraCostVsCheapest,
        extraDistanceKm,
        extraStopsVsFewest,
      };
    };

    // ── Compute cross-option deltas ─────────────────────────────────────────
    const round1 = (n: number) => Math.round(n * 10) / 10;
    const displayTotalDist = (sub: ScoredSubset) =>
      round1(
        sub.superIds.reduce(
          (sum, sid) => sum + round1(nearestStoreBySuper.get(sid)?.distanceKm ?? 0),
          0,
        ),
      );
    const costDelta = (sub: ScoredSubset) =>
      Math.round((sub.totalCost - cheapestSubset.totalCost) * 100) / 100;
    const distDelta = (sub: ScoredSubset) =>
      round1(displayTotalDist(sub) - displayTotalDist(nearestSubset));
    const stopsDelta = (sub: ScoredSubset) =>
      sub.superIds.length - fewestStopsSubset.superIds.length;

    // ── Build cheapest option (always present) ──────────────────────────────
    const cheapestTags: ('cheapest' | 'nearest' | 'fewest_stops')[] = ['cheapest'];
    if (cheapestIsNearest) cheapestTags.push('nearest');
    if (cheapestIsFewest && !nearestIsFewest) cheapestTags.push('fewest_stops');

    const cheapestOption = buildOption(
      cheapestSubset,
      'cheapest',
      cheapestTags,
      null,
      !cheapestIsNearest && distDelta(cheapestSubset) > 0 ? distDelta(cheapestSubset) : null,
      !cheapestIsFewest && stopsDelta(cheapestSubset) > 0 ? stopsDelta(cheapestSubset) : null,
    );

    // ── Build nearest option (null if same as cheapest) ─────────────────────
    let nearestOption: ComparisonOptionDto | null = null;
    if (!cheapestIsNearest) {
      const nearestTags: ('cheapest' | 'nearest' | 'fewest_stops')[] = ['nearest'];
      if (nearestIsFewest && !cheapestIsFewest) nearestTags.push('fewest_stops');

      nearestOption = buildOption(
        nearestSubset,
        'nearest',
        nearestTags,
        costDelta(nearestSubset) > 0 ? costDelta(nearestSubset) : null,
        null,
        !nearestIsFewest && stopsDelta(nearestSubset) > 0 ? stopsDelta(nearestSubset) : null,
      );
    }

    // ── Build fewest-stops option (null if same as cheapest or nearest) ─────
    let fewestStopsOption: ComparisonOptionDto | null = null;
    if (!cheapestIsFewest && !nearestIsFewest) {
      fewestStopsOption = buildOption(
        fewestStopsSubset,
        'fewest_stops',
        ['fewest_stops'],
        costDelta(fewestStopsSubset) > 0 ? costDelta(fewestStopsSubset) : null,
        distDelta(fewestStopsSubset) > 0 ? distDelta(fewestStopsSubset) : null,
        null,
      );
    }

    return {
      cartId,
      cartName,
      cheapest: cheapestOption,
      nearest: nearestOption,
      fewestStops: fewestStopsOption,
    };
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
