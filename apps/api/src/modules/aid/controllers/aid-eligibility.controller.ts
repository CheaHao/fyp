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
import { AidEligibilityService } from '../services';
import {
  CreateAidProductEligibilityDto,
  UpdateAidProductEligibilityDto,
  CreateAidSupermarketEligibilityDto,
  UpdateAidSupermarketEligibilityDto,
  EligibilityQueryDto,
} from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';

@Controller('aid/programs/:programId')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AidEligibilityController {
  constructor(private readonly eligibilityService: AidEligibilityService) {}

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
}
