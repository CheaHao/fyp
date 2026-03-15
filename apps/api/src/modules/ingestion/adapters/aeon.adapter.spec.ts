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
    get: jest.fn((key: string, defaultValue?: any) => {
      const map: Record<string, string> = {
        AEON_SUPERMARKET_ID: 'aeon-supermarket-id',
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
      evaluate: jest.fn().mockResolvedValue([]),
      getByRole: jest.fn().mockReturnValue({
        isVisible: jest.fn().mockResolvedValue(false),
        click: jest.fn().mockResolvedValue(undefined),
      }),
      waitForTimeout: jest.fn().mockResolvedValue(undefined),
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
      // page.evaluate returns DOM-extracted product data
      mockPage.evaluate.mockResolvedValue([
        {
          gid: '22738',
          name: 'Hokto Mushroom Shabu Shabu',
          brand: 'Hokto',
          size: '1 pack',
          price: 10.2,
          originalPrice: 11.2,
          imageUrl: 'https://thumbor.asia-southeast1.aeon-my-prod.e.spresso.com/mushroom.jpg',
          href: '/product/22738/mushroom-shabu-shabu',
        },
        {
          gid: '1834',
          name: 'Hokto Bunapi Mushroom',
          brand: 'Hokto',
          size: '125 g',
          price: 3.9,
          originalPrice: 4.4,
          imageUrl: 'https://thumbor.asia-southeast1.aeon-my-prod.e.spresso.com/bunapi.jpg',
          href: '/product/1834/bunapi-mushroom',
        },
      ]);

      const result = await adapter.scrape();

      expect(result.supermarketId).toBe('aeon-supermarket-id');
      expect(result.adapterName).toBe('aeon');
      expect(result.products.length).toBeGreaterThanOrEqual(2);

      const first = result.products[0];
      expect(first.retailerSku).toBe('aeon-22738');
      expect(first.name).toBe('Hokto Mushroom Shabu Shabu 1 pack');
      expect(first.brand).toBe('Hokto');
      expect(first.price).toBe(10.2);
      expect(first.currency).toBe('MYR');
      expect(first.sourceUrl).toBe('https://www.myaeon2go.com/product/22738/mushroom-shabu-shabu');
      expect(first.rawData).toEqual(
        expect.objectContaining({ aeonGid: 22738, originalPrice: 11.2 }),
      );
      expect(result.errors).toHaveLength(0);
    });

    it('should click "Load More" button when visible', async () => {
      mockPage.evaluate.mockResolvedValue([
        {
          gid: '100',
          name: 'Test Product',
          brand: null,
          size: null,
          price: 5.0,
          originalPrice: null,
          imageUrl: 'https://example.com/img.jpg',
          href: '/product/100/test-product',
        },
      ]);

      // "Load More" visible on first call, then gone
      const mockBtn = {
        isVisible: jest.fn().mockResolvedValueOnce(true).mockResolvedValue(false),
        click: jest.fn().mockResolvedValue(undefined),
      };
      mockPage.getByRole.mockReturnValue(mockBtn);

      const result = await adapter.scrape();

      expect(mockBtn.click).toHaveBeenCalledTimes(1);
      expect(result.products.length).toBeGreaterThan(0);
    });

    it('should deduplicate products across categories', async () => {
      // Same product appears in multiple categories
      mockPage.evaluate.mockResolvedValue([
        {
          gid: '500',
          name: 'Shared Product',
          brand: null,
          size: null,
          price: 2.0,
          originalPrice: null,
          imageUrl: '',
          href: '/product/500/shared-product',
        },
      ]);

      const result = await adapter.scrape();

      // Product should only appear once despite being in every category
      const gid500 = result.products.filter((p) => p.retailerSku === 'aeon-500');
      expect(gid500).toHaveLength(1);
    });

    it('should handle empty categories gracefully', async () => {
      mockPage.evaluate.mockResolvedValue([]);

      const result = await adapter.scrape();

      expect(result.products).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle navigation errors gracefully', async () => {
      mockPlaywrightScraper.navigatePage.mockRejectedValueOnce(
        new Error('DataDome CAPTCHA detected'),
      );

      const result = await adapter.scrape();

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('DataDome CAPTCHA');
      expect(mockContext.close).toHaveBeenCalled();
    });

    it('should generate SKU from product GID', async () => {
      mockPage.evaluate.mockResolvedValue([
        {
          gid: '98765',
          name: 'Milo 1.5kg',
          brand: null,
          size: null,
          price: 18.9,
          originalPrice: null,
          imageUrl: '',
          href: '/product/98765/milo-1-5kg',
        },
      ]);

      const result = await adapter.scrape();

      expect(result.products.length).toBeGreaterThan(0);
      expect(result.products[0].retailerSku).toBe('aeon-98765');
    });

    it('should fallback SKU to URL slug when GID is null', async () => {
      mockPage.evaluate.mockResolvedValue([
        {
          gid: null,
          name: 'Mystery Item',
          brand: null,
          size: null,
          price: 1.0,
          originalPrice: null,
          imageUrl: '',
          href: '/product/mystery-item',
        },
      ]);

      const result = await adapter.scrape();

      expect(result.products[0].retailerSku).toBe('aeon-mystery-item');
    });

    it('should include size in product name when available', async () => {
      mockPage.evaluate.mockResolvedValue([
        {
          gid: '300',
          name: 'Dutch Lady Milk',
          brand: 'Dutch Lady',
          size: '1 L',
          price: 6.5,
          originalPrice: null,
          imageUrl: '',
          href: '/product/300/dutch-lady-milk',
        },
      ]);

      const result = await adapter.scrape();

      expect(result.products[0].name).toBe('Dutch Lady Milk 1 L');
    });
  });
});
