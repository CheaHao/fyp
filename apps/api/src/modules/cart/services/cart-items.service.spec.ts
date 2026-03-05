import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CartItemsService } from '../services/cart-items.service';
import { CartItemsRepository } from '../repositories/cart-items.repository';
import { ProductsService } from '../../products/services/products.service';
import { ProductListingsService } from '../../retailers/services/product-listings.service';
import { SupermarketsService } from '../../retailers/services/supermarkets.service';
import { CurrentPricesService } from '../../pricing/services/current-prices.service';

describe('CartItemsService', () => {
  let service: CartItemsService;
  let cartItemsRepo: jest.Mocked<CartItemsRepository>;
  let productsService: jest.Mocked<ProductsService>;
  let productListingsService: jest.Mocked<ProductListingsService>;
  let supermarketsService: jest.Mocked<SupermarketsService>;
  let currentPricesService: jest.Mocked<CurrentPricesService>;

  const cartId = '550e8400-e29b-41d4-a716-446655440010';
  const productId = '550e8400-e29b-41d4-a716-446655440030';
  const productId2 = '550e8400-e29b-41d4-a716-446655440031';

  const mockCartItem = {
    cartItemId: '550e8400-e29b-41d4-a716-446655440020',
    cartId,
    productId,
    quantity: 2,
    createdAt: new Date('2026-03-01'),
    updatedAt: new Date('2026-03-01'),
  };

  const mockProduct = {
    productId,
    categoryId: null,
    brand: 'Cap Rambutan',
    unitLabel: 'kg',
    unitSize: '1',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  const supermarketA = '550e8400-e29b-41d4-a716-446655440050';
  const supermarketB = '550e8400-e29b-41d4-a716-446655440051';
  const listingA = '550e8400-e29b-41d4-a716-446655440060';
  const listingB = '550e8400-e29b-41d4-a716-446655440061';

  const mockListings = [
    {
      productListingId: listingA,
      productId,
      supermarketId: supermarketA,
      retailerSku: null,
      sourceUrl: null,
      packSize: null,
      packUnit: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      productListingId: listingB,
      productId,
      supermarketId: supermarketB,
      retailerSku: null,
      sourceUrl: null,
      packSize: null,
      packUnit: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartItemsService,
        {
          provide: CartItemsRepository,
          useValue: {
            upsert: jest.fn(),
            findById: jest.fn(),
            findByCartId: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
            deleteByCartId: jest.fn(),
          },
        },
        {
          provide: ProductsService,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: ProductListingsService,
          useValue: {
            findByProductId: jest.fn(),
          },
        },
        {
          provide: SupermarketsService,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: CurrentPricesService,
          useValue: {
            findByListingId: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<CartItemsService>(CartItemsService);
    cartItemsRepo = module.get(CartItemsRepository) as jest.Mocked<CartItemsRepository>;
    productsService = module.get(ProductsService) as jest.Mocked<ProductsService>;
    productListingsService = module.get(
      ProductListingsService,
    ) as jest.Mocked<ProductListingsService>;
    supermarketsService = module.get(SupermarketsService) as jest.Mocked<SupermarketsService>;
    currentPricesService = module.get(CurrentPricesService) as jest.Mocked<CurrentPricesService>;
  });

  describe('addItem', () => {
    it('should validate product and upsert cart item', async () => {
      productsService.findById.mockResolvedValue(mockProduct as any);
      cartItemsRepo.upsert.mockResolvedValue(mockCartItem);

      const result = await service.addItem(cartId, { productId, quantity: 2 });
      expect(result.cartItemId).toBe(mockCartItem.cartItemId);
      expect(result.quantity).toBe(2);
      expect(productsService.findById).toHaveBeenCalledWith(productId);
      expect(cartItemsRepo.upsert).toHaveBeenCalledWith({
        cartId,
        productId,
        quantity: 2,
      });
    });

    it('should default quantity to 1', async () => {
      productsService.findById.mockResolvedValue(mockProduct as any);
      cartItemsRepo.upsert.mockResolvedValue({ ...mockCartItem, quantity: 1 });

      await service.addItem(cartId, { productId });
      expect(cartItemsRepo.upsert).toHaveBeenCalledWith({
        cartId,
        productId,
        quantity: 1,
      });
    });

    it('should throw NotFoundException if product does not exist', async () => {
      productsService.findById.mockRejectedValue(new NotFoundException());

      await expect(service.addItem(cartId, { productId })).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateItem', () => {
    it('should update cart item quantity', async () => {
      cartItemsRepo.findById.mockResolvedValue(mockCartItem);
      cartItemsRepo.update.mockResolvedValue({ ...mockCartItem, quantity: 5 });

      const result = await service.updateItem(mockCartItem.cartItemId, { quantity: 5 });
      expect(result.quantity).toBe(5);
    });

    it('should throw NotFoundException if item not found', async () => {
      cartItemsRepo.findById.mockResolvedValue(undefined);

      await expect(service.updateItem('nonexistent', { quantity: 5 })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('removeItem', () => {
    it('should remove a cart item', async () => {
      cartItemsRepo.findById.mockResolvedValue(mockCartItem);
      cartItemsRepo.delete.mockResolvedValue(true);

      await expect(service.removeItem(mockCartItem.cartItemId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if item not found', async () => {
      cartItemsRepo.findById.mockResolvedValue(undefined);

      await expect(service.removeItem('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('clearCart', () => {
    it('should delete all items in a cart', async () => {
      cartItemsRepo.deleteByCartId.mockResolvedValue(3);

      const result = await service.clearCart(cartId);
      expect(result).toBe(3);
      expect(cartItemsRepo.deleteByCartId).toHaveBeenCalledWith(cartId);
    });
  });

  describe('compare', () => {
    it('should return empty retailers for empty cart', async () => {
      cartItemsRepo.findByCartId.mockResolvedValue([]);

      const result = await service.compare(cartId, 'My Cart');
      expect(result.cartId).toBe(cartId);
      expect(result.cartName).toBe('My Cart');
      expect(result.retailers).toHaveLength(0);
    });

    it('should return retailers sorted by total cost (cheapest first)', async () => {
      cartItemsRepo.findByCartId.mockResolvedValue([mockCartItem]);
      productsService.findById.mockResolvedValue(mockProduct as any);
      productListingsService.findByProductId.mockResolvedValue({
        data: mockListings as any,
        total: 2,
        page: 1,
        limit: 1000,
      });
      supermarketsService.findById.mockImplementation(async (id: string) => {
        if (id === supermarketA)
          return {
            supermarketId: supermarketA,
            name: 'Tesco',
            websiteUrl: null,
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
        return {
          supermarketId: supermarketB,
          name: 'Giant',
          websiteUrl: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      });
      // Tesco: RM 5.00 * 2 = 10.00; Giant: RM 4.50 * 2 = 9.00
      currentPricesService.findByListingId.mockImplementation(async (listingId: string) => {
        if (listingId === listingA)
          return {
            currentPriceId: 'cp1',
            productListingId: listingA,
            price: '5.00',
            unitPrice: null,
            unitPriceUnit: null,
            currency: 'MYR',
            observedAt: new Date(),
            updatedAt: new Date(),
          } as any;
        return {
          currentPriceId: 'cp2',
          productListingId: listingB,
          price: '4.50',
          unitPrice: null,
          unitPriceUnit: null,
          currency: 'MYR',
          observedAt: new Date(),
          updatedAt: new Date(),
        } as any;
      });

      const result = await service.compare(cartId, 'My Cart');
      expect(result.retailers).toHaveLength(2);
      // Giant (9.00) should be first, Tesco (10.00) second
      expect(result.retailers[0].supermarketName).toBe('Giant');
      expect(result.retailers[0].totalCost).toBe(9.0);
      expect(result.retailers[1].supermarketName).toBe('Tesco');
      expect(result.retailers[1].totalCost).toBe(10.0);
    });

    it('should handle listings with no current price (unavailable)', async () => {
      cartItemsRepo.findByCartId.mockResolvedValue([mockCartItem]);
      productsService.findById.mockResolvedValue(mockProduct as any);
      productListingsService.findByProductId.mockResolvedValue({
        data: [mockListings[0]] as any,
        total: 1,
        page: 1,
        limit: 1000,
      });
      supermarketsService.findById.mockResolvedValue({
        supermarketId: supermarketA,
        name: 'Tesco',
        websiteUrl: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);
      currentPricesService.findByListingId.mockRejectedValue(new NotFoundException('Not found'));

      const result = await service.compare(cartId, 'My Cart');
      expect(result.retailers).toHaveLength(1);
      expect(result.retailers[0].items[0].available).toBe(false);
      expect(result.retailers[0].availableCount).toBe(0);
      expect(result.retailers[0].totalCost).toBe(0);
    });

    it('should set correct totalItems for each retailer', async () => {
      const item2 = { ...mockCartItem, cartItemId: 'item2', productId: productId2, quantity: 1 };
      cartItemsRepo.findByCartId.mockResolvedValue([mockCartItem, item2]);
      productsService.findById.mockResolvedValue(mockProduct as any);
      // Both products only available at supermarket A
      productListingsService.findByProductId.mockResolvedValue({
        data: [mockListings[0]] as any,
        total: 1,
        page: 1,
        limit: 1000,
      });
      supermarketsService.findById.mockResolvedValue({
        supermarketId: supermarketA,
        name: 'Tesco',
        websiteUrl: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);
      currentPricesService.findByListingId.mockResolvedValue({
        currentPriceId: 'cp1',
        productListingId: listingA,
        price: '5.00',
        unitPrice: null,
        unitPriceUnit: null,
        currency: 'MYR',
        observedAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const result = await service.compare(cartId, 'My Cart');
      expect(result.retailers[0].totalItems).toBe(2);
    });
  });
});
