import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AidEligibilityController } from './aid-eligibility.controller';
import { AidEligibilityService } from '../services/aid-eligibility.service';
import { SaraEligibilitySyncService } from '../services/sara-eligibility-sync.service';
import { SaraRecommendationService } from '../services/sara-recommendation.service';
import { ApprovalsService } from '@modules/approvals/services';
import { AuditService } from '@modules/audit/services';
import { AidSource } from '@valuetrack/shared-types';

describe('AidEligibilityController', () => {
  let controller: AidEligibilityController;
  let service: jest.Mocked<AidEligibilityService>;
  let approvalsService: jest.Mocked<ApprovalsService>;

  const programId = '550e8400-e29b-41d4-a716-446655440001';
  const productId = '550e8400-e29b-41d4-a716-446655440002';
  const supermarketId = '550e8400-e29b-41d4-a716-446655440003';
  const productEligibilityId = '550e8400-e29b-41d4-a716-446655440010';
  const supermarketEligibilityId = '550e8400-e29b-41d4-a716-446655440020';

  const managerUser = { userId: 'user-mgr-1', role: 'manager' };
  const staffUser = { userId: 'user-staff-1', role: 'staff' };
  let mockRes: { status: jest.Mock };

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
    mockRes = { status: jest.fn() };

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
        {
          provide: ApprovalsService,
          useValue: {
            createRequest: jest.fn().mockResolvedValue({ requestId: 'req-1' }),
          },
        },
        {
          provide: SaraEligibilitySyncService,
          useValue: { syncProductEligibility: jest.fn(), syncSupermarketEligibility: jest.fn() },
        },
        { provide: SaraRecommendationService, useValue: { getRecommendations: jest.fn() } },
        { provide: AuditService, useValue: { log: jest.fn() } },
        Reflector,
      ],
    }).compile();

    controller = module.get<AidEligibilityController>(AidEligibilityController);
    service = module.get(AidEligibilityService) as jest.Mocked<AidEligibilityService>;
    approvalsService = module.get(ApprovalsService) as jest.Mocked<ApprovalsService>;
  });

  // ─── Product Eligibility ──────────────────────────────────────────────────

  describe('createProductEligibility', () => {
    const dto = { productId, eligible: true, source: AidSource.MANUAL };

    it('manager should create product eligibility directly', async () => {
      service.createProductEligibility.mockResolvedValue(mockProductEligibility);

      const result = await controller.createProductEligibility(
        programId,
        dto,
        managerUser as any,
        mockRes as any,
      );

      expect(result).toEqual(mockProductEligibility);
      expect(service.createProductEligibility).toHaveBeenCalledWith(programId, dto);
    });

    it('staff should create an approval request', async () => {
      const result = await controller.createProductEligibility(
        programId,
        dto,
        staffUser as any,
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(202);
      expect(approvalsService.createRequest).toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ requestId: 'req-1' }));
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
    it('manager should update product eligibility directly', async () => {
      const updated = { ...mockProductEligibility, eligible: false };
      service.updateProductEligibility.mockResolvedValue(updated);

      const result = await controller.updateProductEligibility(
        programId,
        productEligibilityId,
        { eligible: false },
        managerUser as any,
        mockRes as any,
      );

      expect(result).toEqual(expect.objectContaining({ eligible: false }));
    });

    it('staff should create an approval request', async () => {
      const result = await controller.updateProductEligibility(
        programId,
        productEligibilityId,
        { eligible: false },
        staffUser as any,
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(202);
      expect(approvalsService.createRequest).toHaveBeenCalled();
    });
  });

  describe('deleteProductEligibility', () => {
    it('manager should delete product eligibility directly', async () => {
      service.deleteProductEligibility.mockResolvedValue(undefined);

      await expect(
        controller.deleteProductEligibility(
          programId,
          productEligibilityId,
          managerUser as any,
          mockRes as any,
        ),
      ).resolves.toBeUndefined();
    });

    it('staff should create an approval request', async () => {
      const result = await controller.deleteProductEligibility(
        programId,
        productEligibilityId,
        staffUser as any,
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(202);
      expect(approvalsService.createRequest).toHaveBeenCalled();
    });
  });

  // ─── Supermarket Eligibility ──────────────────────────────────────────────

  describe('createSupermarketEligibility', () => {
    const dto = { supermarketId };

    it('manager should create supermarket eligibility directly', async () => {
      service.createSupermarketEligibility.mockResolvedValue(mockSupermarketEligibility);

      const result = await controller.createSupermarketEligibility(
        programId,
        dto,
        managerUser as any,
        mockRes as any,
      );

      expect(result).toEqual(mockSupermarketEligibility);
    });

    it('staff should create an approval request', async () => {
      const result = await controller.createSupermarketEligibility(
        programId,
        dto,
        staffUser as any,
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(202);
      expect(approvalsService.createRequest).toHaveBeenCalled();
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
    it('manager should update supermarket eligibility directly', async () => {
      const updated = { ...mockSupermarketEligibility, eligible: false };
      service.updateSupermarketEligibility.mockResolvedValue(updated);

      const result = await controller.updateSupermarketEligibility(
        programId,
        supermarketEligibilityId,
        { eligible: false },
        managerUser as any,
        mockRes as any,
      );

      expect(result).toEqual(expect.objectContaining({ eligible: false }));
    });

    it('staff should create an approval request', async () => {
      const result = await controller.updateSupermarketEligibility(
        programId,
        supermarketEligibilityId,
        { eligible: false },
        staffUser as any,
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(202);
      expect(approvalsService.createRequest).toHaveBeenCalled();
    });
  });

  describe('deleteSupermarketEligibility', () => {
    it('manager should delete supermarket eligibility directly', async () => {
      service.deleteSupermarketEligibility.mockResolvedValue(undefined);

      await expect(
        controller.deleteSupermarketEligibility(
          programId,
          supermarketEligibilityId,
          managerUser as any,
          mockRes as any,
        ),
      ).resolves.toBeUndefined();
    });

    it('staff should create an approval request', async () => {
      const result = await controller.deleteSupermarketEligibility(
        programId,
        supermarketEligibilityId,
        staffUser as any,
        mockRes as any,
      );

      expect(mockRes.status).toHaveBeenCalledWith(202);
      expect(approvalsService.createRequest).toHaveBeenCalled();
    });
  });
});
