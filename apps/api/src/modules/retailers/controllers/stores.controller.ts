import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Req,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { StoresService } from '../services';
import { CreateStoreDto, UpdateStoreDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { Audited } from '@common/decorators/audited.decorator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { STAFF_AND_ABOVE } from '@common/constants/permissions';
import { ApprovalsService } from '@modules/approvals/services';
import { hasMinRole } from '@common/constants/permissions';
import { UserRole } from '@valuetrack/shared-types';

@Controller('stores')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
export class StoresController {
  constructor(
    private readonly storesService: StoresService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  @Post()
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'create_store', entityType: 'store' })
  async create(@Body() dto: CreateStoreDto) {
    return this.storesService.create(dto);
  }

  @Get()
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('supermarketId') supermarketId?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;

    if (supermarketId) {
      return this.storesService.findBySupermarketId(supermarketId, pageNum, limitNum);
    }

    return this.storesService.findAll(pageNum, limitNum);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.storesService.findById(id);
  }

  @Patch(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'update_store', entityType: 'store', entityIdParam: 'id' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStoreDto,
    @Req() req: Request,
  ) {
    const entity = await this.storesService.findById(id);
    (req as any).auditOldValue = entity;
    return this.storesService.update(id, dto);
  }

  @Delete(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'delete_store', entityType: 'store', entityIdParam: 'id' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { userId: string; role: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const store = await this.storesService.findById(id);
    (req as any).auditOldValue = store;

    if (hasMinRole(user.role, UserRole.MANAGER)) {
      await this.storesService.delete(id);
      res.status(HttpStatus.NO_CONTENT);
      return;
    }
    const request = await this.approvalsService.createRequest({
      requestType: 'delete_store',
      requestedBy: user.userId,
      entityType: 'store',
      entityId: id,
      payload: { entityName: store.name },
    });
    res.status(HttpStatus.ACCEPTED);
    return {
      message: 'Approval request created. A manager will review your request.',
      requestId: request.requestId,
      entityName: store.name,
    };
  }
}
