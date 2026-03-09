import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { LotusAdapter } from './lotus.adapter';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';

describe('LotusAdapter', () => {
  let adapter: LotusAdapter;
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
      if (key === 'LOTUS_SUPERMARKET_ID') return 'lotus-supermarket-id';
      throw new Error(`Missing ${key}`);
    }),
    get: jest.fn((key: string, defaultValue?: string) => {
      const map: Record<string, string> = {
        LOTUS_BASE_URL: 'https://www.lotuss.com.my',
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
        LotusAdapter,
        { provide: ScraperPlaywrightService, useValue: mockPlaywrightScraper },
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
    it('should scrape products from category pages', async () => {
      const mockCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (selector.includes('name') || selector.includes('title') || selector === 'h3') {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Nasi Lemak Frozen 300g'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 8.90'),
            });
          }
          if (selector === 'img') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('https://cdn/nasi.jpg'),
            });
          }
          if (selector === 'a') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('/p/nasi-lemak-frozen-12345'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      // First call returns products, second returns empty (next category page)
      mockPage.$$.mockResolvedValue([mockCard]);
      // No next button — single page per category
      mockPage.$.mockResolvedValue(null);

      const result = await adapter.scrape();

      expect(result.supermarketId).toBe('lotus-supermarket-id');
      expect(result.adapterName).toBe('lotus');
      expect(result.products.length).toBeGreaterThanOrEqual(1);
      expect(result.errors).toHaveLength(0);
      expect(mockPlaywrightScraper.createContext).toHaveBeenCalled();
      expect(mockContext.close).toHaveBeenCalled();
    });

    it('should handle empty categories gracefully', async () => {
      mockPage.$$.mockResolvedValue([]);

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle scrape errors gracefully', async () => {
      mockPage.$$.mockRejectedValue(new Error('Page crashed'));

      const result = await adapter.scrape();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(mockContext.close).toHaveBeenCalled();
    });

    it('should skip products with invalid prices', async () => {
      const badPriceCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (selector.includes('name') || selector.includes('title') || selector === 'h3') {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Some Product'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Out of stock'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      mockPage.$$.mockResolvedValue([badPriceCard]);

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
    });

    it('should close page and context even on errors', async () => {
      mockPlaywrightScraper.navigatePage.mockRejectedValueOnce(new Error('Navigation timeout'));

      const result = await adapter.scrape();

      expect(mockPage.close).toHaveBeenCalled();
      expect(mockContext.close).toHaveBeenCalled();
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });
});
