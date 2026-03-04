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
import { ProductListingsService } from '../services';
import { CreateProductListingDto, UpdateProductListingDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';

@Controller('product-listings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductListingsController {
  constructor(private readonly productListingsService: ProductListingsService) {}

  @Post()
  @Roles('admin')
  async create(@Body() dto: CreateProductListingDto) {
    return this.productListingsService.create(dto);
  }

  @Get()
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('productId') productId?: string,
    @Query('supermarketId') supermarketId?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;

    if (productId) {
      return this.productListingsService.findByProductId(productId, pageNum, limitNum);
    }

    if (supermarketId) {
      return this.productListingsService.findBySupermarketId(supermarketId, pageNum, limitNum);
    }

    return this.productListingsService.findAll(pageNum, limitNum);
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productListingsService.findById(id);
  }

  @Patch(':id')
  @Roles('admin')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductListingDto) {
    return this.productListingsService.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.productListingsService.delete(id);
  }
}
