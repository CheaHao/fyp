import {
  Controller,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { CartItemsService } from '../services';
import { CartsService } from '../services';
import { AddCartItemDto, UpdateCartItemDto } from '../dto';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { CurrentUser } from '@common/decorators/current-user.decorator';

@Controller('carts/:cartId/items')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CartItemsController {
  constructor(
    private readonly cartItemsService: CartItemsService,
    private readonly cartsService: CartsService,
  ) {}

  @Post()
  async addItem(
    @CurrentUser('userId') userId: string,
    @Param('cartId', ParseUUIDPipe) cartId: string,
    @Body() dto: AddCartItemDto,
  ) {
    await this.cartsService.validateOwnership(cartId, userId);
    return this.cartItemsService.addItem(cartId, dto);
  }

  @Patch(':itemId')
  async updateItem(
    @CurrentUser('userId') userId: string,
    @Param('cartId', ParseUUIDPipe) cartId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    await this.cartsService.validateOwnership(cartId, userId);
    return this.cartItemsService.updateItem(itemId, dto);
  }

  @Delete(':itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeItem(
    @CurrentUser('userId') userId: string,
    @Param('cartId', ParseUUIDPipe) cartId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    await this.cartsService.validateOwnership(cartId, userId);
    return this.cartItemsService.removeItem(itemId);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async clearCart(
    @CurrentUser('userId') userId: string,
    @Param('cartId', ParseUUIDPipe) cartId: string,
  ) {
    await this.cartsService.validateOwnership(cartId, userId);
    await this.cartItemsService.clearCart(cartId);
  }
}
