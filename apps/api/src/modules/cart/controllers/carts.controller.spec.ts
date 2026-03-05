import { Test, TestingModule } from '@nestjs/testing';
import { CartsController } from '../controllers/carts.controller';
import { CartsService } from '../services/carts.service';
import { CartItemsService } from '../services/cart-items.service';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';

describe('CartsController', () => {
  let controller: CartsController;
  let cartsService: jest.Mocked<CartsService>;
  let cartItemsService: jest.Mocked<CartItemsService>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const cartId = '550e8400-e29b-41d4-a716-446655440010';

  const mockCartResponse = {
    cartId,
    userId,
    name: 'Weekly groceries',
    status: 'active',
    createdAt: new Date('2026-03-01'),
    updatedAt: new Date('2026-03-01'),
  };

  const mockCart = {
    ...mockCartResponse,
  };

  const mockCartDetail = {
    ...mockCartResponse,
    items: [
      {
        cartItemId: '550e8400-e29b-41d4-a716-446655440020',
        cartId,
        productId: '550e8400-e29b-41d4-a716-446655440030',
        quantity: 2,
        createdAt: new Date('2026-03-01'),
        updatedAt: new Date('2026-03-01'),
      },
    ],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartsController],
      providers: [
        {
          provide: CartsService,
          useValue: {
            create: jest.fn(),
            findByUserId: jest.fn(),
            findDetail: jest.fn(),
            validateOwnership: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: CartItemsService,
          useValue: {
            compare: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<CartsController>(CartsController);
    cartsService = module.get(CartsService) as jest.Mocked<CartsService>;
    cartItemsService = module.get(CartItemsService) as jest.Mocked<CartItemsService>;
  });

  describe('create', () => {
    it('should create a cart for authenticated user', async () => {
      cartsService.create.mockResolvedValue(mockCartResponse as any);

      const result = await controller.create(userId, { name: 'Weekly groceries' });
      expect(result).toEqual(mockCartResponse);
      expect(cartsService.create).toHaveBeenCalledWith(userId, { name: 'Weekly groceries' });
    });
  });

  describe('findAll', () => {
    it('should return paginated carts for user', async () => {
      const paginated = { data: [mockCartResponse], total: 1, page: 1, limit: 20 };
      cartsService.findByUserId.mockResolvedValue(paginated as any);

      const result = await controller.findAll(userId, '1', '20');
      expect(result).toEqual(paginated);
      expect(cartsService.findByUserId).toHaveBeenCalledWith(userId, 1, 20);
    });

    it('should use default pagination', async () => {
      const paginated = { data: [], total: 0, page: 1, limit: 20 };
      cartsService.findByUserId.mockResolvedValue(paginated as any);

      await controller.findAll(userId);
      expect(cartsService.findByUserId).toHaveBeenCalledWith(userId, 1, 20);
    });
  });

  describe('findOne', () => {
    it('should validate ownership and return cart detail', async () => {
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      cartsService.findDetail.mockResolvedValue(mockCartDetail as any);

      const result = await controller.findOne(userId, cartId);
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(result).toEqual(mockCartDetail);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      cartsService.validateOwnership.mockRejectedValue(new ForbiddenException());

      await expect(controller.findOne('other-user', cartId)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('compare', () => {
    it('should validate ownership and return comparison', async () => {
      const comparisonResult = { cartId, cartName: 'Weekly groceries', retailers: [] };
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      cartItemsService.compare.mockResolvedValue(comparisonResult as any);

      const result = await controller.compare(userId, cartId);
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(cartItemsService.compare).toHaveBeenCalledWith(cartId, mockCart.name);
      expect(result).toEqual(comparisonResult);
    });
  });

  describe('update', () => {
    it('should validate ownership and update cart', async () => {
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      const updated = { ...mockCartResponse, name: 'Updated' };
      cartsService.update.mockResolvedValue(updated as any);

      const result = await controller.update(userId, cartId, { name: 'Updated' });
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(result.name).toBe('Updated');
    });
  });

  describe('remove', () => {
    it('should validate ownership and delete cart', async () => {
      cartsService.validateOwnership.mockResolvedValue(mockCart as any);
      cartsService.delete.mockResolvedValue(undefined);

      await controller.remove(userId, cartId);
      expect(cartsService.validateOwnership).toHaveBeenCalledWith(cartId, userId);
      expect(cartsService.delete).toHaveBeenCalledWith(cartId);
    });
  });
});
