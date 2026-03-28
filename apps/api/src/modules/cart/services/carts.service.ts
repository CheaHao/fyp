import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { CartsRepository } from '../repositories';
import { CartItemsRepository } from '../repositories';
import {
  CreateCartDto,
  UpdateCartDto,
  CartResponseDto,
  CartDetailResponseDto,
  CartItemResponseDto,
} from '../dto';
import { Cart, CartItem } from '../interfaces';

@Injectable()
export class CartsService {
  private readonly logger = new Logger(CartsService.name);

  constructor(
    private readonly cartsRepository: CartsRepository,
    private readonly cartItemsRepository: CartItemsRepository,
  ) {}

  async create(userId: string, dto: CreateCartDto): Promise<CartResponseDto> {
    const cart = await this.cartsRepository.create({
      userId,
      name: dto.name,
      status: dto.status ?? 'active',
    });
    return this.toResponseDto(cart);
  }

  /**
   * Returns the user's existing cart, or creates one with defaults if none exists.
   * This enforces the one-cart-per-user rule.
   */
  async getOrCreate(userId: string): Promise<CartResponseDto> {
    const existing = await this.cartsRepository.findByUserIdSingle(userId);
    if (existing) return this.toResponseDto(existing);

    const cart = await this.cartsRepository.create({
      userId,
      name: 'My Cart',
      status: 'active',
    });
    return this.toResponseDto(cart);
  }

  async getMyCart(userId: string): Promise<CartResponseDto> {
    return this.getOrCreate(userId);
  }

  async findById(cartId: string): Promise<CartResponseDto> {
    const cart = await this.cartsRepository.findById(cartId);
    if (!cart) {
      throw new NotFoundException(`Cart ${cartId} not found`);
    }
    return this.toResponseDto(cart);
  }

  async findByUserId(userId: string, page: number = 1, limit: number = 20) {
    const { data, total } = await this.cartsRepository.findByUserId(userId, page, limit);
    return {
      data: data.map((c) => this.toResponseDto(c)),
      total,
      page,
      limit,
    };
  }

  async findDetail(cartId: string): Promise<CartDetailResponseDto> {
    const cart = await this.cartsRepository.findById(cartId);
    if (!cart) {
      throw new NotFoundException(`Cart ${cartId} not found`);
    }

    const items = await this.cartItemsRepository.findByCartId(cartId);

    return {
      cartId: cart.cartId,
      userId: cart.userId,
      name: cart.name,
      status: cart.status,
      items: items.map((item) => this.toItemResponseDto(item)),
      createdAt: cart.createdAt,
      updatedAt: cart.updatedAt,
    };
  }

  async update(cartId: string, dto: UpdateCartDto): Promise<CartResponseDto> {
    const existing = await this.cartsRepository.findById(cartId);
    if (!existing) {
      throw new NotFoundException(`Cart ${cartId} not found`);
    }

    const updated = await this.cartsRepository.update(cartId, {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.status !== undefined && { status: dto.status }),
    });

    return this.toResponseDto(updated!);
  }

  async delete(cartId: string): Promise<void> {
    const existing = await this.cartsRepository.findById(cartId);
    if (!existing) {
      throw new NotFoundException(`Cart ${cartId} not found`);
    }

    const deleted = await this.cartsRepository.delete(cartId);
    if (!deleted) {
      throw new NotFoundException(`Cart ${cartId} not found`);
    }
  }

  /**
   * Validates that the cart belongs to the given user.
   * Returns the cart if valid, throws ForbiddenException otherwise.
   */
  async validateOwnership(cartId: string, userId: string): Promise<Cart> {
    const cart = await this.cartsRepository.findById(cartId);
    if (!cart) {
      throw new NotFoundException(`Cart ${cartId} not found`);
    }
    if (cart.userId !== userId) {
      throw new ForbiddenException('You do not have access to this cart');
    }
    return cart;
  }

  private toResponseDto(cart: Cart): CartResponseDto {
    return {
      cartId: cart.cartId,
      userId: cart.userId,
      name: cart.name,
      status: cart.status,
      createdAt: cart.createdAt,
      updatedAt: cart.updatedAt,
    };
  }

  private toItemResponseDto(item: CartItem): CartItemResponseDto {
    return {
      cartItemId: item.cartItemId,
      cartId: item.cartId,
      productId: item.productId,
      quantity: item.quantity,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
