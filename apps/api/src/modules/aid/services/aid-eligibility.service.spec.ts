import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AidEligibilityService } from './aid-eligibility.service';
import { AidProgramsService } from './aid-programs.service';
import { AidProductEligibilityRepository } from '../repositories/aid-product-eligibility.repository';
import { AidSupermarketEligibilityRepository } from '../repositories/aid-supermarket-eligibility.repository';
import { ProductsService } from '@modules/products/services';
import { SupermarketsService } from '@modules/retailers/services';
import { REDIS } from '@database/database.providers';
import { AidSource } from '@valuetrack/shared-types';

describe('AidEligibilityService', () => {
  let service: AidEligibilityService;
  let productEligibilityRepo: jest.Mocked<AidProductEligibilityRepository>;
  let supermarketEligibilityRepo: jest.Mocked<AidSupermarketEligibilityRepository>;
  let programsService: jest.Mocked<AidProgramsService>;
  let productsService: jest.Mocked<ProductsService>;
  let supermarketsService: jest.Mocked<SupermarketsService>;
  let redis: Record<string, jest.Mock>;

  const programId = '550e8400-e29b-41d4-a716-446655440001';
  const productId = '550e8400-e29b-41d4-a716-446655440002';
  const supermarketId = '550e8400-e29b-41d4-a716-446655440003';
  const productEligibilityId = '550e8400-e29b-41d4-a716-446655440010';
  const supermarketEligibilityId = '550e8400-e29b-41d4-a716-446655440020';

  const mockProgram = {
    aidProgramId: programId,
    name: 'eBelia',
    description: null,
    createdAt: new Date(),
  };

  const mockProductEligibility = {
    aidProductEligibilityId: productEligibilityId,
    aidProgramId: programId,
    productId,
    productName: 'Test Product',
    eligible: true,
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-12-31',
    source: AidSource.MANUAL,
    updatedAt: new Date(),
  };

  const mockSupermarketEligibility = {
    aidSupermarketEligibilityId: supermarketEligibilityId,
    aidProgramId: programId,
    supermarketId,
    eligible: true,
    effectiveFrom: null,
    effectiveTo: null,
    source: null,
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(1),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AidEligibilityService,
        {
          provide: AidProductEligibilityRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByProgramId: jest.fn(),
            findByProgramAndProduct: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: AidSupermarketEligibilityRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByProgramId: jest.fn(),
            findByProgramAndSupermarket: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: AidProgramsService,
          useValue: {
            getOrThrow: jest.fn(),
          },
        },
        {
          provide: ProductsService,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: SupermarketsService,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: REDIS,
          useValue: redis,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(300),
          },
        },
      ],
    }).compile();

    service = module.get<AidEligibilityService>(AidEligibilityService);
    productEligibilityRepo = module.get(
      AidProductEligibilityRepository,
    ) as jest.Mocked<AidProductEligibilityRepository>;
    supermarketEligibilityRepo = module.get(
      AidSupermarketEligibilityRepository,
    ) as jest.Mocked<AidSupermarketEligibilityRepository>;
    programsService = module.get(AidProgramsService) as jest.Mocked<AidProgramsService>;
    productsService = module.get(ProductsService) as jest.Mocked<ProductsService>;
    supermarketsService = module.get(SupermarketsService) as jest.Mocked<SupermarketsService>;
  });

  // ─── Product Eligibility ──────────────────────────────────────────────────

  describe('createProductEligibility', () => {
    it('should create product eligibility', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productsService.findById.mockResolvedValue({} as any);
      productEligibilityRepo.findByProgramAndProduct.mockResolvedValue(undefined);
      productEligibilityRepo.create.mockResolvedValue(mockProductEligibility);

      const result = await service.createProductEligibility(programId, {
        productId,
        eligible: true,
        effectiveFrom: '2026-01-01',
        effectiveTo: '2026-12-31',
        source: AidSource.MANUAL,
      });

      expect(result.aidProductEligibilityId).toBe(productEligibilityId);
      expect(result.productId).toBe(productId);
      expect(result.eligible).toBe(true);
    });

    it('should throw ConflictException if duplicate', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productsService.findById.mockResolvedValue({} as any);
      productEligibilityRepo.findByProgramAndProduct.mockResolvedValue(mockProductEligibility);

      await expect(
        service.createProductEligibility(programId, { productId }),
      ).rejects.toThrow(ConflictException);
    });

    it('should invalidate cache on create', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productsService.findById.mockResolvedValue({} as any);
      productEligibilityRepo.findByProgramAndProduct.mockResolvedValue(undefined);
      productEligibilityRepo.create.mockResolvedValue(mockProductEligibility);
      redis.keys.mockResolvedValue(['aid:products:key1']);

      await service.createProductEligibility(programId, { productId });

      expect(redis.keys).toHaveBeenCalledWith(`aid:products:${programId}:*`);
      expect(redis.del).toHaveBeenCalled();
    });
  });

  describe('findProductEligibility', () => {
    it('should return cached data if available', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      redis.get.mockResolvedValue(JSON.stringify([mockProductEligibility]));

      const result = await service.findProductEligibility(programId);

      expect(result).toHaveLength(1);
      expect(productEligibilityRepo.findByProgramId).not.toHaveBeenCalled();
    });

    it('should query and cache when no cache', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      redis.get.mockResolvedValue(null);
      productEligibilityRepo.findByProgramId.mockResolvedValue([mockProductEligibility]);

      const result = await service.findProductEligibility(programId);

      expect(result).toHaveLength(1);
      expect(redis.set).toHaveBeenCalled();
    });

    it('should pass includeExpired option', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productEligibilityRepo.findByProgramId.mockResolvedValue([]);

      await service.findProductEligibility(programId, { includeExpired: true });

      expect(productEligibilityRepo.findByProgramId).toHaveBeenCalledWith(programId, {
        includeExpired: true,
      });
    });
  });

  describe('updateProductEligibility', () => {
    it('should update product eligibility', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productEligibilityRepo.findById.mockResolvedValue(mockProductEligibility);
      productEligibilityRepo.update.mockResolvedValue({
        ...mockProductEligibility,
        eligible: false,
      });

      const result = await service.updateProductEligibility(
        programId,
        productEligibilityId,
        { eligible: false },
      );

      expect(result.eligible).toBe(false);
    });

    it('should throw NotFoundException if eligibility not found', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productEligibilityRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.updateProductEligibility(programId, productEligibilityId, { eligible: false }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if eligibility belongs to different program', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productEligibilityRepo.findById.mockResolvedValue({
        ...mockProductEligibility,
        aidProgramId: 'different-program-id',
      });

      await expect(
        service.updateProductEligibility(programId, productEligibilityId, { eligible: false }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteProductEligibility', () => {
    it('should delete product eligibility', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productEligibilityRepo.findById.mockResolvedValue(mockProductEligibility);
      productEligibilityRepo.delete.mockResolvedValue(true);

      await expect(
        service.deleteProductEligibility(programId, productEligibilityId),
      ).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if not found', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      productEligibilityRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.deleteProductEligibility(programId, productEligibilityId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── Supermarket Eligibility ──────────────────────────────────────────────

  describe('createSupermarketEligibility', () => {
    it('should create supermarket eligibility', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      supermarketsService.findById.mockResolvedValue({} as any);
      supermarketEligibilityRepo.findByProgramAndSupermarket.mockResolvedValue(undefined);
      supermarketEligibilityRepo.create.mockResolvedValue(mockSupermarketEligibility);

      const result = await service.createSupermarketEligibility(programId, {
        supermarketId,
      });

      expect(result.aidSupermarketEligibilityId).toBe(supermarketEligibilityId);
      expect(result.supermarketId).toBe(supermarketId);
    });

    it('should throw ConflictException if duplicate', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      supermarketsService.findById.mockResolvedValue({} as any);
      supermarketEligibilityRepo.findByProgramAndSupermarket.mockResolvedValue(
        mockSupermarketEligibility,
      );

      await expect(
        service.createSupermarketEligibility(programId, { supermarketId }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findSupermarketEligibility', () => {
    it('should return cached data if available', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      redis.get.mockResolvedValue(JSON.stringify([mockSupermarketEligibility]));

      const result = await service.findSupermarketEligibility(programId);

      expect(result).toHaveLength(1);
      expect(supermarketEligibilityRepo.findByProgramId).not.toHaveBeenCalled();
    });

    it('should query and cache when no cache', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      redis.get.mockResolvedValue(null);
      supermarketEligibilityRepo.findByProgramId.mockResolvedValue([
        mockSupermarketEligibility,
      ]);

      const result = await service.findSupermarketEligibility(programId);

      expect(result).toHaveLength(1);
      expect(redis.set).toHaveBeenCalled();
    });
  });

  describe('updateSupermarketEligibility', () => {
    it('should update supermarket eligibility', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      supermarketEligibilityRepo.findById.mockResolvedValue(mockSupermarketEligibility);
      supermarketEligibilityRepo.update.mockResolvedValue({
        ...mockSupermarketEligibility,
        eligible: false,
      });

      const result = await service.updateSupermarketEligibility(
        programId,
        supermarketEligibilityId,
        { eligible: false },
      );

      expect(result.eligible).toBe(false);
    });

    it('should throw NotFoundException if not found', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      supermarketEligibilityRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.updateSupermarketEligibility(programId, supermarketEligibilityId, {
          eligible: false,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteSupermarketEligibility', () => {
    it('should delete supermarket eligibility', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      supermarketEligibilityRepo.findById.mockResolvedValue(mockSupermarketEligibility);
      supermarketEligibilityRepo.delete.mockResolvedValue(true);

      await expect(
        service.deleteSupermarketEligibility(programId, supermarketEligibilityId),
      ).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if not found', async () => {
      programsService.getOrThrow.mockResolvedValue(mockProgram);
      supermarketEligibilityRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.deleteSupermarketEligibility(programId, supermarketEligibilityId),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
