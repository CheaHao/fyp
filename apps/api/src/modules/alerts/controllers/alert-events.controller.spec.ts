import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AlertEventsController } from '../controllers/alert-events.controller';
import { AlertEventsService } from '../services/alert-events.service';

describe('AlertEventsController', () => {
  let controller: AlertEventsController;
  let eventsService: jest.Mocked<AlertEventsService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const ruleId = '550e8400-e29b-41d4-a716-446655440010';
  const eventId = '550e8400-e29b-41d4-a716-446655440030';

  const user = { userId, email: 'test@example.com', role: 'consumer' };
  const adminUser = { userId, email: 'admin@example.com', role: 'admin' };

  const mockEventResponse = {
    alertEventId: eventId,
    alertRuleId: ruleId,
    observedPrice: 4.8,
    triggeredAt: new Date('2026-03-05T08:00:00Z'),
    status: 'sent',
    errorCode: null,
    payloadRef: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlertEventsController],
      providers: [
        {
          provide: AlertEventsService,
          useValue: {
            findByRuleId: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<AlertEventsController>(AlertEventsController);
    eventsService = module.get(AlertEventsService) as jest.Mocked<AlertEventsService>;
  });

  describe('findAll', () => {
    it('should return paginated events for rule owner', async () => {
      const paginated = { data: [mockEventResponse], total: 1, page: 1, limit: 20 };
      eventsService.findByRuleId.mockResolvedValue(paginated as any);

      const result = await controller.findAll(user, ruleId, '1', '20');
      expect(result).toEqual(paginated);
      expect(eventsService.findByRuleId).toHaveBeenCalledWith(ruleId, userId, false, {
        page: 1,
        limit: 20,
      });
    });

    it('should pass isAdmin=true for admin users', async () => {
      const paginated = { data: [mockEventResponse], total: 1, page: 1, limit: 20 };
      eventsService.findByRuleId.mockResolvedValue(paginated as any);

      await controller.findAll(adminUser, ruleId, '1', '20');
      expect(eventsService.findByRuleId).toHaveBeenCalledWith(ruleId, adminUser.userId, true, {
        page: 1,
        limit: 20,
      });
    });

    it('should propagate NotFoundException for invalid rule', async () => {
      eventsService.findByRuleId.mockRejectedValue(new NotFoundException());

      await expect(controller.findAll(user, 'nonexistent')).rejects.toThrow(NotFoundException);
    });

    it('should propagate ForbiddenException for non-owner', async () => {
      eventsService.findByRuleId.mockRejectedValue(new ForbiddenException());

      await expect(controller.findAll(user, ruleId)).rejects.toThrow(ForbiddenException);
    });

    it('should use default pagination when params not provided', async () => {
      const paginated = { data: [], total: 0, page: 1, limit: 20 };
      eventsService.findByRuleId.mockResolvedValue(paginated as any);

      await controller.findAll(user, ruleId);
      expect(eventsService.findByRuleId).toHaveBeenCalledWith(ruleId, userId, false, {
        page: 1,
        limit: 20,
      });
    });
  });
});
