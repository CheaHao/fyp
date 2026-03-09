import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MydinAdapter } from './mydin.adapter';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';

describe('MydinAdapter', () => {
  let adapter: MydinAdapter;
  let mockPage: any;
  let mockContext: any;

  const mockPlaywrightScraper = {
    maxPagesLimit: 5,
    createContext: jest.fn(),
    navigatePage: jest.fn().mockResolvedValue(undefined),
    autoScroll: jest.fn().mockResolvedValue(undefined),
    delay: jest.fn().mockResolvedValue(undefined),
  };

  const mockConfigService = {
    getOrThrow: jest.fn((key: string) => {
      if (key === 'MYDIN_SUPERMARKET_ID') return 'mydin-supermarket-id';
      throw new Error(`Missing ${key}`);
    }),
    get: jest.fn((key: string, defaultValue?: string) => {
      const map: Record<string, string> = {
        MYDIN_BASE_URL: 'https://www.mydin.com.my',
      };
      return map[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    mockPage = {
      goto: jest.fn().mockResolvedValue(undefined),
      waitForLoadState: jest.fn().mockResolvedValue(undefined),
      evaluate: jest.fn().mockResolvedValue(undefined),
      $: jest.fn().mockResolvedValue(null),
      $$: jest.fn().mockResolvedValue([]),
      close: jest.fn().mockResolvedValue(undefined),
    };

    mockContext = {
      newPage: jest.fn().mockResolvedValue(mockPage),
      addInitScript: jest.fn().mockResolvedValue(undefined),
      close: jest.fn().mockResolvedValue(undefined),
    };

    mockPlaywrightScraper.createContext.mockResolvedValue(mockContext);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MydinAdapter,
        { provide: ScraperPlaywrightService, useValue: mockPlaywrightScraper },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    adapter = module.get<MydinAdapter>(MydinAdapter);
  });

  it('should be defined', () => {
    expect(adapter).toBeDefined();
  });

  it('should have correct name and supermarketId', () => {
    expect(adapter.name).toBe('mydin');
    expect(adapter.supermarketId).toBe('mydin-supermarket-id');
  });

  describe('scrape', () => {
    it('should scrape products from category pages', async () => {
      const mockCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (
            selector.includes('name') ||
            selector.includes('title') ||
            selector === 'h3' ||
            selector === 'h4'
          ) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Beras Jasmine 5kg'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 24.90'),
            });
          }
          if (selector === 'img') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('https://cdn/beras.jpg'),
            });
          }
          if (selector === 'a') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('/grocery/beras-jasmine-5kg'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      mockPage.$$.mockResolvedValue([mockCard]);
      // No pagination button
      mockPage.$.mockResolvedValue(null);

      const result = await adapter.scrape();

      expect(result.supermarketId).toBe('mydin-supermarket-id');
      expect(result.adapterName).toBe('mydin');
      expect(result.products.length).toBeGreaterThanOrEqual(1);
      expect(result.products[0].name).toBe('Beras Jasmine 5kg');
      expect(result.products[0].price).toBe(24.9);
      expect(result.products[0].currency).toBe('MYR');
      expect(result.errors).toHaveLength(0);
    });

    it('should handle pagination via next button', async () => {
      const mockCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (
            selector.includes('name') ||
            selector.includes('title') ||
            selector === 'h3' ||
            selector === 'h4'
          ) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Test Item'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 1.50'),
            });
          }
          if (selector === 'a') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('/grocery/test-item-11111'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      // Page 1: products, Page 2: empty
      mockPage.$$.mockResolvedValueOnce([mockCard]).mockResolvedValue([]);

      const nextBtn = {
        isVisible: jest.fn().mockResolvedValue(true),
        click: jest.fn().mockResolvedValue(undefined),
      };
      mockPage.$.mockResolvedValueOnce(nextBtn).mockResolvedValue(null);

      const result = await adapter.scrape();

      expect(nextBtn.click).toHaveBeenCalledTimes(1);
      expect(result.products.length).toBe(1);
    });

    it('should handle empty categories gracefully', async () => {
      mockPage.$$.mockResolvedValue([]);

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should collect errors and continue', async () => {
      mockPlaywrightScraper.navigatePage.mockRejectedValueOnce(new Error('Timeout'));

      const result = await adapter.scrape();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(mockContext.close).toHaveBeenCalled();
    });

    it('should skip products with missing name', async () => {
      const noNameCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 5.00'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      mockPage.$$.mockResolvedValue([noNameCard]);

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
    });

    it('should generate deterministic SKU from URL path', async () => {
      const mockCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (
            selector.includes('name') ||
            selector.includes('title') ||
            selector === 'h3' ||
            selector === 'h4'
          ) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Cooking Oil 2L'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 12.00'),
            });
          }
          if (selector === 'a') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('/grocery/cooking-oil-2l'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      mockPage.$$.mockResolvedValue([mockCard]);

      const result = await adapter.scrape();

      expect(result.products[0].retailerSku).toBe('mydin-cooking-oil-2l');
    });
  });
});
