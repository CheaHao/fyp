import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { LotusAdapter } from './lotus.adapter';
import { ScraperHttpService } from '../services/scraper-http.service';

describe('LotusAdapter', () => {
  let adapter: LotusAdapter;

  const mockScraperHttp = {
    maxPagesLimit: 50,
    isDryRun: false,
    fetchJson: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: any) => {
      const map: Record<string, string> = {
        LOTUS_SUPERMARKET_ID: 'lotus-supermarket-id',
        LOTUS_API_BASE_URL: 'https://api-o2o.lotuss.com.my',
        LOTUS_WEBSITE_CODE: 'malaysia_hy',
      };
      return map[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LotusAdapter,
        { provide: ScraperHttpService, useValue: mockScraperHttp },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    adapter = module.get<LotusAdapter>(LotusAdapter);
  });

  it('should be defined', () => {
    expect(adapter).toBeDefined();
  });

  it('should have correct name and supermarketId', () => {
    expect(adapter.name).toBe('lotus');
    expect(adapter.supermarketId).toBe('lotus-supermarket-id');
  });

  describe('scrape', () => {
    const makeBffProduct = (id: number, sku: string, name: string, price: number) => ({
      id,
      sku,
      urlKey: sku,
      name,
      stockStatus: 'IN_STOCK',
      priceRange: {
        minimumPrice: {
          regularPrice: { value: price, currency: 'MYR' },
          finalPrice: { value: price, currency: 'MYR' },
          discount: { amountOff: 0, percentOff: 0 },
        },
      },
      breadcrumb: [{ id: 2730, name: 'Grocery', urlKey: 'grocery' }],
      links: { brand: { id: '1', name: 'TEST BRAND', urlKey: 'test-brand' } },
      thumbnailImage: { url: 'https://cdn/product.jpg' },
    });

    it('should scrape products from the BFF API', async () => {
      // First category returns products, then empty (end of category)
      mockScraperHttp.fetchJson
        .mockResolvedValueOnce({
          status: 200,
          meta: { total: 1, offset: 0, limit: 100 },
          data: { products: [makeBffProduct(1, '12345', 'Nasi Lemak Frozen 300g', 8.9)] },
        })
        // All subsequent categories return empty
        .mockResolvedValue({
          status: 200,
          meta: { total: 0, offset: 0, limit: 100 },
          data: { products: [] },
        });

      const result = await adapter.scrape();

      expect(result.supermarketId).toBe('lotus-supermarket-id');
      expect(result.adapterName).toBe('lotus');
      expect(result.products.length).toBe(1);
      expect(result.products[0].retailerSku).toBe('lotus-12345');
      expect(result.products[0].name).toBe('Nasi Lemak Frozen 300g');
      expect(result.products[0].price).toBe(8.9);
      expect(result.products[0].brand).toBe('TEST BRAND');
      expect(result.errors).toHaveLength(0);
    });

    it('should handle empty categories gracefully', async () => {
      mockScraperHttp.fetchJson.mockResolvedValue({
        status: 200,
        meta: { total: 0, offset: 0, limit: 100 },
        data: { products: [] },
      });

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle API errors gracefully and continue', async () => {
      mockScraperHttp.fetchJson
        .mockRejectedValueOnce(new Error('HTTP 500'))
        .mockResolvedValue({
          status: 200,
          meta: { total: 0, offset: 0, limit: 100 },
          data: { products: [] },
        });

      const result = await adapter.scrape();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('HTTP 500');
    });

    it('should skip products with invalid prices', async () => {
      mockScraperHttp.fetchJson
        .mockResolvedValueOnce({
          status: 200,
          meta: { total: 1, offset: 0, limit: 100 },
          data: { products: [makeBffProduct(1, '99999', 'Bad Product', 0)] },
        })
        .mockResolvedValue({
          status: 200,
          meta: { total: 0, offset: 0, limit: 100 },
          data: { products: [] },
        });

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
    });

    it('should paginate through large categories', async () => {
      mockScraperHttp.fetchJson
        // First page of first category
        .mockResolvedValueOnce({
          status: 200,
          meta: { total: 150, offset: 0, limit: 100 },
          data: {
            products: Array.from({ length: 100 }, (_, i) =>
              makeBffProduct(i, `sku-${i}`, `Product ${i}`, 5.0 + i),
            ),
          },
        })
        // Second page of first category
        .mockResolvedValueOnce({
          status: 200,
          meta: { total: 150, offset: 100, limit: 100 },
          data: {
            products: Array.from({ length: 50 }, (_, i) =>
              makeBffProduct(100 + i, `sku-${100 + i}`, `Product ${100 + i}`, 5.0 + i),
            ),
          },
        })
        // Remaining categories: empty
        .mockResolvedValue({
          status: 200,
          meta: { total: 0, offset: 0, limit: 100 },
          data: { products: [] },
        });

      const result = await adapter.scrape();

      expect(result.products.length).toBe(150);
    });
  });
});
