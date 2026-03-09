import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JayaGrocerAdapter } from './jaya-grocer.adapter';
import { ScraperHttpService } from '../services/scraper-http.service';

describe('JayaGrocerAdapter', () => {
  let adapter: JayaGrocerAdapter;
  let scraperHttp: jest.Mocked<ScraperHttpService>;

  const mockScraperHttp = {
    fetchJson: jest.fn(),
    isDryRun: false,
    maxPagesLimit: 5,
  };

  const mockConfigService = {
    getOrThrow: jest.fn((key: string) => {
      if (key === 'JAYA_GROCER_SUPERMARKET_ID') return 'test-supermarket-id';
      throw new Error(`Missing ${key}`);
    }),
    get: jest.fn((key: string, defaultValue?: string) => {
      if (key === 'JAYA_GROCER_BASE_URL') return 'https://jayagrocer.com';
      return defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JayaGrocerAdapter,
        { provide: ScraperHttpService, useValue: mockScraperHttp },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    adapter = module.get<JayaGrocerAdapter>(JayaGrocerAdapter);
    scraperHttp = module.get(ScraperHttpService);
  });

  it('should be defined', () => {
    expect(adapter).toBeDefined();
  });

  it('should have correct name and supermarketId', () => {
    expect(adapter.name).toBe('jaya-grocer');
    expect(adapter.supermarketId).toBe('test-supermarket-id');
  });

  describe('scrape', () => {
    it('should scrape products from Shopify JSON API', async () => {
      const shopifyResponse = {
        products: [
          {
            id: 1001,
            title: 'Dutch Lady Milk 1L',
            vendor: 'Dutch Lady',
            product_type: 'Dairy',
            handle: 'dutch-lady-milk-1l',
            images: [{ src: 'https://cdn/milk.jpg' }],
            variants: [
              { id: 2001, sku: 'DL-MILK-1L', price: '5.90', title: 'Default' },
            ],
          },
          {
            id: 1002,
            title: 'Maggi Mee Goreng',
            vendor: 'Maggi',
            product_type: 'Instant Noodles',
            handle: 'maggi-mee-goreng',
            images: [],
            variants: [
              { id: 2002, sku: 'MAGGI-5PK', price: '4.50', title: '5 Pack' },
              { id: 2003, sku: 'MAGGI-10PK', price: '8.80', title: '10 Pack' },
            ],
          },
        ],
      };

      // Page 1 returns products, page 2 returns empty
      mockScraperHttp.fetchJson
        .mockResolvedValueOnce(shopifyResponse)
        .mockResolvedValueOnce({ products: [] });

      const result = await adapter.scrape();

      expect(result.supermarketId).toBe('test-supermarket-id');
      expect(result.adapterName).toBe('jaya-grocer');
      expect(result.products).toHaveLength(3); // 1 + 2 variants
      expect(result.pagesScraped).toBe(2);
      expect(result.errors).toHaveLength(0);

      // Verify first product mapping
      expect(result.products[0]).toMatchObject({
        retailerSku: 'DL-MILK-1L',
        name: 'Dutch Lady Milk 1L',
        brand: 'Dutch Lady',
        price: 5.9,
        currency: 'MYR',
        categoryHint: 'Dairy',
        imageUrl: 'https://cdn/milk.jpg',
      });

      // Verify multi-variant product naming
      expect(result.products[1]).toMatchObject({
        retailerSku: 'MAGGI-5PK',
        name: 'Maggi Mee Goreng - 5 Pack',
        price: 4.5,
      });
      expect(result.products[2]).toMatchObject({
        retailerSku: 'MAGGI-10PK',
        name: 'Maggi Mee Goreng - 10 Pack',
        price: 8.8,
      });
    });

    it('should skip variants with invalid prices', async () => {
      const shopifyResponse = {
        products: [
          {
            id: 1003,
            title: 'Out of Stock Item',
            vendor: 'Brand',
            product_type: 'Other',
            handle: 'out-of-stock',
            images: [],
            variants: [
              { id: 3001, sku: 'OOS-1', price: '0.00', title: 'Default' },
              { id: 3002, sku: 'OOS-2', price: 'NaN', title: 'Broken' },
            ],
          },
        ],
      };

      mockScraperHttp.fetchJson
        .mockResolvedValueOnce(shopifyResponse)
        .mockResolvedValueOnce({ products: [] });

      const result = await adapter.scrape();
      expect(result.products).toHaveLength(0); // Both skipped
    });

    it('should generate fallback SKU when variant SKU is empty', async () => {
      const shopifyResponse = {
        products: [
          {
            id: 999,
            title: 'No SKU Product',
            vendor: 'Test',
            product_type: '',
            handle: 'no-sku',
            images: [],
            variants: [
              { id: 888, sku: '', price: '3.50', title: 'Default' },
            ],
          },
        ],
      };

      mockScraperHttp.fetchJson
        .mockResolvedValueOnce(shopifyResponse)
        .mockResolvedValueOnce({ products: [] });

      const result = await adapter.scrape();
      expect(result.products).toHaveLength(1);
      expect(result.products[0].retailerSku).toBe('999-888');
    });

    it('should stop scraping on error', async () => {
      mockScraperHttp.fetchJson.mockRejectedValueOnce(new Error('Network error'));

      const result = await adapter.scrape();
      expect(result.products).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('Network error');
      expect(result.pagesScraped).toBe(0);
    });

    it('should respect maxPages limit', async () => {
      const pageResponse = {
        products: [
          {
            id: 1,
            title: 'Product',
            vendor: 'Brand',
            product_type: 'Type',
            handle: 'product',
            images: [],
            variants: [{ id: 1, sku: 'SKU-1', price: '1.00', title: 'Default' }],
          },
        ],
      };

      // All pages return data (simulating more than maxPages)
      for (let i = 0; i < 6; i++) {
        mockScraperHttp.fetchJson.mockResolvedValueOnce(pageResponse);
      }

      const result = await adapter.scrape();

      // maxPagesLimit is 5, so should fetch 5 pages
      expect(mockScraperHttp.fetchJson).toHaveBeenCalledTimes(5);
      expect(result.pagesScraped).toBe(5);
    });
  });
});
