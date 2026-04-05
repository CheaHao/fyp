// ─── PRODUCTS SERVICE ────────────────────────────────────────────────────────
//
// Application service for canonical products. Delegates persistence to
// ProductsRepository and exposes fuzzy-search helpers used by the ingestion
// pipeline's cross-retailer matching (pg_trgm name + brand similarity).//
// Role in the scraping pipeline:
//   - Step 0 (barcode match):  findByBarcode(barcode) looks up products by EAN-13
//   - Step 2 (fuzzy match):    findBySimilarNameAndBrand(name, brand) uses pg_trgm
//   - Barcode propagation:     update(id, { barcode }) backfills barcode from
//                               scraped data onto the canonical product record
//
// Role in SARA eligibility:
//   - SaraEligibilitySyncService queries products WHERE barcode IS NOT NULL
//     to build the list of barcodes to check against the MyKasih API.
//   - Products without barcodes are invisible to the SARA sync.
//
// Tables: products (canonical master catalog)// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { ProductsRepository, PopularProductRow } from '../repositories';
import { CategoriesRepository } from '../repositories';
import { CreateProductDto, UpdateProductDto, ProductResponseDto } from '../dto';
import { Product } from '../interfaces';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly productsRepository: ProductsRepository,
    private readonly categoriesRepository: CategoriesRepository,
  ) {}

  async findBySimilarName(name: string, threshold?: number): Promise<Product[]> {
    return this.productsRepository.findBySimilarName(name, threshold);
  }

  /**
   * Look up a canonical product by EAN-13 barcode.
   * Called by IngestionService Step 0 (barcode-first match) before SKU/fuzzy.
   */
  async findByBarcode(barcode: string): Promise<Product | undefined> {
    return this.productsRepository.findByBarcode(barcode);
  }

  /**
   * Fuzzy name + brand search using pg_trgm trigram similarity.
   * Used by IngestionService Step 2 to find the most likely canonical product
   * match for a scraped item. Returns top 5 results by combined score:
   *   score = 0.7 * name_similarity + 0.3 * brand_similarity
   *
   * @param name  Product name from the scrape (e.g. "Milo Tin 1.5kg")
   * @param brand Brand name if available (e.g. "Nestle"); falls back to name-only match
   * @param threshold Minimum similarity score (0.0–1.0, default 0.3)
   */
  async findBySimilarNameAndBrand(
    name: string,
    brand: string | undefined,
    threshold?: number,
  ): Promise<Product[]> {
    return this.productsRepository.findBySimilarNameAndBrand(name, brand, threshold);
  }

  async create(dto: CreateProductDto): Promise<ProductResponseDto> {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Product name cannot be empty');
    }

    if (dto.categoryId) {
      const category = await this.categoriesRepository.findById(dto.categoryId);
      if (!category) {
        throw new NotFoundException(`Category ${dto.categoryId} not found`);
      }
    }

    const product = await this.productsRepository.create({
      name,
      categoryId: dto.categoryId ?? null,
      brand: dto.brand ?? null,
      unitLabel: dto.unitLabel ?? null,
      unitSize: dto.unitSize ?? null,
      dietaryTags: dto.dietaryTags ?? [],
    });

    return this.toResponseDto(product);
  }

  async findById(productId: string): Promise<ProductResponseDto> {
    const product = await this.productsRepository.findById(productId);
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
    return this.toResponseDto(product);
  }

  async findAll(page: number = 1, limit: number = 20) {
    const { data, total } = await this.productsRepository.findAll(page, limit);
    return {
      data: data.map((p) => this.toResponseDto(p)),
      total,
      page,
      limit,
    };
  }

  async findByCategoryId(categoryId: string, page: number = 1, limit: number = 20) {
    const category = await this.categoriesRepository.findById(categoryId);
    if (!category) {
      throw new NotFoundException(`Category ${categoryId} not found`);
    }

    const { data, total } = await this.productsRepository.findByCategoryId(categoryId, page, limit);
    return {
      data: data.map((p) => this.toResponseDto(p)),
      total,
      page,
      limit,
    };
  }

  /**
   * Update a canonical product. Used by the ingestion pipeline to:
   *   - Backfill barcode from scraped data (Step 0 and Step 1)
   *   - Update metadata when admin edits product details
   *
   * The barcode field is critical for SARA eligibility sync — only products
   * with a non-null barcode are checked against the MyKasih API.
   */
  async update(productId: string, dto: UpdateProductDto): Promise<ProductResponseDto> {
    const existing = await this.productsRepository.findById(productId);
    if (!existing) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    const updateData: Record<string, unknown> = {};

    if (dto.categoryId !== undefined) {
      if (dto.categoryId !== null) {
        const category = await this.categoriesRepository.findById(dto.categoryId);
        if (!category) {
          throw new NotFoundException(`Category ${dto.categoryId} not found`);
        }
      }
    }

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Product name cannot be empty');
      }
      updateData.name = name;
    }
    if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
    if (dto.brand !== undefined) updateData.brand = dto.brand;
    if (dto.unitLabel !== undefined) updateData.unitLabel = dto.unitLabel;
    if (dto.unitSize !== undefined) updateData.unitSize = dto.unitSize;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;
    if (dto.barcode !== undefined) updateData.barcode = dto.barcode;
    if (dto.dietaryTags !== undefined) updateData.dietaryTags = dto.dietaryTags;

    if (Object.keys(updateData).length === 0) {
      return this.toResponseDto(existing);
    }

    const updated = await this.productsRepository.update(productId, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(productId: string): Promise<void> {
    const deleted = await this.productsRepository.delete(productId);
    if (!deleted) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
  }

  async getPopular(limit: number = 6): Promise<PopularProductRow[]> {
    return this.productsRepository.findPopular(limit);
  }

  /**
   * Map a Product entity to the API response shape.
   * Includes the barcode field (added in migration 0009) which is used by:
   *   - Frontend to display barcode/EAN-13 on product cards
   *   - SARA eligibility badge (eligible/ineligible) computed from
   *     aid_product_eligibility table
   */
  private toResponseDto(product: Product): ProductResponseDto {
    return {
      productId: product.productId,
      name: product.name,
      categoryId: product.categoryId,
      brand: product.brand,
      unitLabel: product.unitLabel,
      unitSize: product.unitSize,
      barcode: product.barcode,
      imageUrl: product.imageUrl,
      dietaryTags: product.dietaryTags ?? [],
      isActive: product.isActive,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }
}
