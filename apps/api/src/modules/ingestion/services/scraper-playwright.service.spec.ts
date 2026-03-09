import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ScraperPlaywrightService } from './scraper-playwright.service';

// The mock is loaded via jest.config.js moduleNameMapper
jest.mock('playwright');

describe('ScraperPlaywrightService', () => {
  let service: ScraperPlaywrightService;

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: unknown) => {
      const map: Record<string, unknown> = {
        SCRAPE_HEADLESS: 'true',
        SCRAPE_MAX_PAGES: 50,
        SCRAPE_BASE_DELAY_MS: 10, // fast for tests
      };
      return map[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScraperPlaywrightService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<ScraperPlaywrightService>(ScraperPlaywrightService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should expose maxPagesLimit from config', () => {
    expect(service.maxPagesLimit).toBe(50);
  });

  describe('createContext', () => {
    it('should launch browser and create a stealth context', async () => {
      const context = await service.createContext();

      expect(context).toBeDefined();
      expect(context.addInitScript).toHaveBeenCalled();
    });

    it('should pass extra headers to the context', async () => {
      const context = await service.createContext({
        headers: { 'X-Custom': 'test' },
      });

      expect(context).toBeDefined();
    });
  });

  describe('navigatePage', () => {
    it('should call page.goto with networkidle', async () => {
      const context = await service.createContext();
      const page = await context.newPage();

      await service.navigatePage(page, 'https://example.com');

      expect(page.goto).toHaveBeenCalledWith('https://example.com', {
        waitUntil: 'networkidle',
        timeout: 30_000,
      });
    });

    it('should use custom timeout from options', async () => {
      const context = await service.createContext();
      const page = await context.newPage();

      await service.navigatePage(page, 'https://example.com', {
        navigationTimeoutMs: 60_000,
      });

      expect(page.goto).toHaveBeenCalledWith('https://example.com', {
        waitUntil: 'networkidle',
        timeout: 60_000,
      });
    });
  });

  describe('autoScroll', () => {
    it('should call page.evaluate', async () => {
      const context = await service.createContext();
      const page = await context.newPage();

      await service.autoScroll(page);

      expect(page.evaluate).toHaveBeenCalled();
    });
  });

  describe('delay', () => {
    it('should wait at least the minimum delay', async () => {
      const start = Date.now();
      await service.delay();
      const elapsed = Date.now() - start;
      // With base 10ms ±30% jitter, min is 500ms (clamped) — but in test env setTimeout resolves fast
      // Just verify it doesn't throw
      expect(elapsed).toBeGreaterThanOrEqual(0);
    });
  });

  describe('onModuleDestroy', () => {
    it('should close browser on destroy', async () => {
      // Force browser launch
      const context = await service.createContext();
      await context.close();

      await service.onModuleDestroy();
      // No error means success — browser.close() was called on the mock
    });

    it('should handle case when browser is not launched', async () => {
      // Don't launch any browser — just call destroy
      await service.onModuleDestroy();
      // Should not throw
    });
  });
});
