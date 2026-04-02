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
  UseInterceptors,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { CurrentPricesService } from '../services';
import { CreateCurrentPriceDto, UpdateCurrentPriceDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { STAFF_AND_ABOVE } from '@common/constants/permissions';

@Controller('current-prices')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
export class CurrentPricesController {
  constructor(private readonly currentPricesService: CurrentPricesService) {}

  @Post()
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'upsert_current_price', entityType: 'current_price' })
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

  @Get('listing/:listingId')
  async findByListing(@Param('listingId', ParseUUIDPipe) listingId: string) {
    return this.currentPricesService.findByListingId(listingId);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.currentPricesService.findById(id);
  }

  @Patch(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'update_current_price', entityType: 'current_price', entityIdParam: 'id' })
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCurrentPriceDto) {
    return this.currentPricesService.update(id, dto);
  }

  @Delete(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'delete_current_price', entityType: 'current_price', entityIdParam: 'id' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const entity = await this.currentPricesService.findById(id);
    (req as any).auditOldValue = entity;
    await this.currentPricesService.delete(id);
  }
}
