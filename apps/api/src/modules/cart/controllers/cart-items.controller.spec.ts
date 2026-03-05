import { Test, TestingModule } from '@nestjs/testing';
import { CartItemsController } from '../controllers/cart-items.controller';
import { CartItemsService } from '../services/cart-items.service';
import { CartsService } from '../services/carts.service';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';

describe('CartItemsController', () => {
  let controller: CartItemsController;
  let cartItemsService: jest.Mocked<CartItemsService>;
  let cartsService: jest.Mocked<CartsService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const cartId = '550e8400-e29b-41d4-a716-446655440010';
  const itemId = '550e8400-e29b-41d4-a716-446655440020';
  const productId = '550e8400-e29b-41d4-a716-446655440030';

  const mockCart = {
    cartId,
    userId,
    name: 'My Cart',
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockCartItemResponse = {
    cartItemId: itemId,
    cartId,
    productId,
    quantity: 2,
    createdAt: new Date('2026-03-01'),
    updatedAt: new Date('2026-03-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartItemsController],
      providers: [
        {
          provide: CartItemsService,
          useValue: {
            addItem: jest.fn(),
            updateItem: jest.fn(),
            removeItem: jest.fn(),
            clearCart: jest.fn(),
          },
        },
        {
          provide: CartsService,
          useValue: {
            validateOwnership: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<CartItemsController>(CartItemsController);
    cartItemsService = module.get(CartItemsService) as jest.Mocked<CartItemsService>;
    cartsService = module.get(CartsService) as jest.Mocked<CartsService>;
  });

  describe('addItem', () => {
    it('should validate ownership and add item to cart', async () => {
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      cartItemsService.addItem.mockResolvedValue(mockCartItemResponse as any);

      const result = await controller.addItem(userId, cartId, { productId, quantity: 2 });
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(cartItemsService.addItem).toHaveBeenCalledWith(cartId, { productId, quantity: 2 });
      expect(result).toEqual(mockCartItemResponse);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      cartsService.validateOwnership.mockRejectedValue(new ForbiddenException());

      await expect(controller.addItem('other-user', cartId, { productId })).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('updateItem', () => {
    it('should validate ownership and update item quantity', async () => {
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      const updatedItem = { ...mockCartItemResponse, quantity: 5 };
      cartItemsService.updateItem.mockResolvedValue(updatedItem as any);

      const result = await controller.updateItem(userId, cartId, itemId, { quantity: 5 });
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(cartItemsService.updateItem).toHaveBeenCalledWith(itemId, { quantity: 5 });
      expect(result.quantity).toBe(5);
    });
  });

  describe('removeItem', () => {
    it('should validate ownership and remove item', async () => {
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      cartItemsService.removeItem.mockResolvedValue(undefined);

      await controller.removeItem(userId, cartId, itemId);
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(cartItemsService.removeItem).toHaveBeenCalledWith(itemId);
    });
  });

  describe('clearCart', () => {
    it('should validate ownership and clear all items', async () => {
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      cartItemsService.clearCart.mockResolvedValue(3);

      await controller.clearCart(userId, cartId);
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(cartItemsService.clearCart).toHaveBeenCalledWith(cartId);
    });
  });
});
