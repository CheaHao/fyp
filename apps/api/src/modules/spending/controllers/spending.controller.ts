import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { SpendingService, SpendingAnalyticsService, RecommendationsService } from '../services';
import { CreateSpendingTransactionDto, UpdateSpendingTransactionDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { UserRole } from '@valuetrack/shared-types';
import { hasMinRole } from '@common/constants/permissions';

@Controller('spending')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SpendingController {
  constructor(
    private readonly spendingService: SpendingService,
    private readonly analyticsService: SpendingAnalyticsService,
    private readonly recommendationsService: RecommendationsService,
  ) {}

  @Post()
  async create(@CurrentUser('userId') userId: string, @Body() dto: CreateSpendingTransactionDto) {
    const result = await this.spendingService.create(userId, dto);
    // Invalidate analytics cache on write
    await this.analyticsService.invalidateCache(userId);
    await this.recommendationsService.invalidateCache(userId);
    return result;
  }

  @Get()
  async findAll(
    @CurrentUser('userId') userId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('storeId') storeId?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.spendingService.findByUserId(userId, {
      startDate,
      endDate,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      storeId,
      categoryId,
    });
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: { userId: string; role: string },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.spendingService.findById(id, user.userId, hasMinRole(user.role, UserRole.STAFF));
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: { userId: string; role: string },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpendingTransactionDto,
  ) {
    const result = await this.spendingService.update(
      id,
      user.userId,
      hasMinRole(user.role, UserRole.STAFF),
      dto,
    );
    // Invalidate analytics cache on write
    await this.analyticsService.invalidateCache(user.userId);
    await this.recommendationsService.invalidateCache(user.userId);
    return result;
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: { userId: string; role: string },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.spendingService.delete(id, user.userId, hasMinRole(user.role, UserRole.STAFF));
    // Invalidate analytics cache on write
    await this.analyticsService.invalidateCache(user.userId);
    await this.recommendationsService.invalidateCache(user.userId);
  }
}
