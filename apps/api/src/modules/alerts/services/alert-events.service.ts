import { Injectable, Logger } from '@nestjs/common';
import { AlertEventsRepository } from '../repositories';
import { AlertRulesService } from './alert-rules.service';
import { AlertEventResponseDto } from '../dto';
import { AlertEvent } from '../interfaces';

@Injectable()
export class AlertEventsService {
  private readonly logger = new Logger(AlertEventsService.name);

  constructor(
    private readonly eventsRepo: AlertEventsRepository,
    private readonly rulesService: AlertRulesService,
  ) {}

  async findByRuleId(
    ruleId: string,
    userId: string,
    isAdmin: boolean,
    options?: { page?: number; limit?: number },
  ) {
    // Validate rule exists and user has access
    await this.rulesService.validateOwnership(ruleId, userId, isAdmin);

    const { data, total } = await this.eventsRepo.findByRuleId(ruleId, options);

    return {
      data: data.map((e) => this.toResponseDto(e)),
      total,
      page: options?.page ?? 1,
      limit: options?.limit ?? 20,
    };
  }

  private toResponseDto(event: AlertEvent): AlertEventResponseDto {
    return {
      alertEventId: event.alertEventId,
      alertRuleId: event.alertRuleId,
      observedPrice: Number(event.observedPrice),
      triggeredAt: event.triggeredAt,
      status: event.status,
      errorCode: event.errorCode,
      payloadRef: event.payloadRef,
    };
  }
}
