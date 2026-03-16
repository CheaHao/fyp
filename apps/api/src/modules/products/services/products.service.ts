// ─── PRODUCTS SERVICE ────────────────────────────────────────────────────────
//
// Application service for canonical products. Delegates persistence to
// ProductsRepository and exposes fuzzy-search helpers used by the ingestion
// pipeline's cross-retailer matching (pg_trgm name + brand similarity).
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { ProductsRepository } from '../repositories';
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

  async findBySimilarNameAndBrand(
    name: string,
    brand: string | undefined,
    threshold?: number,
  ): Promise<Product[]> {
    return this.productsRepository.findBySimilarNameAndBrand(name, brand, threshold);
  }

  async create(dto: CreateProductDto): Promise<ProductResponseDto> {
    if (dto.categoryId) {
      const category = await this.categoriesRepository.findById(dto.categoryId);
      if (!category) {
        throw new NotFoundException(`Category ${dto.categoryId} not found`);
      }
    }

    const product = await this.productsRepository.create({
      name: dto.name,
      categoryId: dto.categoryId ?? null,
      brand: dto.brand ?? null,
      unitLabel: dto.unitLabel ?? null,
      unitSize: dto.unitSize ?? null,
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

  async update(productId: string, dto: UpdateProductDto): Promise<ProductResponseDto> {
    const existing = await this.productsRepository.findById(productId);
    if (!existing) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    if (dto.categoryId !== undefined) {
      if (dto.categoryId !== null) {
        const category = await this.categoriesRepository.findById(dto.categoryId);
        if (!category) {
          throw new NotFoundException(`Category ${dto.categoryId} not found`);
        }
      }
    }

    const updateData: Record<string, unknown> = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
    if (dto.brand !== undefined) updateData.brand = dto.brand;
    if (dto.unitLabel !== undefined) updateData.unitLabel = dto.unitLabel;
    if (dto.unitSize !== undefined) updateData.unitSize = dto.unitSize;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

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

  private toResponseDto(product: Product): ProductResponseDto {
    return {
      productId: product.productId,
      name: product.name,
      categoryId: product.categoryId,
      brand: product.brand,
      unitLabel: product.unitLabel,
      unitSize: product.unitSize,
      isActive: product.isActive,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }
}
