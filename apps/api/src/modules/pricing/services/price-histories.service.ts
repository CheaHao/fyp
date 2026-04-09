import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PriceHistoriesRepository } from '../repositories';
import { ProductListingsService } from '@modules/retailers/services';
import {
  CreatePriceHistoryDto,
  CreatePriceHistoryBatchDto,
  PriceHistoryResponseDto,
  DailyPriceHistoryDto,
} from '../dto';
import { PriceHistory } from '../interfaces';

@Injectable()
export class PriceHistoriesService {
  private readonly logger = new Logger(PriceHistoriesService.name);

  constructor(
    private readonly priceHistoriesRepository: PriceHistoriesRepository,
    private readonly productListingsService: ProductListingsService,
  ) {}

  async existsForListingToday(productListingId: string, date: Date): Promise<boolean> {
    return this.priceHistoriesRepository.existsForListingToday(productListingId, date);
  }

  async create(dto: CreatePriceHistoryDto): Promise<PriceHistoryResponseDto> {
    // Validate listing exists
    await this.productListingsService.findById(dto.productListingId);

    const history = await this.priceHistoriesRepository.create({
      productListingId: dto.productListingId,
      price: String(dto.price),
      unitPrice: dto.unitPrice !== undefined ? String(dto.unitPrice) : null,
      unitPriceUnit: dto.unitPriceUnit ?? null,
      currency: dto.currency ?? 'MYR',
      observedAt: new Date(dto.observedAt),
      source: dto.source,
      sourceBatchId: dto.sourceBatchId ?? null,
    });

    return this.toResponseDto(history);
  }

  async createBatch(dto: CreatePriceHistoryBatchDto): Promise<PriceHistoryResponseDto[]> {
    // Validate all listings exist
    const listingIds = [...new Set(dto.items.map((item) => item.productListingId))];
    await Promise.all(listingIds.map((id) => this.productListingsService.findById(id)));

    const items = dto.items.map((item) => ({
      productListingId: item.productListingId,
      price: String(item.price),
      unitPrice: item.unitPrice !== undefined ? String(item.unitPrice) : null,
      unitPriceUnit: item.unitPriceUnit ?? null,
      currency: item.currency ?? 'MYR',
      observedAt: new Date(item.observedAt),
      source: item.source,
      sourceBatchId: item.sourceBatchId ?? null,
    }));

    const results = await this.priceHistoriesRepository.createBatch(items);
    this.logger.log(`Batch created ${results.length} price history records`);
    return results.map((h) => this.toResponseDto(h));
  }

  async findById(priceHistoryId: string): Promise<PriceHistoryResponseDto> {
    const history = await this.priceHistoriesRepository.findById(priceHistoryId);
    if (!history) {
      throw new NotFoundException(`Price history ${priceHistoryId} not found`);
    }
    return this.toResponseDto(history);
  }

  async findByListingId(productListingId: string, page: number = 1, limit: number = 20) {
    const { data, total } = await this.priceHistoriesRepository.findByListingId(
      productListingId,
      page,
      limit,
    );
    return {
      data: data.map((h) => this.toResponseDto(h)),
      total,
      page,
      limit,
    };
  }

  async findByListingIdAndDateRange(
    productListingId: string,
    startDate: string,
    endDate: string,
    page: number = 1,
    limit: number = 20,
  ) {
    const { data, total } = await this.priceHistoriesRepository.findByListingIdAndDateRange(
      productListingId,
      new Date(startDate),
      new Date(endDate),
      page,
      limit,
    );
    return {
      data: data.map((h) => this.toResponseDto(h)),
      total,
      page,
      limit,
    };
  }

  async findDailyByListingIdAndDateRange(
    productListingId: string,
    startDate: string,
    endDate: string,
  ): Promise<{ data: DailyPriceHistoryDto[] }> {
    const rows = await this.priceHistoriesRepository.findDailyByListingIdAndDateRange(
      productListingId,
      new Date(startDate),
      new Date(endDate),
    );
    return { data: rows };
  }

  async findDailyByProductIdAndDateRange(
    productId: string,
    startDate: string,
    endDate: string,
  ): Promise<{ data: DailyPriceHistoryDto[] }> {
    const rows = await this.priceHistoriesRepository.findDailyByProductIdAndDateRange(
      productId,
      new Date(startDate),
      new Date(endDate),
    );
    return { data: rows };
  }

  async findAll(page: number = 1, limit: number = 20) {
    const { data, total } = await this.priceHistoriesRepository.findAll(page, limit);
    return {
      data: data.map((h) => this.toResponseDto(h)),
      total,
      page,
      limit,
    };
  }

  async delete(priceHistoryId: string): Promise<void> {
    const deleted = await this.priceHistoriesRepository.delete(priceHistoryId);
    if (!deleted) {
      throw new NotFoundException(`Price history ${priceHistoryId} not found`);
    }
  }

  private toResponseDto(history: PriceHistory): PriceHistoryResponseDto {
    return {
      priceHistoryId: history.priceHistoryId,
      productListingId: history.productListingId,
      price: history.price,
      unitPrice: history.unitPrice,
      unitPriceUnit: history.unitPriceUnit,
      currency: history.currency,
      observedAt: history.observedAt,
      source: history.source,
      sourceBatchId: history.sourceBatchId,
    };
  }
}
