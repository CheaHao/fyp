// ─── SCRAPING FLOW — STEP 7 (API Container) — REVIEW API ────────────────────
//
// REST controller for the discovered-products review queue.
//
// After adapters scrape products and the repository inserts them into the
// discovered_products table (Step 6), admins use these endpoints to review,
// approve, or dismiss each item before it becomes a canonical product listing.
//
// Endpoints:
//   GET    /discovered-products               — paginated list filtered by status
//   GET    /discovered-products/:id            — single product detail
//   PUT    /discovered-products/:id            — update a discovered product
//   DELETE /discovered-products/:id            — delete a discovered product
//   PATCH  /discovered-products/:id/status     — approve / dismiss a product
//   POST   /discovered-products/:id/convert    — convert to new canonical product
//   POST   /discovered-products/:id/link       — link to existing canonical product
//   POST   /discovered-products/bulk-convert   — batch convert multiple products
//   POST   /discovered-products/bulk-link      — batch link multiple products
//
// All endpoints require admin role (JWT + RolesGuard).
// ─────────────────────────────────────────────────────────────────────────────

import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  NotFoundException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { STAFF_AND_ABOVE } from '@common/constants/permissions';
import { DiscoveredProductsRepository } from '../repositories';
import { DiscoveredProductConversionService } from '../services';
import {
  UpdateDiscoveredProductStatusDto,
  UpdateDiscoveredProductDto,
  DiscoveredProductQueryDto,
  DiscoveredProductResponseDto,
  ConvertDiscoveredProductDto,
  LinkDiscoveredProductDto,
  BulkConvertDto,
  BulkLinkDto,
} from '../dto';
import { DiscoveredProductStatus } from '@valuetrack/shared-types';

@Controller('discovered-products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...STAFF_AND_ABOVE)
export class DiscoveredProductsController {
  constructor(
    private readonly discoveredProductsRepository: DiscoveredProductsRepository,
    private readonly conversionService: DiscoveredProductConversionService,
  ) {}

  /** List discovered products, defaulting to PENDING status for the review queue. */
  @Get()
  async findAll(@Query() query: DiscoveredProductQueryDto) {
    const status = query.status;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    // If no status filter (or "all"), return all statuses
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
  async bulkConvert(@Body() dto: BulkConvertDto) {
    return this.conversionService.bulkConvert(dto.discoveredProductIds);
  }

  /** Bulk link multiple discovered products to existing canonical products. */
  @Post('bulk-link')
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
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDiscoveredProductDto) {
    const updated = await this.discoveredProductsRepository.update(id, dto);
    if (!updated) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return this.toResponseDto({ ...updated, matchCandidateName: null, matchCandidateBrand: null });
  }

  /** Delete a discovered product. */
  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const deleted = await this.discoveredProductsRepository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return { message: 'Discovered product deleted' };
  }

  /** Transition a discovered product to approved or dismissed. */
  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDiscoveredProductStatusDto,
  ) {
    const updated = await this.discoveredProductsRepository.updateStatus(id, dto.status);
    if (!updated) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return this.toResponseDto({ ...updated, matchCandidateName: null, matchCandidateBrand: null });
  }

  /** Convert a discovered product into a new canonical product + listing. */
  @Post(':id/convert')
  async convert(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ConvertDiscoveredProductDto) {
    return this.conversionService.convert(id, dto);
  }

  /** Link a discovered product to an existing canonical product. */
  @Post(':id/link')
  async link(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LinkDiscoveredProductDto) {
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
