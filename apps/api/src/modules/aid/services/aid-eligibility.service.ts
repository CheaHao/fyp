/**
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  AidEligibilityService – Manual CRUD for Eligibility Records            │
 * │                                                                        │
 * │  Provides REST-driven management of which products and supermarkets     │
 * │  are eligible under each aid program. Two parallel domains:             │
 * │                                                                        │
 * │  1. Product Eligibility (aid_product_eligibility table)                 │
 * │     • Links a product to an aid program with eligible=true/false        │
 * │     • Supports effective date ranges for seasonal programs               │
 * │     • The SARA sync service writes to the same table – this service      │
 * │       provides manual admin overrides and querying                       │
 * │                                                                        │
 * │  2. Supermarket Eligibility (aid_supermarket_eligibility table)          │
 * │     • Links a supermarket to an aid program with eligible=true/false     │
 * │     • Used for store-level subsidy eligibility                           │
 * │                                                                        │
 * │  Caching Strategy:                                                     │
 * │  • Redis caching on all find operations (default TTL: 300s)             │
 * │  • Cache keys: `aid:{type}:{programId}:{sha256(params)}`               │
 * │  • Invalidation: automatic on create/update/delete via KEYS scan        │
 * │  • Cache is separate from SARA sync – SARA writes directly to DB,       │
 * │    this service's cache is invalidated by its own mutations only        │
 * │                                                                        │
 * │  Relationship to SaraEligibilitySyncService:                            │
 * │  • SARA sync writes to aid_product_eligibility directly via the         │
 * │    AidProductEligibilityRepository (bypasses this service)              │
 * │  • This service provides admin CRUD + caching on top of the same table  │
 * │  • Both services coexist – SARA handles bulk automated sync, this       │
 * │    service handles manual admin operations                              │
 * └──────────────────────────────────────────────────────────────────────────┘
 */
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
  // CRUD operations for the aid_product_eligibility table.
  // Each method validates parent entities (program, product) before mutating,
  // and invalidates the Redis cache after writes.
  // The SARA sync service writes to the same table but bypasses this service.

  /**
   * Create a new product eligibility record under a program.
   *
   * Validates both the program and product exist, checks for duplicate entries,
   * then inserts the record and invalidates the Redis cache.
   *
   * @param programId UUID of the aid program
   * @param dto Product ID, eligible flag, optional date range and source
   * @throws NotFoundException if program or product does not exist
   * @throws ConflictException if the product is already linked to this program
   */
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
    return this.toProductResponseDto(record, await this.resolveProductName(record.productId));
  }

  /**
   * Query product eligibility records for a program, with Redis caching.
   *
   * Cache key format: `aid:products:{programId}:{sha256(params)}`
   * Default TTL: 300s (configurable via AID_CACHE_TTL_SECONDS env var).
   *
   * @param programId UUID of the aid program
   * @param options includeExpired: if true, returns records past effectiveTo
   */
  async findProductEligibility(
    programId: string,
    options?: { includeExpired?: boolean },
  ): Promise<AidProductEligibilityResponseDto[]> {
    await this.programsService.getOrThrow(programId);

    const cacheKey = this.buildCacheKey('products', programId, options ?? {});
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for product eligibility: program=${programId}`);
      const parsed = JSON.parse(cached) as AidProductEligibilityResponseDto[];
      if (parsed.every((record) => typeof record.productName === 'string' && record.productName)) {
        return parsed;
      }
      await this.redis.del(cacheKey);
    }

    const records = await this.productEligibilityRepo.findByProgramId(programId, options);
    const result = await Promise.all(
      records.map(async (r) => {
        return this.toProductResponseDto(r, await this.resolveProductName(r.productId));
      }),
    );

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
    return this.toProductResponseDto(updated!, await this.resolveProductName(updated!.productId));
  }

  async deleteProductEligibility(programId: string, eligibilityId: string): Promise<void> {
    await this.programsService.getOrThrow(programId);
    await this.getProductEligibilityOrThrow(eligibilityId, programId);

    await this.productEligibilityRepo.delete(eligibilityId);
    await this.invalidateProductCache(programId);
    this.logger.log(`Product eligibility deleted: ${eligibilityId}`);
  }

  // ─── Supermarket Eligibility ──────────────────────────────────────────────
  // CRUD operations for the aid_supermarket_eligibility table.
  // Mirrors the product eligibility pattern: validate → mutate → invalidate cache.

  /**
   * Create a new supermarket eligibility record under a program.
   *
   * @param programId UUID of the aid program
   * @param dto Supermarket ID, eligible flag, optional date range and source
   * @throws NotFoundException if program or supermarket does not exist
   * @throws ConflictException if the supermarket is already linked to this program
   */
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
  // Internal validation and caching utilities.

  /**
   * Validate a product eligibility record exists and belongs to the given program.
   * @throws NotFoundException if record not found or belongs to a different program
   */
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

  /**
   * Invalidate all Redis cache entries for a program's product eligibility.
   *
   * Uses KEYS scan with pattern `aid:products:{programId}:*` to find
   * and delete all cached query variations for this program.
   */
  private async invalidateProductCache(programId: string): Promise<void> {
    const keys = await this.redis.keys(`aid:v2:products:${programId}:*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      this.logger.debug(`Invalidated ${keys.length} product eligibility cache entries`);
    }
  }

  private async invalidateSupermarketCache(programId: string): Promise<void> {
    const keys = await this.redis.keys(`aid:v2:supermarkets:${programId}:*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      this.logger.debug(`Invalidated ${keys.length} supermarket eligibility cache entries`);
    }
  }

  /**
   * Build a deterministic Redis cache key from entity type, program ID, and query params.
   *
   * The params object is JSON-serialized and SHA-256 hashed (first 16 chars)
   * to create a short, unique key suffix. This ensures different query
   * options (e.g. includeExpired=true vs false) get separate cache entries.
   *
   * Key format: `aid:v2:{type}:{programId}:{hash16}`
   */
  private buildCacheKey(type: string, programId: string, params: Record<string, unknown>): string {
    const hash = createHash('sha256').update(JSON.stringify(params)).digest('hex').substring(0, 16);
    return `aid:v2:${type}:${programId}:${hash}`;
  }

  private toProductResponseDto(
    record: AidProductEligibility,
    productName: string,
  ): AidProductEligibilityResponseDto {
    return {
      aidProductEligibilityId: record.aidProductEligibilityId,
      aidProgramId: record.aidProgramId,
      productId: record.productId,
      productName,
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

  private async resolveProductName(productId: string): Promise<string> {
    const product = await this.productsService.findById(productId);
    const currentName = product.name.trim();
    if (currentName) {
      return currentName;
    }

    if (!product.barcode) {
      this.logger.warn(`Product ${productId} is missing a name and barcode; returning empty name`);
      return '';
    }

    const backfilledName = await this.lookupMyKasihProductName(product.barcode);
    if (backfilledName) {
      await this.productsService.update(productId, { name: backfilledName });
      this.logger.log(`Backfilled product name for ${productId}`);
      return backfilledName;
    }

    this.logger.warn(`Unable to resolve product name for ${productId} via MyKasih`);
    return '';
  }

  private async lookupMyKasihProductName(barcode: string): Promise<string | null> {
    const apiBaseUrl = this.configService.get<string>(
      'MYKASIH_API_BASE_URL',
      'https://wms.dialogasia.com/api/mobile-svc',
    );
    const programId = this.configService.get<string>(
      'MYKASIH_PROGRAM_ID',
      'f16f715d-1504-42ad-8d8c-d7a0a87e9a6e',
    );
    const merchantId = this.configService.get<string>(
      'MYKASIH_MERCHANT_ID',
      '14465520-4628-4b79-ba24-f8bd6ffc3159',
    );

    const response = await fetch(`${apiBaseUrl}/product/saraforall-GetProductEligible`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productBarcode: barcode,
        merchantID: merchantId,
        programID: programId,
      }),
    });

    if (!response.ok) {
      return null;
    }

    const result = (await response.json()) as {
      data?: { productName?: string | null } | null;
    };
    const name = result.data?.productName?.trim();
    return name || null;
  }
}
