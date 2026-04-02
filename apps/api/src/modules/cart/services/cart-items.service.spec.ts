import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CartItemsService } from '../services/cart-items.service';
import { CartItemsRepository } from '../repositories/cart-items.repository';
import { ProductsService } from '../../products/services/products.service';
import { ProductListingsRepository } from '../../retailers/repositories/product-listings.repository';
import { SupermarketsService } from '../../retailers/services/supermarkets.service';
import { StoresService } from '../../retailers/services/stores.service';
import { CurrentPricesService } from '../../pricing/services/current-prices.service';
import { PreferencesService } from '../../preferences/services/preferences.service';

describe('CartItemsService', () => {
  let service: CartItemsService;
  let cartItemsRepo: jest.Mocked<CartItemsRepository>;
  let productsService: jest.Mocked<ProductsService>;
  let productListingsRepo: jest.Mocked<ProductListingsRepository>;
  let supermarketsService: jest.Mocked<SupermarketsService>;
  let storesService: jest.Mocked<StoresService>;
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
    name: 'Test Product',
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
          provide: ProductListingsRepository,
          useValue: {
            findByProductAndSupermarket: jest.fn(),
          },
        },
        {
          provide: SupermarketsService,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: StoresService,
          useValue: {
            findNearby: jest.fn(),
          },
        },
        {
          provide: CurrentPricesService,
          useValue: {
            findByListingId: jest.fn(),
          },
        },
        {
          provide: PreferencesService,
          useValue: {
            getOrCreate: jest.fn().mockResolvedValue({ searchRadiusKm: '15' }),
          },
        },
      ],
    }).compile();

    service = module.get<CartItemsService>(CartItemsService);
    cartItemsRepo = module.get(CartItemsRepository) as jest.Mocked<CartItemsRepository>;
    productsService = module.get(ProductsService) as jest.Mocked<ProductsService>;
    productListingsRepo = module.get(
      ProductListingsRepository,
    ) as jest.Mocked<ProductListingsRepository>;
    supermarketsService = module.get(SupermarketsService) as jest.Mocked<SupermarketsService>;
    storesService = module.get(StoresService) as jest.Mocked<StoresService>;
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
    const lat = 3.1569;
    const lon = 101.7124;
    const radiusKm = 15;

    const mockNearbyStores = [
      {
        store: {
          storeId: 'store-a',
          supermarketId: supermarketA,
          name: 'Tesco Sunway',
          lat: '3.1570',
          lon: '101.7125',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        supermarketId: supermarketA,
        distanceKm: 1.0,
      },
      {
        store: {
          storeId: 'store-b',
          supermarketId: supermarketB,
          name: 'Giant Sunway',
          lat: '3.1560',
          lon: '101.7120',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        supermarketId: supermarketB,
        distanceKm: 5.0,
      },
    ];

    it('should return null cheapest/nearest for empty cart', async () => {
      cartItemsRepo.findByCartId.mockResolvedValue([]);
      storesService.findNearby.mockResolvedValue(mockNearbyStores as any);

      const result = await service.compare(cartId, 'My Cart', lat, lon, radiusKm);
      expect(result.cartId).toBe(cartId);
      expect(result.cartName).toBe('My Cart');
      expect(result.cheapest).toBeNull();
      expect(result.nearest).toBeNull();
    });

    it('should tag cheapest with all criteria when only one supermarket covers all items', async () => {
      cartItemsRepo.findByCartId.mockResolvedValue([mockCartItem]);
      productsService.findById.mockResolvedValue(mockProduct as any);
      supermarketsService.findById.mockResolvedValue({
        supermarketId: supermarketA,
        name: 'Tesco',
      } as any);
      // Only supermarketA has nearby stores
      storesService.findNearby.mockResolvedValue([mockNearbyStores[0]] as any);
      productListingsRepo.findByProductAndSupermarket.mockImplementation(
        async (pid: string, sid: string) => {
          if (sid === supermarketA) return mockListings[0] as any;
          return undefined;
        },
      );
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

      const result = await service.compare(cartId, 'My Cart', lat, lon, radiusKm);
      expect(result.cheapest).not.toBeNull();
      expect(result.cheapest!.label).toBe('cheapest');
      expect(result.cheapest!.tags).toEqual(
        expect.arrayContaining(['cheapest', 'nearest', 'fewest_stops']),
      );
      expect(result.nearest).toBeNull();
      expect(result.fewestStops).toBeNull();
    });

    it('should return cheapest with lower totalCost and nearest with lower totalDistanceKm', async () => {
      cartItemsRepo.findByCartId.mockResolvedValue([mockCartItem]);
      productsService.findById.mockResolvedValue(mockProduct as any);
      supermarketsService.findById.mockImplementation(async (sid: string) => {
        if (sid === supermarketA) return { supermarketId: supermarketA, name: 'Tesco' } as any;
        return { supermarketId: supermarketB, name: 'Giant' } as any;
      });
      storesService.findNearby.mockResolvedValue(mockNearbyStores as any);
      // Both supermarkets have the product
      productListingsRepo.findByProductAndSupermarket.mockImplementation(
        async (_pid: string, sid: string) => {
          if (sid === supermarketA) return mockListings[0] as any;
          if (sid === supermarketB) return mockListings[1] as any;
          return undefined;
        },
      );
      // Tesco (A, nearby dist 1.0): RM 5.00; Giant (B, dist 5.0): RM 4.50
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

      const result = await service.compare(cartId, 'My Cart', lat, lon, radiusKm);
      // Giant is cheapest (RM 4.50 * 2 = 9.00), Tesco is nearest (dist 1.0)
      expect(result.cheapest).not.toBeNull();
      expect(result.nearest).not.toBeNull();
      expect(result.cheapest!.label).toBe('cheapest');
      expect(result.cheapest!.totalCost).toBeLessThan(result.nearest!.totalCost);
      expect(result.nearest!.label).toBe('nearest');
      expect(result.nearest!.totalDistanceKm).toBeLessThan(result.cheapest!.totalDistanceKm);
    });

    it('should return null cheapest/nearest when no supermarket covers all items', async () => {
      cartItemsRepo.findByCartId.mockResolvedValue([mockCartItem]);
      productsService.findById.mockResolvedValue(mockProduct as any);
      supermarketsService.findById.mockResolvedValue({
        supermarketId: supermarketA,
        name: 'Tesco',
      } as any);
      storesService.findNearby.mockResolvedValue(mockNearbyStores as any);
      // No listings found
      productListingsRepo.findByProductAndSupermarket.mockResolvedValue(undefined);

      const result = await service.compare(cartId, 'My Cart', lat, lon, radiusKm);
      expect(result.cheapest).toBeNull();
      expect(result.nearest).toBeNull();
    });
  });
});
