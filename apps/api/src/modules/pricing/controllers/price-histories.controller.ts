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
} from '@nestjs/common';
import { PriceHistoriesService } from '../services';
import { CreatePriceHistoryDto, CreatePriceHistoryBatchDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';

@Controller('price-histories')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PriceHistoriesController {
  constructor(private readonly priceHistoriesService: PriceHistoriesService) {}

  @Post()
  @Roles('admin')
  async create(@Body() dto: CreatePriceHistoryDto) {
    return this.priceHistoriesService.create(dto);
  }

  @Post('batch')
  @Roles('admin')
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

    if (productListingId && startDate && endDate) {
      return this.priceHistoriesService.findByListingIdAndDateRange(
        productListingId,
        startDate,
        endDate,
        pageNum,
        limitNum,
      );
    }

    if (productListingId) {
      return this.priceHistoriesService.findByListingId(productListingId, pageNum, limitNum);
    }

    return this.priceHistoriesService.findAll(pageNum, limitNum);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.priceHistoriesService.findById(id);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.priceHistoriesService.delete(id);
  }
}
