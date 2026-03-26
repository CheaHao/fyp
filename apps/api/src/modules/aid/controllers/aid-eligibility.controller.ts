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
import {
  AidEligibilityService,
  SaraEligibilitySyncService,
  SaraRecommendationService,
} from '../services';
import {
  CreateAidProductEligibilityDto,
  UpdateAidProductEligibilityDto,
  CreateAidSupermarketEligibilityDto,
  UpdateAidSupermarketEligibilityDto,
  EligibilityQueryDto,
  SaraBasketRecommendationDto,
} from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';

// ─── AID ELIGIBILITY CONTROLLER ──────────────────────────────────────────────
//
// REST endpoints for managing product/supermarket eligibility under an aid
// program. All routes are nested under /api/v1/aid/programs/:programId.
//
// Endpoints:
//   POST   /products            — create product eligibility record
//   GET    /products            — list eligible products for a program
//   PATCH  /products/:id        — update eligibility
//   DELETE /products/:id        — remove eligibility
//   POST   /supermarkets        — create supermarket eligibility
//   GET    /supermarkets        — list eligible supermarkets
//   PATCH  /supermarkets/:id    — update eligibility
//   DELETE /supermarkets/:id    — remove eligibility
//   POST   /sync/sara           — batch SARA eligibility check via MyKasih API
// ─────────────────────────────────────────────────────────────────────────────

@Controller('aid/programs/:programId')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AidEligibilityController {
  constructor(
    private readonly eligibilityService: AidEligibilityService,
    private readonly saraSyncService: SaraEligibilitySyncService,
    private readonly saraRecommendationService: SaraRecommendationService,
  ) {}

  // ─── Product Eligibility ──────────────────────────────────────────────────

  @Post('products')
  @Roles('admin')
  async createProductEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: CreateAidProductEligibilityDto,
  ) {
    return this.eligibilityService.createProductEligibility(programId, dto);
  }

  @Get('products')
  async findProductEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Query() query: EligibilityQueryDto,
  ) {
    return this.eligibilityService.findProductEligibility(programId, {
      includeExpired: query.includeExpired === 'true',
    });
  }

  @Patch('products/:eligibilityId')
  @Roles('admin')
  async updateProductEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
    @Body() dto: UpdateAidProductEligibilityDto,
  ) {
    return this.eligibilityService.updateProductEligibility(programId, eligibilityId, dto);
  }

  @Delete('products/:eligibilityId')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProductEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
  ) {
    await this.eligibilityService.deleteProductEligibility(programId, eligibilityId);
  }

  // ─── Supermarket Eligibility ──────────────────────────────────────────────

  @Post('supermarkets')
  @Roles('admin')
  async createSupermarketEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: CreateAidSupermarketEligibilityDto,
  ) {
    return this.eligibilityService.createSupermarketEligibility(programId, dto);
  }

  @Get('supermarkets')
  async findSupermarketEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Query() query: EligibilityQueryDto,
  ) {
    return this.eligibilityService.findSupermarketEligibility(programId, {
      includeExpired: query.includeExpired === 'true',
    });
  }

  @Patch('supermarkets/:eligibilityId')
  @Roles('admin')
  async updateSupermarketEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
    @Body() dto: UpdateAidSupermarketEligibilityDto,
  ) {
    return this.eligibilityService.updateSupermarketEligibility(programId, eligibilityId, dto);
  }

  @Delete('supermarkets/:eligibilityId')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSupermarketEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
  ) {
    await this.eligibilityService.deleteSupermarketEligibility(programId, eligibilityId);
  }

  // ─── SARA Product Recommendations ──────────────────────────────────────────
  // POST /api/v1/aid/programs/:programId/product-recommendations
  //
  // Returns a budget-constrained basket of SARA-eligible product recommendations
  // with reasoning. All filters (budget, cookingStyle, supermarketId,
  // dietaryTags, priority) are required in the request body.

  @Post('product-recommendations')
  async getProductRecommendations(
    @Param('programId', ParseUUIDPipe) programId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: SaraBasketRecommendationDto,
  ) {
    return this.saraRecommendationService.getRecommendations(programId, userId, dto);
  }

  // ─── SARA Sync ────────────────────────────────────────────────────────────
  // POST /api/v1/aid/programs/:programId/sync/sara
  //
  // Triggers a batch SARA eligibility check via the MyKasih public API.
  // Queries all products with a non-null barcode, POSTs each barcode to
  // the MyKasih API at 500ms intervals, and upserts the eligibility result
  // into aid_product_eligibility.
  //
  // Returns: { totalProducts, checked, eligible, ineligible, errors, durationMs }

  @Post('sync/sara')
  @Roles('admin')
  async syncSaraEligibility(@Param('programId', ParseUUIDPipe) programId: string) {
    return this.saraSyncService.syncAll(programId);
  }
}
