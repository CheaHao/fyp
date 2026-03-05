import { Inject, Injectable, Logger, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { createHash } from 'crypto';
import { REDIS } from '@database/database.providers';
import { ProductsService } from '@modules/products/services';
import { SupermarketsService } from '@modules/retailers/services';
import { AidProgramsService } from './aid-programs.service';
import {
  AidProductEligibilityRepository,
  AidSupermarketEligibilityRepository,
} from '../repositories';
import {
  CreateAidProductEligibilityDto,
  UpdateAidProductEligibilityDto,
  AidProductEligibilityResponseDto,
  CreateAidSupermarketEligibilityDto,
  UpdateAidSupermarketEligibilityDto,
  AidSupermarketEligibilityResponseDto,
} from '../dto';
import { AidProductEligibility, AidSupermarketEligibility } from '../interfaces';

@Injectable()
export class AidEligibilityService {
  private readonly logger = new Logger(AidEligibilityService.name);
  private readonly cacheTtl: number;

  constructor(
    private readonly productEligibilityRepo: AidProductEligibilityRepository,
    private readonly supermarketEligibilityRepo: AidSupermarketEligibilityRepository,
    private readonly programsService: AidProgramsService,
    private readonly productsService: ProductsService,
    private readonly supermarketsService: SupermarketsService,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly configService: ConfigService,
  ) {
    this.cacheTtl = this.configService.get<number>('AID_CACHE_TTL_SECONDS', 300);
  }

  // ─── Product Eligibility ──────────────────────────────────────────────────

  async createProductEligibility(
    programId: string,
    dto: CreateAidProductEligibilityDto,
  ): Promise<AidProductEligibilityResponseDto> {
    // Validate program and product exist (throws NotFoundException if not)
    await this.programsService.getOrThrow(programId);
    await this.productsService.findById(dto.productId);

    // Check uniqueness
    const existing = await this.productEligibilityRepo.findByProgramAndProduct(
      programId,
      dto.productId,
    );
    if (existing) {
      throw new ConflictException(
        `Product ${dto.productId} already has eligibility for program ${programId}`,
      );
    }

    const record = await this.productEligibilityRepo.create({
      aidProgramId: programId,
      productId: dto.productId,
      eligible: dto.eligible ?? true,
      effectiveFrom: dto.effectiveFrom ?? null,
      effectiveTo: dto.effectiveTo ?? null,
      source: dto.source ?? null,
    });

    await this.invalidateProductCache(programId);
    this.logger.log(`Product eligibility created: ${record.aidProductEligibilityId}`);
    return this.toProductResponseDto(record);
  }

  async findProductEligibility(
    programId: string,
    options?: { includeExpired?: boolean },
  ): Promise<AidProductEligibilityResponseDto[]> {
    await this.programsService.getOrThrow(programId);

    const cacheKey = this.buildCacheKey('products', programId, options ?? {});
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for product eligibility: program=${programId}`);
      return JSON.parse(cached);
    }

    const records = await this.productEligibilityRepo.findByProgramId(programId, options);
    const result = records.map((r) => this.toProductResponseDto(r));

    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', this.cacheTtl);
    return result;
  }

  async updateProductEligibility(
    programId: string,
    eligibilityId: string,
    dto: UpdateAidProductEligibilityDto,
  ): Promise<AidProductEligibilityResponseDto> {
    await this.programsService.getOrThrow(programId);
    await this.getProductEligibilityOrThrow(eligibilityId, programId);

    const updateData: Record<string, unknown> = {};
    if (dto.eligible !== undefined) updateData.eligible = dto.eligible;
    if (dto.effectiveFrom !== undefined) updateData.effectiveFrom = dto.effectiveFrom;
    if (dto.effectiveTo !== undefined) updateData.effectiveTo = dto.effectiveTo;
    if (dto.source !== undefined) updateData.source = dto.source;

    const updated = await this.productEligibilityRepo.update(eligibilityId, updateData);
    await this.invalidateProductCache(programId);
    return this.toProductResponseDto(updated!);
  }

  async deleteProductEligibility(programId: string, eligibilityId: string): Promise<void> {
    await this.programsService.getOrThrow(programId);
    await this.getProductEligibilityOrThrow(eligibilityId, programId);

    await this.productEligibilityRepo.delete(eligibilityId);
    await this.invalidateProductCache(programId);
    this.logger.log(`Product eligibility deleted: ${eligibilityId}`);
  }

  // ─── Supermarket Eligibility ──────────────────────────────────────────────

  async createSupermarketEligibility(
    programId: string,
    dto: CreateAidSupermarketEligibilityDto,
  ): Promise<AidSupermarketEligibilityResponseDto> {
    await this.programsService.getOrThrow(programId);
    await this.supermarketsService.findById(dto.supermarketId);

    const existing = await this.supermarketEligibilityRepo.findByProgramAndSupermarket(
      programId,
      dto.supermarketId,
    );
    if (existing) {
      throw new ConflictException(
        `Supermarket ${dto.supermarketId} already has eligibility for program ${programId}`,
      );
    }

    const record = await this.supermarketEligibilityRepo.create({
      aidProgramId: programId,
      supermarketId: dto.supermarketId,
      eligible: dto.eligible ?? true,
      effectiveFrom: dto.effectiveFrom ?? null,
      effectiveTo: dto.effectiveTo ?? null,
      source: dto.source ?? null,
    });

    await this.invalidateSupermarketCache(programId);
    this.logger.log(`Supermarket eligibility created: ${record.aidSupermarketEligibilityId}`);
    return this.toSupermarketResponseDto(record);
  }

  async findSupermarketEligibility(
    programId: string,
    options?: { includeExpired?: boolean },
  ): Promise<AidSupermarketEligibilityResponseDto[]> {
    await this.programsService.getOrThrow(programId);

    const cacheKey = this.buildCacheKey('supermarkets', programId, options ?? {});
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for supermarket eligibility: program=${programId}`);
      return JSON.parse(cached);
    }

    const records = await this.supermarketEligibilityRepo.findByProgramId(programId, options);
    const result = records.map((r) => this.toSupermarketResponseDto(r));

    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', this.cacheTtl);
    return result;
  }

  async updateSupermarketEligibility(
    programId: string,
    eligibilityId: string,
    dto: UpdateAidSupermarketEligibilityDto,
  ): Promise<AidSupermarketEligibilityResponseDto> {
    await this.programsService.getOrThrow(programId);
    await this.getSupermarketEligibilityOrThrow(eligibilityId, programId);

    const updateData: Record<string, unknown> = {};
    if (dto.eligible !== undefined) updateData.eligible = dto.eligible;
    if (dto.effectiveFrom !== undefined) updateData.effectiveFrom = dto.effectiveFrom;
    if (dto.effectiveTo !== undefined) updateData.effectiveTo = dto.effectiveTo;
    if (dto.source !== undefined) updateData.source = dto.source;

    const updated = await this.supermarketEligibilityRepo.update(eligibilityId, updateData);
    await this.invalidateSupermarketCache(programId);
    return this.toSupermarketResponseDto(updated!);
  }

  async deleteSupermarketEligibility(programId: string, eligibilityId: string): Promise<void> {
    await this.programsService.getOrThrow(programId);
    await this.getSupermarketEligibilityOrThrow(eligibilityId, programId);

    await this.supermarketEligibilityRepo.delete(eligibilityId);
    await this.invalidateSupermarketCache(programId);
    this.logger.log(`Supermarket eligibility deleted: ${eligibilityId}`);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async getProductEligibilityOrThrow(
    eligibilityId: string,
    programId: string,
  ): Promise<AidProductEligibility> {
    const record = await this.productEligibilityRepo.findById(eligibilityId);
    if (!record || record.aidProgramId !== programId) {
      throw new NotFoundException(
        `Product eligibility ${eligibilityId} not found in program ${programId}`,
      );
    }
    return record;
  }

  private async getSupermarketEligibilityOrThrow(
    eligibilityId: string,
    programId: string,
  ): Promise<AidSupermarketEligibility> {
    const record = await this.supermarketEligibilityRepo.findById(eligibilityId);
    if (!record || record.aidProgramId !== programId) {
      throw new NotFoundException(
        `Supermarket eligibility ${eligibilityId} not found in program ${programId}`,
      );
    }
    return record;
  }

  private async invalidateProductCache(programId: string): Promise<void> {
    const keys = await this.redis.keys(`aid:products:${programId}:*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      this.logger.debug(`Invalidated ${keys.length} product eligibility cache entries`);
    }
  }

  private async invalidateSupermarketCache(programId: string): Promise<void> {
    const keys = await this.redis.keys(`aid:supermarkets:${programId}:*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      this.logger.debug(`Invalidated ${keys.length} supermarket eligibility cache entries`);
    }
  }

  private buildCacheKey(
    type: string,
    programId: string,
    params: Record<string, unknown>,
  ): string {
    const hash = createHash('sha256')
      .update(JSON.stringify(params))
      .digest('hex')
      .substring(0, 16);
    return `aid:${type}:${programId}:${hash}`;
  }

  private toProductResponseDto(
    record: AidProductEligibility,
  ): AidProductEligibilityResponseDto {
    return {
      aidProductEligibilityId: record.aidProductEligibilityId,
      aidProgramId: record.aidProgramId,
      productId: record.productId,
      eligible: record.eligible,
      effectiveFrom: record.effectiveFrom,
      effectiveTo: record.effectiveTo,
      source: record.source,
      updatedAt: record.updatedAt,
    };
  }

  private toSupermarketResponseDto(
    record: AidSupermarketEligibility,
  ): AidSupermarketEligibilityResponseDto {
    return {
      aidSupermarketEligibilityId: record.aidSupermarketEligibilityId,
      aidProgramId: record.aidProgramId,
      supermarketId: record.supermarketId,
      eligible: record.eligible,
      effectiveFrom: record.effectiveFrom,
      effectiveTo: record.effectiveTo,
      source: record.source,
      updatedAt: record.updatedAt,
    };
  }
}
