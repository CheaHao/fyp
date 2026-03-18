import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { ProductListingsRepository, SupermarketsRepository } from '../repositories';
import { ProductsService } from '@modules/products/services';
import {
  CreateProductListingDto,
  UpdateProductListingDto,
  ProductListingResponseDto,
} from '../dto';
import { ProductListing } from '../interfaces';

// ─── PRODUCT LISTINGS SERVICE ────────────────────────────────────────────────
//
// Business logic for product_listings — the junction table that links canonical
// products to supermarkets with retailer-specific data (SKU, URL, barcode).
//
// Key callers:
//   - IngestionService.processScrapedProduct()  → create() when a barcode/fuzzy match
//     finds an existing product but no listing exists for this supermarket yet
//   - IngestionService (Step 0)  → findByRetailerSkuAndSupermarket() for SKU lookup
//   - Admin REST API             → full CRUD via ProductListingsController
//
// The toResponseDto() method maps DB rows to the API response shape, including
// the barcode field added in migration 0009.
// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class ProductListingsService {
  private readonly logger = new Logger(ProductListingsService.name);

  constructor(
    private readonly productListingsRepository: ProductListingsRepository,
    private readonly supermarketsRepository: SupermarketsRepository,
    private readonly productsService: ProductsService,
  ) {}

  /**
   * Create a new product listing (product → supermarket link).
   *
   * Called by the ingestion pipeline when a barcode or fuzzy match finds an
   * existing canonical product but no listing exists yet for this supermarket.
   * The listing connects the canonical product to the retailer's SKU and URL,
   * enabling future price tracking via the SKU match path (Step 1).
   *
   * Also called by admin when manually linking a product to a retailer.
   *
   * @param dto Must include productId, supermarketId. Optional: retailerSku, sourceUrl, barcode.
   */
  async create(dto: CreateProductListingDto): Promise<ProductListingResponseDto> {
    // Throws NotFoundException if product doesn't exist
    await this.productsService.findById(dto.productId);

    const supermarket = await this.supermarketsRepository.findById(dto.supermarketId);
    if (!supermarket) {
      throw new NotFoundException(`Supermarket ${dto.supermarketId} not found`);
    }

    const listing = await this.productListingsRepository.create({
      productId: dto.productId,
      supermarketId: dto.supermarketId,
      retailerSku: dto.retailerSku ?? null,
      sourceUrl: dto.sourceUrl ?? null,
      packSize: dto.packSize ?? null,
      packUnit: dto.packUnit ?? null,
      barcode: dto.barcode ?? null,
    });

    return this.toResponseDto(listing);
  }

  /**
   * Look up a listing by retailer SKU + supermarket.
   *
   * This is the primary lookup used by IngestionService Step 1 (SKU match).
   * If found, the scraped product is already known → proceed to price upsert.
   * Also used by Step 0 (barcode match) to check if a listing already exists
   * before creating a new one.
   *
   * @param retailerSku The retailer-specific product code (e.g. OpenCart product_id)
   * @param supermarketId UUID of the supermarket this listing belongs to
   * @returns The existing listing, or undefined if no match
   */
  async findByRetailerSkuAndSupermarket(
    retailerSku: string,
    supermarketId: string,
  ): Promise<ProductListing | undefined> {
    return this.productListingsRepository.findByRetailerSkuAndSupermarket(
      retailerSku,
      supermarketId,
    );
  }

  async findById(productListingId: string): Promise<ProductListingResponseDto> {
    const listing = await this.productListingsRepository.findById(productListingId);
    if (!listing) {
      throw new NotFoundException(`Product listing ${productListingId} not found`);
    }
    return this.toResponseDto(listing);
  }

  async findAll(page: number = 1, limit: number = 20) {
    const { data, total } = await this.productListingsRepository.findAll(page, limit);
    return {
      data: data.map((l) => this.toResponseDto(l)),
      total,
      page,
      limit,
    };
  }

  async findByProductId(productId: string, page: number = 1, limit: number = 20) {
    // Throws NotFoundException if product doesn't exist
    await this.productsService.findById(productId);

    const { data, total } = await this.productListingsRepository.findByProductId(
      productId,
      page,
      limit,
    );
    return {
      data: data.map((l) => this.toResponseDto(l)),
      total,
      page,
      limit,
    };
  }

  async findBySupermarketId(supermarketId: string, page: number = 1, limit: number = 20) {
    const supermarket = await this.supermarketsRepository.findById(supermarketId);
    if (!supermarket) {
      throw new NotFoundException(`Supermarket ${supermarketId} not found`);
    }

    const { data, total } = await this.productListingsRepository.findBySupermarketId(
      supermarketId,
      page,
      limit,
    );
    return {
      data: data.map((l) => this.toResponseDto(l)),
      total,
      page,
      limit,
    };
  }

  /**
   * Update an existing product listing.
   *
   * Key use case in the pipeline: barcode backfill.
   * When IngestionService Step 0 or Step 1 finds an existing listing that
   * is missing a barcode, it calls update(id, { barcode }) to propagate
   * the barcode scraped from the product detail page.
   *
   * This ensures that barcodes flow from scraped data into product_listings,
   * which are then propagated upstream to the products table.
   *
   * @param productListingId UUID of the listing to update
   * @param dto Partial fields to update (barcode, retailerSku, etc.)
   */
  async update(
    productListingId: string,
    dto: UpdateProductListingDto,
  ): Promise<ProductListingResponseDto> {
    const existing = await this.productListingsRepository.findById(productListingId);
    if (!existing) {
      throw new NotFoundException(`Product listing ${productListingId} not found`);
    }

    const updateData: Record<string, unknown> = {};

    if (dto.retailerSku !== undefined) updateData.retailerSku = dto.retailerSku;
    if (dto.sourceUrl !== undefined) updateData.sourceUrl = dto.sourceUrl;
    if (dto.packSize !== undefined) updateData.packSize = dto.packSize;
    if (dto.packUnit !== undefined) updateData.packUnit = dto.packUnit;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;
    if (dto.barcode !== undefined) updateData.barcode = dto.barcode;

    if (Object.keys(updateData).length === 0) {
      return this.toResponseDto(existing);
    }

    const updated = await this.productListingsRepository.update(productListingId, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(productListingId: string): Promise<void> {
    const deleted = await this.productListingsRepository.delete(productListingId);
    if (!deleted) {
      throw new NotFoundException(`Product listing ${productListingId} not found`);
    }
  }

  private toResponseDto(listing: ProductListing): ProductListingResponseDto {
    return {
      productListingId: listing.productListingId,
      productId: listing.productId,
      supermarketId: listing.supermarketId,
      retailerSku: listing.retailerSku,
      sourceUrl: listing.sourceUrl,
      packSize: listing.packSize,
      packUnit: listing.packUnit,
      barcode: listing.barcode,
      isActive: listing.isActive,
      createdAt: listing.createdAt,
      updatedAt: listing.updatedAt,
    };
  }
}
