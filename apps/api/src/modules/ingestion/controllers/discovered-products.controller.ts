import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { STAFF_AND_ABOVE } from '@common/constants/permissions';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { DiscoveredProductsRepository } from '../repositories';
import { DiscoveredProductConversionService } from '../services';
import {
  BulkConvertDto,
  BulkLinkDto,
  ConvertDiscoveredProductDto,
  DiscoveredProductQueryDto,
  DiscoveredProductResponseDto,
  LinkDiscoveredProductDto,
  UpdateDiscoveredProductDto,
  UpdateDiscoveredProductStatusDto,
} from '../dto';

@Controller('discovered-products')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
@Roles(...STAFF_AND_ABOVE)
export class DiscoveredProductsController {
  constructor(
    private readonly discoveredProductsRepository: DiscoveredProductsRepository,
    private readonly conversionService: DiscoveredProductConversionService,
  ) {}

  /** List discovered products for the admin dashboard. */
  @Get()
  async findAll(@Query() query: DiscoveredProductQueryDto) {
    const status = query.status;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const { data, total } = status
      ? await this.discoveredProductsRepository.findByStatus(status, page, limit)
      : await this.discoveredProductsRepository.findPaginated(page, limit);

    return {
      data: data.map((d) => this.toResponseDto(d)),
      total,
      page,
      limit,
    };
  }

  /** Bulk convert multiple discovered products into new canonical products. */
  @Post('bulk-convert')
  @Audited({ action: 'bulk_convert_discovered_products', entityType: 'discovered_product' })
  async bulkConvert(@Body() dto: BulkConvertDto) {
    return this.conversionService.bulkConvert(dto.discoveredProductIds);
  }

  /** Bulk link multiple discovered products to existing canonical products. */
  @Post('bulk-link')
  @Audited({ action: 'bulk_link_discovered_products', entityType: 'discovered_product' })
  async bulkLink(@Body() dto: BulkLinkDto) {
    return this.conversionService.bulkLink(dto.items);
  }

  @Get(':id')
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    const dp = await this.discoveredProductsRepository.findById(id);
    if (!dp) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return this.toResponseDto({ ...dp, matchCandidateName: null, matchCandidateBrand: null });
  }

  /** Update a discovered product's editable fields. */
  @Put(':id')
  @Audited({
    action: 'update_discovered_product',
    entityType: 'discovered_product',
    entityIdParam: 'id',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDiscoveredProductDto,
    @Req() req?: Request,
  ) {
    const current = await this.discoveredProductsRepository.findById(id);
    if (!current) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    if (req) {
      (req as any).auditOldValue = current;
    }

    const updated = await this.discoveredProductsRepository.update(id, dto);
    if (!updated) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return this.toResponseDto({ ...updated, matchCandidateName: null, matchCandidateBrand: null });
  }

  /** Delete a discovered product. */
  @Delete(':id')
  @Audited({
    action: 'delete_discovered_product',
    entityType: 'discovered_product',
    entityIdParam: 'id',
  })
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req?: Request) {
    const current = await this.discoveredProductsRepository.findById(id);
    if (!current) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    if (req) {
      (req as any).auditOldValue = current;
    }

    const deleted = await this.discoveredProductsRepository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return { message: 'Discovered product deleted' };
  }

  /** Transition a discovered product to approved or dismissed. */
  @Patch(':id/status')
  @Audited({
    action: 'update_discovered_product_status',
    entityType: 'discovered_product',
    entityIdParam: 'id',
  })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDiscoveredProductStatusDto,
    @Req() req?: Request,
  ) {
    const current = await this.discoveredProductsRepository.findById(id);
    if (!current) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    if (req) {
      (req as any).auditOldValue = current;
    }

    const updated = await this.discoveredProductsRepository.updateStatus(id, dto.status);
    if (!updated) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return this.toResponseDto({ ...updated, matchCandidateName: null, matchCandidateBrand: null });
  }

  /** Convert a discovered product into a new canonical product and listing. */
  @Post(':id/convert')
  @Audited({
    action: 'convert_discovered_product',
    entityType: 'discovered_product',
    entityIdParam: 'id',
  })
  async convert(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertDiscoveredProductDto,
    @Req() req?: Request,
  ) {
    const current = await this.discoveredProductsRepository.findById(id);
    if (!current) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    if (req) {
      (req as any).auditOldValue = current;
    }

    return this.conversionService.convert(id, dto);
  }

  /** Link a discovered product to an existing canonical product. */
  @Post(':id/link')
  @Audited({
    action: 'link_discovered_product',
    entityType: 'discovered_product',
    entityIdParam: 'id',
  })
  async link(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LinkDiscoveredProductDto,
    @Req() req?: Request,
  ) {
    const current = await this.discoveredProductsRepository.findById(id);
    if (!current) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    if (req) {
      (req as any).auditOldValue = current;
    }

    return this.conversionService.link(id, dto.productId);
  }

  /** Map the DB row to a flat response DTO, stripping internal fields like rawData. */
  private toResponseDto(dp: {
    discoveredProductId: string;
    supermarketId: string;
    retailerSku: string;
    name: string;
    brand: string | null;
    price: string | null;
    sourceUrl: string | null;
    categoryHint: string | null;
    imageUrl: string | null;
    matchCandidateProductId: string | null;
    matchCandidateName: string | null;
    matchCandidateBrand: string | null;
    status: string;
    discoveredAt: Date;
    reviewedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): DiscoveredProductResponseDto {
    return {
      discoveredProductId: dp.discoveredProductId,
      supermarketId: dp.supermarketId,
      retailerSku: dp.retailerSku,
      name: dp.name,
      brand: dp.brand,
      price: dp.price,
      sourceUrl: dp.sourceUrl,
      categoryHint: dp.categoryHint,
      imageUrl: dp.imageUrl,
      matchCandidateProductId: dp.matchCandidateProductId,
      matchCandidateName: dp.matchCandidateName,
      matchCandidateBrand: dp.matchCandidateBrand,
      status: dp.status,
      discoveredAt: dp.discoveredAt,
      reviewedAt: dp.reviewedAt,
      createdAt: dp.createdAt,
      updatedAt: dp.updatedAt,
    };
  }
}
