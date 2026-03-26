import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AidEligibilityController } from './aid-eligibility.controller';
import { AidEligibilityService } from '../services/aid-eligibility.service';
import { AidSource } from '@valuetrack/shared-types';

describe('AidEligibilityController', () => {
  let controller: AidEligibilityController;
  let service: jest.Mocked<AidEligibilityService>;

  const programId = '550e8400-e29b-41d4-a716-446655440001';
  const productId = '550e8400-e29b-41d4-a716-446655440002';
  const supermarketId = '550e8400-e29b-41d4-a716-446655440003';
  const productEligibilityId = '550e8400-e29b-41d4-a716-446655440010';
  const supermarketEligibilityId = '550e8400-e29b-41d4-a716-446655440020';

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
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AidEligibilityController],
      providers: [
        {
          provide: AidEligibilityService,
          useValue: {
            createProductEligibility: jest.fn(),
            findProductEligibility: jest.fn(),
            updateProductEligibility: jest.fn(),
            deleteProductEligibility: jest.fn(),
            createSupermarketEligibility: jest.fn(),
            findSupermarketEligibility: jest.fn(),
            updateSupermarketEligibility: jest.fn(),
            deleteSupermarketEligibility: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<AidEligibilityController>(AidEligibilityController);
    service = module.get(AidEligibilityService) as jest.Mocked<AidEligibilityService>;
  });

  // ─── Product Eligibility ──────────────────────────────────────────────────

  describe('createProductEligibility', () => {
    it('should create product eligibility', async () => {
      service.createProductEligibility.mockResolvedValue(mockProductEligibility);

      const result = await controller.createProductEligibility(programId, {
        productId,
        eligible: true,
        source: AidSource.MANUAL,
      });

      expect(result).toEqual(mockProductEligibility);
      expect(service.createProductEligibility).toHaveBeenCalledWith(programId, {
        productId,
        eligible: true,
        source: AidSource.MANUAL,
      });
    });
  });

  describe('findProductEligibility', () => {
    it('should return product eligibility list', async () => {
      service.findProductEligibility.mockResolvedValue([mockProductEligibility]);

      const result = await controller.findProductEligibility(programId, {});

      expect(result).toHaveLength(1);
      expect(service.findProductEligibility).toHaveBeenCalledWith(programId, {
        includeExpired: false,
      });
    });

    it('should pass includeExpired option', async () => {
      service.findProductEligibility.mockResolvedValue([]);

      await controller.findProductEligibility(programId, { includeExpired: 'true' });

      expect(service.findProductEligibility).toHaveBeenCalledWith(programId, {
        includeExpired: true,
      });
    });
  });

  describe('updateProductEligibility', () => {
    it('should update product eligibility', async () => {
      const updated = { ...mockProductEligibility, eligible: false };
      service.updateProductEligibility.mockResolvedValue(updated);

      const result = await controller.updateProductEligibility(
        programId,
        productEligibilityId,
        { eligible: false },
      );

      expect(result.eligible).toBe(false);
    });
  });

  describe('deleteProductEligibility', () => {
    it('should delete product eligibility', async () => {
      service.deleteProductEligibility.mockResolvedValue(undefined);

      await expect(
        controller.deleteProductEligibility(programId, productEligibilityId),
      ).resolves.toBeUndefined();
    });
  });

  // ─── Supermarket Eligibility ──────────────────────────────────────────────

  describe('createSupermarketEligibility', () => {
    it('should create supermarket eligibility', async () => {
      service.createSupermarketEligibility.mockResolvedValue(mockSupermarketEligibility);

      const result = await controller.createSupermarketEligibility(programId, {
        supermarketId,
      });

      expect(result).toEqual(mockSupermarketEligibility);
    });
  });

  describe('findSupermarketEligibility', () => {
    it('should return supermarket eligibility list', async () => {
      service.findSupermarketEligibility.mockResolvedValue([mockSupermarketEligibility]);

      const result = await controller.findSupermarketEligibility(programId, {});

      expect(result).toHaveLength(1);
    });
  });

  describe('updateSupermarketEligibility', () => {
    it('should update supermarket eligibility', async () => {
      const updated = { ...mockSupermarketEligibility, eligible: false };
      service.updateSupermarketEligibility.mockResolvedValue(updated);

      const result = await controller.updateSupermarketEligibility(
        programId,
        supermarketEligibilityId,
        { eligible: false },
      );

      expect(result.eligible).toBe(false);
    });
  });

  describe('deleteSupermarketEligibility', () => {
    it('should delete supermarket eligibility', async () => {
      service.deleteSupermarketEligibility.mockResolvedValue(undefined);

      await expect(
        controller.deleteSupermarketEligibility(programId, supermarketEligibilityId),
      ).resolves.toBeUndefined();
    });
  });
});
