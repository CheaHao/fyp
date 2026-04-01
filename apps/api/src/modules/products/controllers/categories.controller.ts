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
import { CategoriesService } from '../services';
import { CreateCategoryDto, UpdateCategoryDto } from '../dto';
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

@Controller('categories')
@UseInterceptors(AuditInterceptor)
export class CategoriesController {
  constructor(
    private readonly categoriesService: CategoriesService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'create_category', entityType: 'category' })
  async create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Get()
  async findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 50;
    return this.categoriesService.findAll(pageNum, limitNum);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.findById(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'update_category', entityType: 'category', entityIdParam: 'id' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
    @Req() req: Request,
  ) {
    const entity = await this.categoriesService.findById(id);
    (req as any).auditOldValue = entity;
    return this.categoriesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'delete_category', entityType: 'category', entityIdParam: 'id' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { userId: string; role: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const category = await this.categoriesService.findById(id);
    (req as any).auditOldValue = category;

    if (hasMinRole(user.role, UserRole.MANAGER)) {
      await this.categoriesService.delete(id);
      res.status(HttpStatus.NO_CONTENT);
      return;
    }
    const request = await this.approvalsService.createRequest({
      requestType: 'delete_category',
      requestedBy: user.userId,
      entityType: 'category',
      entityId: id,
      payload: { entityName: category.categoryName },
    });
    res.status(HttpStatus.ACCEPTED);
    return {
      message: 'Approval request created. A manager will review your request.',
      requestId: request.requestId,
      entityName: category.categoryName,
    };
  }
}
