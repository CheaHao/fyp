import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SpendingAnalyticsService } from '../services';
import { AnalyticsQueryDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { UserRole } from '@valuetrack/shared-types';
import { hasMinRole } from '@common/constants/permissions';

@Controller('spending/analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SpendingAnalyticsController {
  constructor(private readonly analyticsService: SpendingAnalyticsService) {}

  /**
   * Resolve the effective userId — admin can pass ?userId= to view another user's data.
   */
  private resolveUserId(
    currentUser: { userId: string; role: string },
    queryUserId?: string,
  ): string {
    if (queryUserId && hasMinRole(currentUser.role, UserRole.STAFF)) {
      return queryUserId;
    }
    return currentUser.userId;
  }

  @Get('monthly')
  async getMonthlySummary(
    @CurrentUser() user: { userId: string; role: string },
    @Query() query: AnalyticsQueryDto,
  ) {
    const userId = this.resolveUserId(user, query.userId);
    const data = await this.analyticsService.getMonthlySummary(
      userId,
      query.startDate,
      query.endDate,
    );
    return { data };
  }

  @Get('by-category')
  async getCategoryBreakdown(
    @CurrentUser() user: { userId: string; role: string },
    @Query() query: AnalyticsQueryDto,
  ) {
    const userId = this.resolveUserId(user, query.userId);
    const data = await this.analyticsService.getCategoryBreakdown(
      userId,
      query.startDate,
      query.endDate,
    );
    return { data };
  }

  @Get('by-store')
  async getStoreBreakdown(
    @CurrentUser() user: { userId: string; role: string },
    @Query() query: AnalyticsQueryDto,
  ) {
    const userId = this.resolveUserId(user, query.userId);
    const data = await this.analyticsService.getStoreBreakdown(
      userId,
      query.startDate,
      query.endDate,
    );
    return { data };
  }

  @Get('trends')
  async getTrends(
    @CurrentUser() user: { userId: string; role: string },
    @Query() query: AnalyticsQueryDto,
  ) {
    const userId = this.resolveUserId(user, query.userId);
    const data = await this.analyticsService.getTrends(
      userId,
      query.period ?? 'monthly',
      query.startDate,
      query.endDate,
    );
    return { data };
  }
}
