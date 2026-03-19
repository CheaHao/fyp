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
import { CurrentPricesService } from '../services';
import { CreateCurrentPriceDto, UpdateCurrentPriceDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';

@Controller('current-prices')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CurrentPricesController {
  constructor(private readonly currentPricesService: CurrentPricesService) {}

  @Post()
  @Roles('admin')
  async upsert(@Body() dto: CreateCurrentPriceDto) {
    return this.currentPricesService.upsert(dto);
  }

  @Get()
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('supermarketId') supermarketId?: string,
    @Query('productId') productId?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    return this.currentPricesService.findAll(pageNum, limitNum, {
      supermarketId,
      productId,
      categoryId,
    });
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.currentPricesService.findById(id);
  }

  @Get('listing/:listingId')
  async findByListing(@Param('listingId', ParseUUIDPipe) listingId: string) {
    return this.currentPricesService.findByListingId(listingId);
  }

  @Patch(':id')
  @Roles('admin')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCurrentPriceDto) {
    return this.currentPricesService.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.currentPricesService.delete(id);
  }
}
