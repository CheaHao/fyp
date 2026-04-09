import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { PriceHistoriesService } from '../services';
import { CreatePriceHistoryDto, CreatePriceHistoryBatchDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { STAFF_AND_ABOVE } from '@common/constants/permissions';

@Controller('price-histories')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
export class PriceHistoriesController {
  constructor(private readonly priceHistoriesService: PriceHistoriesService) {}

  @Post()
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'create_price_history', entityType: 'price_history' })
  async create(@Body() dto: CreatePriceHistoryDto) {
    return this.priceHistoriesService.create(dto);
  }

  @Post('batch')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'create_price_history_batch', entityType: 'price_history' })
  async createBatch(@Body() dto: CreatePriceHistoryBatchDto) {
    return this.priceHistoriesService.createBatch(dto);
  }

  @Get()
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('productListingId') productListingId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;

    if (productListingId && startDate) {
      const resolvedEndDate = endDate ?? new Date().toISOString();
      return this.priceHistoriesService.findByListingIdAndDateRange(
        productListingId,
        startDate,
        resolvedEndDate,
        pageNum,
        limitNum,
      );
    }

    if (productListingId) {
      return this.priceHistoriesService.findByListingId(productListingId, pageNum, limitNum);
    }

    return this.priceHistoriesService.findAll(pageNum, limitNum);
  }

  @Get('daily')
  async findDaily(
    @Query('productListingId') productListingId: string,
    @Query('productId') productId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    if (productId) {
      return this.priceHistoriesService.findDailyByProductIdAndDateRange(
        productId,
        startDate,
        endDate,
      );
    }
    return this.priceHistoriesService.findDailyByListingIdAndDateRange(
      productListingId,
      startDate,
      endDate,
    );
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.priceHistoriesService.findById(id);
  }

  @Delete(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'delete_price_history', entityType: 'price_history', entityIdParam: 'id' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const entity = await this.priceHistoriesService.findById(id);
    (req as any).auditOldValue = entity;
    await this.priceHistoriesService.delete(id);
  }
}
