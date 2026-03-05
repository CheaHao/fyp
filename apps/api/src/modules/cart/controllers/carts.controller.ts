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
import { CartsService } from '../services';
import { CartItemsService } from '../services';
import { CreateCartDto, UpdateCartDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';

@Controller('carts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CartsController {
  constructor(
    private readonly cartsService: CartsService,
    private readonly cartItemsService: CartItemsService,
  ) {}

  @Post()
  async create(@CurrentUser('userId') userId: string, @Body() dto: CreateCartDto) {
    return this.cartsService.create(userId, dto);
  }

  @Get()
  async findAll(
    @CurrentUser('userId') userId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.cartsService.findByUserId(
      userId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get(':id')
  async findOne(@CurrentUser('userId') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.cartsService.validateOwnership(id, userId);
    return this.cartsService.findDetail(id);
  }

  @Get(':id/compare')
  async compare(@CurrentUser('userId') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    const cart = await this.cartsService.validateOwnership(id, userId);
    return this.cartItemsService.compare(id, cart.name);
  }

  @Patch(':id')
  async update(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCartDto,
  ) {
    await this.cartsService.validateOwnership(id, userId);
    return this.cartsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser('userId') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.cartsService.validateOwnership(id, userId);
    return this.cartsService.delete(id);
  }
}
