import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AeonAdapter } from './aeon.adapter';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';

describe('AeonAdapter', () => {
  let adapter: AeonAdapter;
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
      if (key === 'AEON_SUPERMARKET_ID') return 'aeon-supermarket-id';
      throw new Error(`Missing ${key}`);
    }),
    get: jest.fn((key: string, defaultValue?: string) => {
      const map: Record<string, string> = {
        AEON_BASE_URL: 'https://www.myaeon2go.com',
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
        AeonAdapter,
        { provide: ScraperPlaywrightService, useValue: mockPlaywrightScraper },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    adapter = module.get<AeonAdapter>(AeonAdapter);
  });

  it('should be defined', () => {
    expect(adapter).toBeDefined();
  });

  it('should have correct name and supermarketId', () => {
    expect(adapter.name).toBe('aeon');
    expect(adapter.supermarketId).toBe('aeon-supermarket-id');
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
              textContent: jest.fn().mockResolvedValue('Gardenia White Bread 400g'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 3.50'),
            });
          }
          if (selector === 'img') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('https://cdn/bread.jpg'),
            });
          }
          if (selector === 'a') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('/product/gardenia-white-bread-67890'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      mockPage.$$.mockResolvedValue([mockCard]);
      // No "Load More" button
      mockPage.$.mockResolvedValue(null);

      const result = await adapter.scrape();

      expect(result.supermarketId).toBe('aeon-supermarket-id');
      expect(result.adapterName).toBe('aeon');
      expect(result.products.length).toBeGreaterThanOrEqual(1);
      expect(result.products[0].name).toBe('Gardenia White Bread 400g');
      expect(result.products[0].price).toBe(3.5);
      expect(result.products[0].currency).toBe('MYR');
      expect(result.errors).toHaveLength(0);
    });

    it('should handle "Load More" button clicks', async () => {
      const mockCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (
            selector.includes('name') ||
            selector.includes('title') ||
            selector === 'h3' ||
            selector === 'h4'
          ) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Test Product'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 2.00'),
            });
          }
          if (selector === 'a') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('/product/test-55555'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      mockPage.$$.mockResolvedValue([mockCard]);

      // "Load More" visible on first call, then gone
      const loadMoreBtn = {
        isVisible: jest.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),
        click: jest.fn().mockResolvedValue(undefined),
      };
      mockPage.$.mockResolvedValueOnce(loadMoreBtn).mockResolvedValue(null);

      const result = await adapter.scrape();

      expect(loadMoreBtn.click).toHaveBeenCalledTimes(1);
      expect(result.products.length).toBeGreaterThan(0);
    });

    it('should handle empty categories gracefully', async () => {
      mockPage.$$.mockResolvedValue([]);

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle scrape errors gracefully', async () => {
      mockPlaywrightScraper.navigatePage.mockRejectedValueOnce(new Error('Connection refused'));

      const result = await adapter.scrape();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(mockContext.close).toHaveBeenCalled();
    });

    it('should generate SKU from product URL', async () => {
      const mockCard = {
        $: jest.fn().mockImplementation((selector: string) => {
          if (
            selector.includes('name') ||
            selector.includes('title') ||
            selector === 'h3' ||
            selector === 'h4'
          ) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('Milo 1.5kg'),
            });
          }
          if (selector.includes('price')) {
            return Promise.resolve({
              textContent: jest.fn().mockResolvedValue('RM 18.90'),
            });
          }
          if (selector === 'a') {
            return Promise.resolve({
              getAttribute: jest.fn().mockResolvedValue('/product/milo-1-5kg-98765'),
            });
          }
          return Promise.resolve(null);
        }),
      };

      mockPage.$$.mockResolvedValue([mockCard]);

      const result = await adapter.scrape();

      expect(result.products.length).toBeGreaterThan(0);
      expect(result.products[0].retailerSku).toContain('aeon-');
    });
  });
});
