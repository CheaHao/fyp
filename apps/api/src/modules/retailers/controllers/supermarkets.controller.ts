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
import { SupermarketsService } from '../services';
import { CreateSupermarketDto, UpdateSupermarketDto } from '../dto';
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

@Controller('supermarkets')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(AuditInterceptor)
export class SupermarketsController {
  constructor(
    private readonly supermarketsService: SupermarketsService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  @Post()
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'create_supermarket', entityType: 'supermarket' })
  async create(@Body() dto: CreateSupermarketDto) {
    return this.supermarketsService.create(dto);
  }

  @Get()
  async findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    return this.supermarketsService.findAll(pageNum, limitNum);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.supermarketsService.findById(id);
  }

  @Patch(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'update_supermarket', entityType: 'supermarket', entityIdParam: 'id' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupermarketDto,
    @Req() req: Request,
  ) {
    const entity = await this.supermarketsService.findById(id);
    (req as any).auditOldValue = entity;
    return this.supermarketsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'delete_supermarket', entityType: 'supermarket', entityIdParam: 'id' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { userId: string; role: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const supermarket = await this.supermarketsService.findById(id);
    (req as any).auditOldValue = supermarket;

    if (hasMinRole(user.role, UserRole.MANAGER)) {
      await this.supermarketsService.delete(id);
      res.status(HttpStatus.NO_CONTENT);
      return;
    }
    const request = await this.approvalsService.createRequest({
      requestType: 'delete_supermarket',
      requestedBy: user.userId,
      entityType: 'supermarket',
      entityId: id,
      payload: { entityName: supermarket.name },
    });
    res.status(HttpStatus.ACCEPTED);
    return {
      message: 'Approval request created. A manager will review your request.',
      requestId: request.requestId,
      entityName: supermarket.name,
    };
  }
}
