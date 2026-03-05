import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { AlertEventsService } from '../services/alert-events.service';
import { AlertEventsRepository } from '../repositories/alert-events.repository';
import { AlertRulesService } from '../services/alert-rules.service';

describe('AlertEventsService', () => {
  let service: AlertEventsService;
  let eventsRepo: jest.Mocked<AlertEventsRepository>;
  let rulesService: jest.Mocked<AlertRulesService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const otherUserId = '550e8400-e29b-41d4-a716-446655440002';
  const ruleId = '550e8400-e29b-41d4-a716-446655440010';
  const eventId = '550e8400-e29b-41d4-a716-446655440030';

  const mockRule = {
    alertRuleId: ruleId,
    userId,
    productId: '550e8400-e29b-41d4-a716-446655440020',
    targetPrice: '5.50',
    direction: 'below',
    cooldownMinutes: 1440,
    isActive: true,
    createdAt: new Date('2026-03-01T10:00:00Z'),
    updatedAt: new Date('2026-03-01T10:00:00Z'),
  };

  const mockEvent = {
    alertEventId: eventId,
    alertRuleId: ruleId,
    observedPrice: '4.80',
    triggeredAt: new Date('2026-03-05T08:00:00Z'),
    status: 'sent',
    errorCode: null,
    payloadRef: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertEventsService,
        {
          provide: AlertEventsRepository,
          useValue: {
            findByRuleId: jest.fn(),
          },
        },
        {
          provide: AlertRulesService,
          useValue: {
            validateOwnership: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AlertEventsService>(AlertEventsService);
    eventsRepo = module.get(AlertEventsRepository) as jest.Mocked<AlertEventsRepository>;
    rulesService = module.get(AlertRulesService) as jest.Mocked<AlertRulesService>;
  });

  // ─── findByRuleId ─────────────────────────────────────────────────────────

  describe('findByRuleId', () => {
    it('should return paginated events for rule owner', async () => {
      rulesService.validateOwnership.mockResolvedValue(mockRule as any);
      eventsRepo.findByRuleId.mockResolvedValue({ data: [mockEvent as any], total: 1 });

      const result = await service.findByRuleId(ruleId, userId, false, { page: 1, limit: 20 });
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.data[0].observedPrice).toBe(4.8);
      expect(result.data[0].status).toBe('sent');
      expect(rulesService.validateOwnership).toHaveBeenCalledWith(ruleId, userId, false);
    });

    it('should allow admin to view events for any rule', async () => {
      rulesService.validateOwnership.mockResolvedValue(mockRule as any);
      eventsRepo.findByRuleId.mockResolvedValue({ data: [mockEvent as any], total: 1 });

      const result = await service.findByRuleId(ruleId, otherUserId, true, { page: 1, limit: 20 });
      expect(result.data).toHaveLength(1);
      expect(rulesService.validateOwnership).toHaveBeenCalledWith(ruleId, otherUserId, true);
    });

    it('should throw NotFoundException if rule not found', async () => {
      rulesService.validateOwnership.mockRejectedValue(new NotFoundException());

      await expect(
        service.findByRuleId('nonexistent', userId, false),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for non-owner non-admin', async () => {
      rulesService.validateOwnership.mockRejectedValue(new ForbiddenException());

      await expect(
        service.findByRuleId(ruleId, otherUserId, false),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should return empty list when no events exist', async () => {
      rulesService.validateOwnership.mockResolvedValue(mockRule as any);
      eventsRepo.findByRuleId.mockResolvedValue({ data: [], total: 0 });

      const result = await service.findByRuleId(ruleId, userId, false);
      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });
});
