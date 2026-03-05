import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { CartsService } from '../services/carts.service';
import { CartsRepository } from '../repositories/carts.repository';
import { CartItemsRepository } from '../repositories/cart-items.repository';

describe('CartsService', () => {
  let service: CartsService;
  let cartsRepo: jest.Mocked<CartsRepository>;
  let cartItemsRepo: jest.Mocked<CartItemsRepository>;

  const userId = '550e8400-e29b-41d4-a716-446655440001';
  const otherUserId = '550e8400-e29b-41d4-a716-446655440002';

  const mockCart = {
    cartId: '550e8400-e29b-41d4-a716-446655440010',
    userId,
    name: 'Weekly groceries',
    status: 'active',
    createdAt: new Date('2026-03-01'),
    updatedAt: new Date('2026-03-01'),
  };

  const mockCartItem = {
    cartItemId: '550e8400-e29b-41d4-a716-446655440020',
    cartId: mockCart.cartId,
    productId: '550e8400-e29b-41d4-a716-446655440030',
    quantity: 2,
    createdAt: new Date('2026-03-01'),
    updatedAt: new Date('2026-03-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartsService,
        {
          provide: CartsRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByUserId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: CartItemsRepository,
          useValue: {
            findByCartId: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<CartsService>(CartsService);
    cartsRepo = module.get(CartsRepository) as jest.Mocked<CartsRepository>;
    cartItemsRepo = module.get(CartItemsRepository) as jest.Mocked<CartItemsRepository>;
  });

  describe('create', () => {
    it('should create a cart for the user', async () => {
      cartsRepo.create.mockResolvedValue(mockCart);

      const result = await service.create(userId, { name: 'Weekly groceries' });
      expect(result.cartId).toBe(mockCart.cartId);
      expect(result.userId).toBe(userId);
      expect(result.name).toBe('Weekly groceries');
      expect(cartsRepo.create).toHaveBeenCalledWith({
        userId,
        name: 'Weekly groceries',
        status: 'active',
      });
    });

    it('should accept optional status', async () => {
      const archivedCart = { ...mockCart, status: 'archived' };
      cartsRepo.create.mockResolvedValue(archivedCart);

      await service.create(userId, { name: 'Old cart', status: 'archived' as any });
      expect(cartsRepo.create).toHaveBeenCalledWith({
        userId,
        name: 'Old cart',
        status: 'archived',
      });
    });
  });

  describe('findById', () => {
    it('should return a cart by id', async () => {
      cartsRepo.findById.mockResolvedValue(mockCart);

      const result = await service.findById(mockCart.cartId);
      expect(result.cartId).toBe(mockCart.cartId);
    });

    it('should throw NotFoundException if cart not found', async () => {
      cartsRepo.findById.mockResolvedValue(undefined);

      await expect(service.findById('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByUserId', () => {
    it('should return paginated carts for user', async () => {
      cartsRepo.findByUserId.mockResolvedValue({ data: [mockCart], total: 1 });

      const result = await service.findByUserId(userId, 1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
    });
  });

  describe('findDetail', () => {
    it('should return cart with items', async () => {
      cartsRepo.findById.mockResolvedValue(mockCart);
      cartItemsRepo.findByCartId.mockResolvedValue([mockCartItem]);

      const result = await service.findDetail(mockCart.cartId);
      expect(result.cartId).toBe(mockCart.cartId);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].cartItemId).toBe(mockCartItem.cartItemId);
    });

    it('should throw NotFoundException if cart not found', async () => {
      cartsRepo.findById.mockResolvedValue(undefined);

      await expect(service.findDetail('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update cart name', async () => {
      cartsRepo.findById.mockResolvedValue(mockCart);
      const updatedCart = { ...mockCart, name: 'Updated name' };
      cartsRepo.update.mockResolvedValue(updatedCart);

      const result = await service.update(mockCart.cartId, { name: 'Updated name' });
      expect(result.name).toBe('Updated name');
    });

    it('should throw NotFoundException if cart not found', async () => {
      cartsRepo.findById.mockResolvedValue(undefined);

      await expect(service.update('nonexistent', { name: 'test' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('delete', () => {
    it('should delete a cart', async () => {
      cartsRepo.findById.mockResolvedValue(mockCart);
      cartsRepo.delete.mockResolvedValue(true);

      await expect(service.delete(mockCart.cartId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if cart not found', async () => {
      cartsRepo.findById.mockResolvedValue(undefined);

      await expect(service.delete('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('validateOwnership', () => {
    it('should return cart if user owns it', async () => {
      cartsRepo.findById.mockResolvedValue(mockCart);

      const result = await service.validateOwnership(mockCart.cartId, userId);
      expect(result.cartId).toBe(mockCart.cartId);
    });

    it('should throw ForbiddenException if user does not own cart', async () => {
      cartsRepo.findById.mockResolvedValue(mockCart);

      await expect(service.validateOwnership(mockCart.cartId, otherUserId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw NotFoundException if cart not found', async () => {
      cartsRepo.findById.mockResolvedValue(undefined);

      await expect(service.validateOwnership('nonexistent', userId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
