import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REDIS } from '@database/database.providers';
import Redis from 'ioredis';
import { CurrentPricesRepository } from '../repositories';
import { ProductListingsService } from '@modules/retailers/services';
import { CreateCurrentPriceDto, UpdateCurrentPriceDto, CurrentPriceResponseDto } from '../dto';
import { CurrentPrice } from '../interfaces';

@Injectable()
export class CurrentPricesService {
  private readonly logger = new Logger(CurrentPricesService.name);
  private readonly cacheTtl: number;

  constructor(
    private readonly currentPricesRepository: CurrentPricesRepository,
    private readonly productListingsService: ProductListingsService,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly configService: ConfigService,
  ) {
    this.cacheTtl = this.configService.get<number>('PRICE_CACHE_TTL_SECONDS', 300);
  }

  private cacheKey(listingId: string): string {
    return `current-price:${listingId}`;
  }

  async upsert(dto: CreateCurrentPriceDto): Promise<CurrentPriceResponseDto> {
    // Validate listing exists
    await this.productListingsService.findById(dto.productListingId);

    const price = await this.currentPricesRepository.upsert({
      productListingId: dto.productListingId,
      price: String(dto.price),
      unitPrice: dto.unitPrice !== undefined ? String(dto.unitPrice) : null,
      unitPriceUnit: dto.unitPriceUnit ?? null,
      currency: dto.currency ?? 'MYR',
      observedAt: new Date(dto.observedAt),
    });

    // Invalidate cache
    await this.redis.del(this.cacheKey(dto.productListingId));

    return this.toResponseDto(price);
  }

  async findById(currentPriceId: string): Promise<CurrentPriceResponseDto> {
    const price = await this.currentPricesRepository.findById(currentPriceId);
    if (!price) {
      throw new NotFoundException(`Current price ${currentPriceId} not found`);
    }
    return this.toResponseDto(price);
  }

  async findByListingId(productListingId: string): Promise<CurrentPriceResponseDto> {
    // Check cache first
    const cached = await this.redis.get(this.cacheKey(productListingId));
    if (cached) {
      this.logger.debug(`Cache hit for listing ${productListingId}`);
      return JSON.parse(cached);
    }

    const price = await this.currentPricesRepository.findByListingId(productListingId);
    if (!price) {
      throw new NotFoundException(`Current price for listing ${productListingId} not found`);
    }

    const response = this.toResponseDto(price);

    // Store in cache
    await this.redis.set(
      this.cacheKey(productListingId),
      JSON.stringify(response),
      'EX',
      this.cacheTtl,
    );

    return response;
  }

  async findAll(
    page: number = 1,
    limit: number = 20,
    filters: { supermarketId?: string; productId?: string; categoryId?: string } = {},
  ) {
    const { data, total } = await this.currentPricesRepository.findAll(page, limit, filters);
    return {
      data: data.map((p) => this.toEnrichedResponseDto(p)),
      total,
      page,
      limit,
    };
  }

  async update(
    currentPriceId: string,
    dto: UpdateCurrentPriceDto,
  ): Promise<CurrentPriceResponseDto> {
    const existing = await this.currentPricesRepository.findById(currentPriceId);
    if (!existing) {
      throw new NotFoundException(`Current price ${currentPriceId} not found`);
    }

    const updated = await this.currentPricesRepository.upsert({
      productListingId: existing.productListingId,
      price: dto.price !== undefined ? String(dto.price) : existing.price,
      unitPrice: dto.unitPrice !== undefined ? String(dto.unitPrice) : existing.unitPrice,
      unitPriceUnit: dto.unitPriceUnit ?? existing.unitPriceUnit,
      currency: existing.currency,
      observedAt: dto.observedAt ? new Date(dto.observedAt) : existing.observedAt,
    });

    // Invalidate cache
    await this.redis.del(this.cacheKey(existing.productListingId));

    return this.toResponseDto(updated);
  }

  async delete(currentPriceId: string): Promise<void> {
    const existing = await this.currentPricesRepository.findById(currentPriceId);
    if (!existing) {
      throw new NotFoundException(`Current price ${currentPriceId} not found`);
    }

    const deleted = await this.currentPricesRepository.delete(currentPriceId);
    if (!deleted) {
      throw new NotFoundException(`Current price ${currentPriceId} not found`);
    }

    // Invalidate cache
    await this.redis.del(this.cacheKey(existing.productListingId));
  }

  private toResponseDto(price: CurrentPrice): CurrentPriceResponseDto {
    return {
      currentPriceId: price.currentPriceId,
      productListingId: price.productListingId,
      productName: null,
      supermarketName: null,
      price: price.price,
      unitPrice: price.unitPrice,
      unitPriceUnit: price.unitPriceUnit,
      currency: price.currency,
      observedAt: price.observedAt,
      updatedAt: price.updatedAt,
    };
  }

  private toEnrichedResponseDto(
    price: CurrentPrice & { productName?: string | null; supermarketName?: string | null },
  ): CurrentPriceResponseDto {
    return {
      currentPriceId: price.currentPriceId,
      productListingId: price.productListingId,
      productName: price.productName ?? null,
      supermarketName: price.supermarketName ?? null,
      price: price.price,
      unitPrice: price.unitPrice,
      unitPriceUnit: price.unitPriceUnit,
      currency: price.currency,
      observedAt: price.observedAt,
      updatedAt: price.updatedAt,
    };
  }
}
