import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AlertRulesController } from '../controllers/alert-rules.controller';
import { AlertRulesService } from '../services/alert-rules.service';
import { AlertDirection } from '@valuetrack/shared-types';

describe('AlertRulesController', () => {
  let controller: AlertRulesController;
  let rulesService: jest.Mocked<AlertRulesService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const ruleId = '550e8400-e29b-41d4-a716-446655440010';
  const productId = '550e8400-e29b-41d4-a716-446655440020';

  const user = { userId, email: 'test@example.com', role: 'consumer' };
  const adminUser = { userId, email: 'admin@example.com', role: 'admin' };

  const mockRuleResponse = {
    alertRuleId: ruleId,
    userId,
    productId,
    targetPrice: 5.5,
    direction: 'below',
    cooldownMinutes: 1440,
    isActive: true,
    createdAt: new Date('2026-03-01T10:00:00Z'),
    updatedAt: new Date('2026-03-01T10:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlertRulesController],
      providers: [
        {
          provide: AlertRulesService,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByUserId: jest.fn(),
            findAll: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<AlertRulesController>(AlertRulesController);
    rulesService = module.get(AlertRulesService) as jest.Mocked<AlertRulesService>;
  });

  describe('create', () => {
    it('should create an alert rule for authenticated user', async () => {
      rulesService.create.mockResolvedValue(mockRuleResponse as any);

      const dto = {
        productId,
        targetPrice: 5.5,
        direction: AlertDirection.BELOW,
      };

      const result = await controller.create(userId, dto);
      expect(result).toEqual(mockRuleResponse);
      expect(rulesService.create).toHaveBeenCalledWith(userId, dto);
    });
  });

  describe('findAll', () => {
    it('should return rules for consumer (own rules only)', async () => {
      const paginated = { data: [mockRuleResponse], total: 1, page: 1, limit: 20 };
      rulesService.findByUserId.mockResolvedValue(paginated as any);

      const result = await controller.findAll(user, '1', '20');
      expect(result).toEqual(paginated);
      expect(rulesService.findByUserId).toHaveBeenCalledWith(userId, { page: 1, limit: 20 });
    });

    it('should return all rules for admin', async () => {
      const paginated = { data: [mockRuleResponse], total: 1, page: 1, limit: 20 };
      rulesService.findAll.mockResolvedValue(paginated as any);

      const result = await controller.findAll(adminUser, '1', '20');
      expect(result).toEqual(paginated);
      expect(rulesService.findAll).toHaveBeenCalledWith({ page: 1, limit: 20 });
    });
  });

  describe('findOne', () => {
    it('should return a rule for the owner', async () => {
      rulesService.findById.mockResolvedValue(mockRuleResponse as any);

      const result = await controller.findOne(user, ruleId);
      expect(result).toEqual(mockRuleResponse);
      expect(rulesService.findById).toHaveBeenCalledWith(ruleId, userId, false);
    });

    it('should pass isAdmin=true for admin users', async () => {
      rulesService.findById.mockResolvedValue(mockRuleResponse as any);

      await controller.findOne(adminUser, ruleId);
      expect(rulesService.findById).toHaveBeenCalledWith(ruleId, adminUser.userId, true);
    });

    it('should propagate ForbiddenException', async () => {
      rulesService.findById.mockRejectedValue(new ForbiddenException());

      await expect(controller.findOne(user, ruleId)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update', () => {
    it('should update a rule', async () => {
      const updated = { ...mockRuleResponse, targetPrice: 8 };
      rulesService.update.mockResolvedValue(updated as any);

      const result = await controller.update(user, ruleId, { targetPrice: 8 });
      expect(result.targetPrice).toBe(8);
      expect(rulesService.update).toHaveBeenCalledWith(ruleId, userId, false, { targetPrice: 8 });
    });
  });

  describe('remove', () => {
    it('should delete a rule', async () => {
      rulesService.delete.mockResolvedValue(undefined);

      await expect(controller.remove(user, ruleId)).resolves.toBeUndefined();
      expect(rulesService.delete).toHaveBeenCalledWith(ruleId, userId, false);
    });
  });
});
