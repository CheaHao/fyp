// ─── SCRAPING FLOW — STEP 7 (API Container) — REVIEW API ────────────────────
//
// REST controller for the discovered-products review queue.
//
// After adapters scrape products and the repository inserts them into the
// discovered_products table (Step 6), admins use these endpoints to review,
// approve, or dismiss each item before it becomes a canonical product listing.
//
// Endpoints:
//   GET  /discovered-products          — paginated list filtered by status
//   GET  /discovered-products/:id       — single product detail
//   PATCH /discovered-products/:id/status — approve / dismiss a product
//
// All endpoints require admin role (JWT + RolesGuard).
// ─────────────────────────────────────────────────────────────────────────────

import {
  Controller,
  Get,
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
import { DiscoveredProductsRepository } from '../repositories';
import {
  UpdateDiscoveredProductStatusDto,
  DiscoveredProductQueryDto,
  DiscoveredProductResponseDto,
} from '../dto';
import { DiscoveredProductStatus } from '@valuetrack/shared-types';

@Controller('discovered-products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class DiscoveredProductsController {
  constructor(private readonly discoveredProductsRepository: DiscoveredProductsRepository) {}

  /** List discovered products, defaulting to PENDING status for the review queue. */
  @Get()
  async findAll(@Query() query: DiscoveredProductQueryDto) {
    const status = query.status ?? DiscoveredProductStatus.PENDING;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const { data, total } = await this.discoveredProductsRepository.findByStatus(
      status,
      page,
      limit,
    );

    return {
      data: data.map((d) => this.toResponseDto(d)),
      total,
      page,
      limit,
    };
  }

  @Get(':id')
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    const dp = await this.discoveredProductsRepository.findById(id);
    if (!dp) {
      throw new NotFoundException(`Discovered product ${id} not found`);
    }
    return this.toResponseDto(dp);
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
    return this.toResponseDto(updated);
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
      status: dp.status,
      discoveredAt: dp.discoveredAt,
      reviewedAt: dp.reviewedAt,
      createdAt: dp.createdAt,
      updatedAt: dp.updatedAt,
    };
  }
}
