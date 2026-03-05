import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AlertRulesService } from '../services/alert-rules.service';
import { AlertRulesRepository } from '../repositories/alert-rules.repository';
import { ProductsService } from '@modules/products/services';
import { AlertDirection } from '@valuetrack/shared-types';

describe('AlertRulesService', () => {
  let service: AlertRulesService;
  let rulesRepo: jest.Mocked<AlertRulesRepository>;
  let productsService: jest.Mocked<ProductsService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const otherUserId = '550e8400-e29b-41d4-a716-446655440002';
  const ruleId = '550e8400-e29b-41d4-a716-446655440010';
  const productId = '550e8400-e29b-41d4-a716-446655440020';

  const mockRule = {
    alertRuleId: ruleId,
    userId,
    productId,
    targetPrice: '5.50',
    direction: 'below',
    cooldownMinutes: 1440,
    isActive: true,
    createdAt: new Date('2026-03-01T10:00:00Z'),
    updatedAt: new Date('2026-03-01T10:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertRulesService,
        {
          provide: AlertRulesRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByUserId: jest.fn(),
            findAll: jest.fn(),
            countActiveByUserId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: ProductsService,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(10),
          },
        },
      ],
    }).compile();

    service = module.get<AlertRulesService>(AlertRulesService);
    rulesRepo = module.get(AlertRulesRepository) as jest.Mocked<AlertRulesRepository>;
    productsService = module.get(ProductsService) as jest.Mocked<ProductsService>;
  });

  // ─── create ─────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('should create an alert rule', async () => {
      productsService.findById.mockResolvedValue({} as any);
      rulesRepo.countActiveByUserId.mockResolvedValue(3);
      rulesRepo.create.mockResolvedValue(mockRule as any);

      const result = await service.create(userId, {
        productId,
        targetPrice: 5.5,
        direction: AlertDirection.BELOW,
      });

      expect(result.alertRuleId).toBe(ruleId);
      expect(result.targetPrice).toBe(5.5);
      expect(result.direction).toBe('below');
      expect(productsService.findById).toHaveBeenCalledWith(productId);
      expect(rulesRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId,
          productId,
          targetPrice: '5.5',
          direction: AlertDirection.BELOW,
        }),
      );
    });

    it('should throw UnprocessableEntityException when limit reached', async () => {
      productsService.findById.mockResolvedValue({} as any);
      rulesRepo.countActiveByUserId.mockResolvedValue(10);

      await expect(
        service.create(userId, {
          productId,
          targetPrice: 5.5,
          direction: AlertDirection.BELOW,
        }),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('should throw NotFoundException for invalid product', async () => {
      productsService.findById.mockRejectedValue(new NotFoundException());

      await expect(
        service.create(userId, {
          productId: 'nonexistent',
          targetPrice: 5.5,
          direction: AlertDirection.BELOW,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should use default cooldown if not provided', async () => {
      productsService.findById.mockResolvedValue({} as any);
      rulesRepo.countActiveByUserId.mockResolvedValue(0);
      rulesRepo.create.mockResolvedValue(mockRule as any);

      await service.create(userId, {
        productId,
        targetPrice: 5.5,
        direction: AlertDirection.BELOW,
      });

      expect(rulesRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ cooldownMinutes: 1440 }),
      );
    });
  });

  // ─── findById ───────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('should return a rule for the owner', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      const result = await service.findById(ruleId, userId, false);
      expect(result.alertRuleId).toBe(ruleId);
    });

    it('should allow admin to view any rule', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      const result = await service.findById(ruleId, otherUserId, true);
      expect(result.alertRuleId).toBe(ruleId);
    });

    it('should throw NotFoundException if not found', async () => {
      rulesRepo.findById.mockResolvedValue(undefined);

      await expect(service.findById('nonexistent', userId, false)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException for non-owner non-admin', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      await expect(service.findById(ruleId, otherUserId, false)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ─── findByUserId ─────────────────────────────────────────────────────────

  describe('findByUserId', () => {
    it('should return paginated rules', async () => {
      rulesRepo.findByUserId.mockResolvedValue({ data: [mockRule as any], total: 1 });

      const result = await service.findByUserId(userId, { page: 1, limit: 20 });
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });
  });

  // ─── findAll ──────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return all rules with pagination', async () => {
      rulesRepo.findAll.mockResolvedValue({ data: [mockRule as any], total: 1 });

      const result = await service.findAll({ page: 1, limit: 20 });
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
    });
  });

  // ─── update ─────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('should update rule fields for owner', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);
      const updatedRule = { ...mockRule, targetPrice: '8.00' };
      rulesRepo.update.mockResolvedValue(updatedRule as any);

      const result = await service.update(ruleId, userId, false, { targetPrice: 8 });
      expect(result.targetPrice).toBe(8);
      expect(rulesRepo.update).toHaveBeenCalledWith(
        ruleId,
        expect.objectContaining({ targetPrice: '8' }),
      );
    });

    it('should throw ForbiddenException for non-owner non-admin', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      await expect(
        service.update(ruleId, otherUserId, false, { targetPrice: 8 }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow admin to update any rule', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);
      rulesRepo.update.mockResolvedValue(mockRule as any);

      await expect(
        service.update(ruleId, otherUserId, true, { targetPrice: 8 }),
      ).resolves.toBeDefined();
    });
  });

  // ─── delete ─────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('should delete a rule for owner', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);
      rulesRepo.delete.mockResolvedValue(true);

      await expect(service.delete(ruleId, userId, false)).resolves.toBeUndefined();
      expect(rulesRepo.delete).toHaveBeenCalledWith(ruleId);
    });

    it('should throw NotFoundException if not found', async () => {
      rulesRepo.findById.mockResolvedValue(undefined);

      await expect(service.delete('nonexistent', userId, false)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException for non-owner non-admin', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      await expect(service.delete(ruleId, otherUserId, false)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should allow admin to delete any rule', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);
      rulesRepo.delete.mockResolvedValue(true);

      await expect(service.delete(ruleId, otherUserId, true)).resolves.toBeUndefined();
    });
  });

  // ─── validateOwnership ────────────────────────────────────────────────────

  describe('validateOwnership', () => {
    it('should return rule for owner', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      const result = await service.validateOwnership(ruleId, userId, false);
      expect(result.alertRuleId).toBe(ruleId);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      await expect(
        service.validateOwnership(ruleId, otherUserId, false),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should allow admin to bypass ownership check', async () => {
      rulesRepo.findById.mockResolvedValue(mockRule as any);

      const result = await service.validateOwnership(ruleId, otherUserId, true);
      expect(result.alertRuleId).toBe(ruleId);
    });

    it('should throw NotFoundException if not found', async () => {
      rulesRepo.findById.mockResolvedValue(undefined);

      await expect(
        service.validateOwnership('nonexistent', userId, false),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
