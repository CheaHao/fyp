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
import { ProductsService } from '../services';
import { CreateProductDto, UpdateProductDto } from '../dto';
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

@Controller('products')
@UseInterceptors(AuditInterceptor)
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'create_product', entityType: 'product' })
  async create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Get()
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;

    if (categoryId) {
      return this.productsService.findByCategoryId(categoryId, pageNum, limitNum);
    }

    return this.productsService.findAll(pageNum, limitNum);
  }

  @Get('popular')
  async getPopular(@Query('limit') limit?: string) {
    const limitNum = limit ? Math.max(1, Math.min(parseInt(limit, 10), 50)) : 6;
    return this.productsService.getPopular(limitNum);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findById(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'update_product', entityType: 'product', entityIdParam: 'id' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @Req() req: Request,
  ) {
    const entity = await this.productsService.findById(id);
    (req as any).auditOldValue = entity;
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...STAFF_AND_ABOVE)
  @Audited({ action: 'delete_product', entityType: 'product', entityIdParam: 'id' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { userId: string; role: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const product = await this.productsService.findById(id);
    (req as any).auditOldValue = product;

    if (hasMinRole(user.role, UserRole.MANAGER)) {
      await this.productsService.delete(id);
      res.status(HttpStatus.NO_CONTENT);
      return;
    }
    const request = await this.approvalsService.createRequest({
      requestType: 'delete_product',
      requestedBy: user.userId,
      entityType: 'product',
      entityId: id,
      payload: { entityName: product.name },
    });
    res.status(HttpStatus.ACCEPTED);
    return {
      message: 'Approval request created. A manager will review your request.',
      requestId: request.requestId,
      entityName: product.name,
    };
  }
}
