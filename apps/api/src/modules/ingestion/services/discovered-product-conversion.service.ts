// ─── DISCOVERED PRODUCT CONVERSION SERVICE ──────────────────────────────────
//
// Handles admin-initiated conversion of discovered products into canonical
// product records. Supports two workflows:
//
//   Convert — Creates a new canonical product from a discovered product's data,
//             along with the associated listing + price rows.
//   Link    — Links a discovered product to an existing canonical product,
//             creating only the listing + price rows.
//
// Both single-item and bulk variants are provided for the review UI.
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PriceSource } from '@valuetrack/shared-types';
import { ProductsRepository } from '@modules/products/repositories';
import { ProductListingsRepository } from '@modules/retailers/repositories';
import { CurrentPricesRepository } from '@modules/pricing/repositories';
import { PriceHistoriesRepository } from '@modules/pricing/repositories';
import { DiscoveredProductsRepository } from '../repositories';
import { DiscoveredProduct } from '../repositories/discovered-products.repository';

export interface ConvertOptions {
  categoryId?: string;
  name?: string;
  brand?: string;
  unitLabel?: string;
  unitSize?: string;
}

export interface ConversionResult {
  productId: string;
  productListingId: string;
  discoveredProductId: string;
}

@Injectable()
export class DiscoveredProductConversionService {
  private readonly logger = new Logger(DiscoveredProductConversionService.name);

  constructor(
    private readonly productsRepository: ProductsRepository,
    private readonly productListingsRepository: ProductListingsRepository,
    private readonly currentPricesRepository: CurrentPricesRepository,
    private readonly priceHistoriesRepository: PriceHistoriesRepository,
    private readonly discoveredProductsRepository: DiscoveredProductsRepository,
  ) {}

  /**
   * Convert a discovered product into a new canonical product + listing.
   */
  async convert(
    discoveredProductId: string,
    options: ConvertOptions = {},
  ): Promise<ConversionResult> {
    const dp = await this.getDiscoveredProduct(discoveredProductId);
    const productName = (options.name ?? dp.name).trim();
    if (!productName) {
      throw new Error(`Cannot convert discovered product ${discoveredProductId} without a name`);
    }

    // Create canonical product (use overrides or discovered data)
    const product = await this.productsRepository.create({
      name: productName,
      brand: options.brand ?? dp.brand,
      categoryId: options.categoryId ?? null,
      unitLabel: options.unitLabel ?? null,
      unitSize: options.unitSize ?? null,
    });

    // Create product listing
    const listing = await this.productListingsRepository.create({
      productId: product.productId,
      supermarketId: dp.supermarketId,
      retailerSku: dp.retailerSku,
      sourceUrl: dp.sourceUrl,
    });

    // Insert price if available
    if (dp.price) {
      await this.insertPrice(listing.productListingId, dp.price);
    }

    // Mark as approved
    await this.discoveredProductsRepository.updateStatus(discoveredProductId, 'approved');

    this.logger.log(
      `Converted discovered product ${discoveredProductId} → product ${product.productId}`,
    );

    return {
      productId: product.productId,
      productListingId: listing.productListingId,
      discoveredProductId,
    };
  }

  /**
   * Link a discovered product to an existing canonical product.
   */
  async link(discoveredProductId: string, productId: string): Promise<ConversionResult> {
    const dp = await this.getDiscoveredProduct(discoveredProductId);

    // Verify the target product exists
    const product = await this.productsRepository.findById(productId);
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    // Create product listing
    const listing = await this.productListingsRepository.create({
      productId,
      supermarketId: dp.supermarketId,
      retailerSku: dp.retailerSku,
      sourceUrl: dp.sourceUrl,
    });

    // Insert price if available
    if (dp.price) {
      await this.insertPrice(listing.productListingId, dp.price);
    }

    // Mark as approved
    await this.discoveredProductsRepository.updateStatus(discoveredProductId, 'approved');

    this.logger.log(
      `Linked discovered product ${discoveredProductId} → existing product ${productId}`,
    );

    return {
      productId,
      productListingId: listing.productListingId,
      discoveredProductId,
    };
  }

  /**
   * Bulk convert: auto-convert multiple discovered products into new canonical products.
   */
  async bulkConvert(discoveredProductIds: string[]): Promise<ConversionResult[]> {
    const results: ConversionResult[] = [];
    for (const id of discoveredProductIds) {
      const result = await this.convert(id);
      results.push(result);
    }
    return results;
  }

  /**
   * Bulk link: link multiple discovered products to existing products.
   */
  async bulkLink(
    items: { discoveredProductId: string; productId: string }[],
  ): Promise<ConversionResult[]> {
    const results: ConversionResult[] = [];
    for (const item of items) {
      const result = await this.link(item.discoveredProductId, item.productId);
      results.push(result);
    }
    return results;
  }

  private async getDiscoveredProduct(id: string): Promise<DiscoveredProduct> {
    const dp = await this.discoveredProductsRepository.findById(id);
    if (!dp) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return dp;
  }

  private async insertPrice(productListingId: string, price: string): Promise<void> {
    const now = new Date();

    await this.currentPricesRepository.upsert({
      productListingId,
      price,
      currency: 'MYR',
      observedAt: now,
    });

    await this.priceHistoriesRepository.create({
      productListingId,
      price,
      currency: 'MYR',
      observedAt: now,
      source: PriceSource.SCRAPE,
      sourceBatchId: `conversion-${Date.now()}`,
    });
  }
}
