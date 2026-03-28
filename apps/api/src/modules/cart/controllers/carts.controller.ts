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
  ParseFloatPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { CartsService } from '../services';
import { CartItemsService } from '../services';
import { CreateCartDto, UpdateCartDto, CheckAvailabilityRequestDto } from '../dto';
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
  async create(@CurrentUser('userId') userId: string, @Body() _dto: CreateCartDto) {
    return this.cartsService.getOrCreate(userId);
  }

  @Get()
  async findAll(@CurrentUser('userId') userId: string) {
    return this.cartsService.getMyCart(userId);
  }

  @Get(':id')
  async findOne(@CurrentUser('userId') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.cartsService.validateOwnership(id, userId);
    return this.cartsService.findDetail(id);
  }

  @Get(':id/compare')
  async compare(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lon', ParseFloatPipe) lon: number,
    @Query('radiusKm') radiusKm?: string,
  ) {
    const cart = await this.cartsService.validateOwnership(id, userId);
    return this.cartItemsService.compare(
      id,
      cart.name,
      lat,
      lon,
      radiusKm ? parseFloat(radiusKm) : undefined,
      userId,
    );
  }

  @Post(':id/check-availability')
  async checkAvailability(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CheckAvailabilityRequestDto,
  ) {
    await this.cartsService.validateOwnership(id, userId);
    return this.cartItemsService.checkAvailability(id, dto, userId);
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
