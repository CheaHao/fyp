import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Res,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Response } from 'express';
import { UserRole } from '@valuetrack/shared-types';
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
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { STAFF_AND_ABOVE, MANAGER_AND_ABOVE, hasMinRole } from '@common/constants/permissions';
import { ApprovalsService } from '@modules/approvals/services';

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
@UseInterceptors(AuditInterceptor)
export class AidEligibilityController {
  constructor(
    private readonly eligibilityService: AidEligibilityService,
    private readonly saraSyncService: SaraEligibilitySyncService,
    private readonly saraRecommendationService: SaraRecommendationService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  // ─── Product Eligibility ──────────────────────────────────────────────────

  @Post('products')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({
    action: 'create_product_eligibility',
    entityType: 'aid_product_eligibility',
    entityIdParam: 'programId',
  })
  async createProductEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: CreateAidProductEligibilityDto,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'create_product_eligibility',
        requestedBy: user.userId,
        entityType: 'aid_product_eligibility',
        entityId: programId,
        payload: { ...dto, programId, entityName: `Add Product Eligibility` },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }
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
  @Roles(...STAFF_AND_ABOVE)
  @Audited({
    action: 'update_product_eligibility',
    entityType: 'aid_product_eligibility',
    entityIdParam: 'eligibilityId',
  })
  async updateProductEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
    @Body() dto: UpdateAidProductEligibilityDto,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'update_product_eligibility',
        requestedBy: user.userId,
        entityType: 'aid_product_eligibility',
        entityId: eligibilityId,
        payload: { ...dto, programId, eligibilityId, entityName: `Update Product Eligibility` },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }
    return this.eligibilityService.updateProductEligibility(programId, eligibilityId, dto);
  }

  @Delete('products/:eligibilityId')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({
    action: 'delete_product_eligibility',
    entityType: 'aid_product_eligibility',
    entityIdParam: 'eligibilityId',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProductEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'delete_product_eligibility',
        requestedBy: user.userId,
        entityType: 'aid_product_eligibility',
        entityId: eligibilityId,
        payload: { programId, eligibilityId, entityName: `Delete Product Eligibility` },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }
    await this.eligibilityService.deleteProductEligibility(programId, eligibilityId);
  }

  // ─── Supermarket Eligibility ──────────────────────────────────────────────

  @Post('supermarkets')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({
    action: 'create_supermarket_eligibility',
    entityType: 'aid_supermarket_eligibility',
    entityIdParam: 'programId',
  })
  async createSupermarketEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: CreateAidSupermarketEligibilityDto,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'create_supermarket_eligibility',
        requestedBy: user.userId,
        entityType: 'aid_supermarket_eligibility',
        entityId: programId,
        payload: { ...dto, programId, entityName: `Add Supermarket Eligibility` },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }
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
  @Roles(...STAFF_AND_ABOVE)
  @Audited({
    action: 'update_supermarket_eligibility',
    entityType: 'aid_supermarket_eligibility',
    entityIdParam: 'eligibilityId',
  })
  async updateSupermarketEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
    @Body() dto: UpdateAidSupermarketEligibilityDto,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'update_supermarket_eligibility',
        requestedBy: user.userId,
        entityType: 'aid_supermarket_eligibility',
        entityId: eligibilityId,
        payload: { ...dto, programId, eligibilityId, entityName: `Update Supermarket Eligibility` },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }
    return this.eligibilityService.updateSupermarketEligibility(programId, eligibilityId, dto);
  }

  @Delete('supermarkets/:eligibilityId')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({
    action: 'delete_supermarket_eligibility',
    entityType: 'aid_supermarket_eligibility',
    entityIdParam: 'eligibilityId',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSupermarketEligibility(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Param('eligibilityId', ParseUUIDPipe) eligibilityId: string,
    @CurrentUser() user: { userId: string; role: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!hasMinRole(user.role, UserRole.MANAGER)) {
      const request = await this.approvalsService.createRequest({
        requestType: 'delete_supermarket_eligibility',
        requestedBy: user.userId,
        entityType: 'aid_supermarket_eligibility',
        entityId: eligibilityId,
        payload: { programId, eligibilityId, entityName: `Delete Supermarket Eligibility` },
      });
      res.status(HttpStatus.ACCEPTED);
      return {
        message: 'Approval request created. A manager will review your request.',
        requestId: request.requestId,
      };
    }
    await this.eligibilityService.deleteSupermarketEligibility(programId, eligibilityId);
  }

  // ─── SARA Product Recommendations ──────────────────────────────────────────
  // GET /api/v1/aid/programs/:programId/eligible-categories
  //
  // Returns categories that have at least one SARA-eligible product.

  @Get('eligible-categories')
  async getEligibleCategories(@Param('programId', ParseUUIDPipe) programId: string) {
    return this.saraRecommendationService.getEligibleCategories(programId);
  }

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
  @Roles(...MANAGER_AND_ABOVE)
  @Audited({
    action: 'sync_sara_eligibility',
    entityType: 'aid_program',
    entityIdParam: 'programId',
  })
  async syncSaraEligibility(@Param('programId', ParseUUIDPipe) programId: string) {
    return this.saraSyncService.syncAll(programId);
  }
}
