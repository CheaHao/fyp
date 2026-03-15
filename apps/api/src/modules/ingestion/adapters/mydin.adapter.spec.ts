import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MydinAdapter } from './mydin.adapter';
import { ScraperHttpService } from '../services/scraper-http.service';

describe('MydinAdapter', () => {
  let adapter: MydinAdapter;

  const mockScraperHttp = {
    maxPagesLimit: 50,
    isDryRun: false,
    fetchJson: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: any) => {
      const map: Record<string, string> = {
        MYDIN_SUPERMARKET_ID: 'mydin-supermarket-id',
        MYDIN_GRAPHQL_URL: 'https://mymgtbe.mydin.my/graphql',
        MYDIN_BASE_URL: 'https://www.mydin.my',
        MYDIN_CATEGORY_UID: 'NTQ=',
      };
      return map[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MydinAdapter,
        { provide: ScraperHttpService, useValue: mockScraperHttp },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    adapter = module.get<MydinAdapter>(MydinAdapter);
  });

  /** Helper to build a mock Magento GraphQL product */
  const makeMagentoProduct = (sku: string, name: string, price: number) => ({
    uid: Buffer.from(sku).toString('base64'),
    sku,
    name,
    url_key: `${name.toLowerCase().replace(/\s+/g, '-')}-${sku}`,
    stock_status: 'IN_STOCK',
    price_range: {
      minimum_price: {
        regular_price: { value: price, currency: 'MYR' },
        final_price: { value: price, currency: 'MYR' },
        discount: { amount_off: 0, percent_off: 0 },
      },
    },
    categories: [
      { uid: 'NTQ=', name: 'All Products', url_path: 'menu/all-products' },
      { uid: 'MTIyMg==', name: 'Food & Beverage', url_path: 'menu/all-products/food-beverage' },
      { uid: 'MTIzNg==', name: 'Beverages', url_path: 'menu/all-products/food-beverage/beverages' },
    ],
    thumbnail: { url: 'https://mymgtbe.mydin.my/media/catalog/product/test.jpg', label: name },
  });

  /** Helper to build a mock GraphQL response */
  const makeResponse = (
    items: any[],
    totalCount: number,
    currentPage: number,
    totalPages: number,
  ) => ({
    data: {
      products: {
        total_count: totalCount,
        items,
        page_info: { current_page: currentPage, page_size: 50, total_pages: totalPages },
      },
    },
  });

  it('should be defined', () => {
    expect(adapter).toBeDefined();
  });

  it('should have correct name and supermarketId', () => {
    expect(adapter.name).toBe('mydin');
    expect(adapter.supermarketId).toBe('mydin-supermarket-id');
  });

  describe('scrape', () => {
    it('should scrape products from the Magento GraphQL API', async () => {
      mockScraperHttp.fetchJson.mockResolvedValueOnce(
        makeResponse(
          [makeMagentoProduct('15159114', 'KOPIKO CREAMY LATTE 20SX24G', 14.3)],
          1,
          1,
          1,
        ),
      );

      const result = await adapter.scrape();

      expect(result.supermarketId).toBe('mydin-supermarket-id');
      expect(result.adapterName).toBe('mydin');
      expect(result.products.length).toBe(1);
      expect(result.products[0].retailerSku).toBe('mydin-15159114');
      expect(result.products[0].name).toBe('KOPIKO CREAMY LATTE 20SX24G');
      expect(result.products[0].price).toBe(14.3);
      expect(result.products[0].categoryHint).toBe('Food & Beverage > Beverages');
      expect(result.errors).toHaveLength(0);
    });

    it('should handle empty results gracefully', async () => {
      mockScraperHttp.fetchJson.mockResolvedValueOnce(makeResponse([], 0, 1, 0));

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle API errors gracefully', async () => {
      mockScraperHttp.fetchJson.mockRejectedValueOnce(new Error('HTTP 500'));

      const result = await adapter.scrape();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('HTTP 500');
    });

    it('should handle GraphQL-level errors', async () => {
      mockScraperHttp.fetchJson.mockResolvedValueOnce({
        data: null,
        errors: [{ message: 'Internal server error' }],
      });

      const result = await adapter.scrape();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Internal server error');
    });

    it('should skip products with invalid prices', async () => {
      mockScraperHttp.fetchJson.mockResolvedValueOnce(
        makeResponse([makeMagentoProduct('99999', 'Bad Product', 0)], 1, 1, 1),
      );

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
    });

    it('should paginate through multiple pages', async () => {
      // Page 1: 50 products
      mockScraperHttp.fetchJson.mockResolvedValueOnce(
        makeResponse(
          Array.from({ length: 50 }, (_, i) =>
            makeMagentoProduct(`sku-${i}`, `Product ${i}`, 5.0 + i),
          ),
          75,
          1,
          2,
        ),
      );
      // Page 2: 25 products
      mockScraperHttp.fetchJson.mockResolvedValueOnce(
        makeResponse(
          Array.from({ length: 25 }, (_, i) =>
            makeMagentoProduct(`sku-${50 + i}`, `Product ${50 + i}`, 5.0 + i),
          ),
          75,
          2,
          2,
        ),
      );

      const result = await adapter.scrape();

      expect(result.products.length).toBe(75);
      expect(result.pagesScraped).toBe(2);
    });

    it('should generate correct product URL', async () => {
      mockScraperHttp.fetchJson.mockResolvedValueOnce(
        makeResponse([makeMagentoProduct('12345', 'Cooking Oil 2L', 12.0)], 1, 1, 1),
      );

      const result = await adapter.scrape();

      expect(result.products[0].sourceUrl).toBe('https://www.mydin.my/cooking-oil-2l-12345');
    });

    it('should send POST request to GraphQL endpoint', async () => {
      mockScraperHttp.fetchJson.mockResolvedValueOnce(makeResponse([], 0, 1, 0));

      await adapter.scrape();

      expect(mockScraperHttp.fetchJson).toHaveBeenCalledWith(
        'https://mymgtbe.mydin.my/graphql',
        expect.objectContaining({
          headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
        }),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('GetProducts'),
        }),
      );
    });
  });
});
