import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { ProductListingsRepository, SupermarketsRepository } from '../repositories';
import { ProductsService } from '@modules/products/services';
import {
  CreateProductListingDto,
  UpdateProductListingDto,
  ProductListingResponseDto,
} from '../dto';
import { ProductListing } from '../interfaces';

@Injectable()
export class ProductListingsService {
  private readonly logger = new Logger(ProductListingsService.name);

  constructor(
    private readonly productListingsRepository: ProductListingsRepository,
    private readonly supermarketsRepository: SupermarketsRepository,
    private readonly productsService: ProductsService,
  ) {}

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
    });

    return this.toResponseDto(listing);
  }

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
      isActive: listing.isActive,
      createdAt: listing.createdAt,
      updatedAt: listing.updatedAt,
    };
  }
}
