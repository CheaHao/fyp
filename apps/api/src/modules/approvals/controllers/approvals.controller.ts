import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApprovalsService } from '../services';
import { ReviewApprovalRequestDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { STAFF_AND_ABOVE, MANAGER_AND_ABOVE } from '@common/constants/permissions';

@Controller('approvals')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get()
  @Roles(...STAFF_AND_ABOVE)
  async findAll(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.approvalsService.findAll({
      status,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get('pending-check')
  @Roles(...STAFF_AND_ABOVE)
  async checkPending(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
  ) {
    const pending = await this.approvalsService.findPendingByEntity(entityType, entityId);
    return { hasPending: !!pending, requestId: pending?.requestId ?? null };
  }

  @Get(':id')
  @Roles(...STAFF_AND_ABOVE)
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.approvalsService.findById(id);
  }

  @Post(':id/review')
  @Roles(...MANAGER_AND_ABOVE)
  @Audited({ action: 'review_approval', entityType: 'approval_request', entityIdParam: 'id' })
  async review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewApprovalRequestDto,
    @CurrentUser() user: { userId: string; role: string },
  ) {
    return this.approvalsService.review(id, user, dto.status, dto.reviewNote);
  }
}
