import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { RecommendationsService } from '../services/recommendations.service';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { UserRole } from '@valuetrack/shared-types';
import { RecommendationsResult } from '../interfaces';

@Controller('spending/recommendations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RecommendationsController {
  constructor(private readonly recommendationsService: RecommendationsService) {}

  @Get()
  async getRecommendations(
    @CurrentUser() user: { userId: string; role: string },
    @Query('userId') queryUserId?: string,
  ): Promise<RecommendationsResult> {
    const userId = queryUserId && user.role === UserRole.ADMIN ? queryUserId : user.userId;
    return this.recommendationsService.getRecommendations(userId);
  }
}
