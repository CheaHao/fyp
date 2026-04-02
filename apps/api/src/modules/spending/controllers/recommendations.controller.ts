import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { RecommendationsService } from '../services/recommendations.service';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { UserRole } from '@valuetrack/shared-types';
import { hasMinRole } from '@common/constants/permissions';
import { RecommendationsResult } from '../interfaces';

@Controller('spending/recommendations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @Get()
  async getRecommendations(
    @CurrentUser() user: { userId: string; role: string },
    @Query('userId') queryUserId?: string,
  ) {
    const userId = queryUserId && hasMinRole(user.role, UserRole.STAFF) ? queryUserId : user.userId;
    const result = await this.recommendationsService.getRecommendations(userId);
    return {
      data: result.recommendations,
      generatedAt: result.generatedAt,
    };
  }
}
