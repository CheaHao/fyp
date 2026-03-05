import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { PricePredictionsService } from '../services';
import { CreatePricePredictionDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';

@Controller('price-predictions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PricePredictionsController {
  constructor(private readonly pricePredictionsService: PricePredictionsService) {}

  @Post()
  @Roles('admin')
  async create(@Body() dto: CreatePricePredictionDto) {
    return this.pricePredictionsService.create(dto);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.pricePredictionsService.findById(id);
  }

  @Get('product/:productId')
  async findByProduct(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    return this.pricePredictionsService.findByProductId(productId, pageNum, limitNum);
  }

  @Get('product/:productId/latest')
  async findLatestByProduct(@Param('productId', ParseUUIDPipe) productId: string) {
    return this.pricePredictionsService.findLatestByProductId(productId);
  }

  @Get('product/:productId/horizon/:horizonDays')
  async findByProductAndHorizon(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('horizonDays', ParseIntPipe) horizonDays: number,
  ) {
    return this.pricePredictionsService.findByProductIdAndHorizon(productId, horizonDays);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.pricePredictionsService.delete(id);
  }
}
