import { Controller, Get, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { AlertEventsService } from '../services';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { UserRole } from '@valuetrack/shared-types';
import { hasMinRole } from '@common/constants/permissions';

@Controller('alerts/rules/:ruleId/events')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlertEventsController {
  constructor(private readonly eventsService: AlertEventsService) {}

  @Get()
  async findAll(
    @CurrentUser() user: { userId: string; role: string },
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.eventsService.findByRuleId(
      ruleId,
      user.userId,
      hasMinRole(user.role, UserRole.STAFF),
      {
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 20,
      },
    );
  }
}
