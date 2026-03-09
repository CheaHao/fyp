import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ScraperHttpService } from './scraper-http.service';

// Mock fs module
jest.mock('fs', () => ({
  existsSync: jest.fn().mockReturnValue(false),
  mkdirSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
  statSync: jest.fn(),
}));

describe('ScraperHttpService', () => {
  let service: ScraperHttpService;
  let configService: ConfigService;

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: unknown) => {
      const config: Record<string, unknown> = {
        SCRAPE_DRY_RUN: 'false',
        SCRAPE_MAX_PAGES: 50,
        SCRAPE_CACHE_TTL_MS: 3600000,
        SCRAPE_BASE_DELAY_MS: 10, // fast for tests
      };
      return config[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScraperHttpService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<ScraperHttpService>(ScraperHttpService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should report isDryRun correctly', () => {
    expect(service.isDryRun).toBe(false);
  });

  it('should report maxPagesLimit correctly', () => {
    expect(service.maxPagesLimit).toBe(50);
  });

  describe('dry run mode', () => {
    let dryRunService: ScraperHttpService;

    beforeEach(async () => {
      const dryRunConfig = {
        get: jest.fn((key: string, defaultValue?: unknown) => {
          if (key === 'SCRAPE_DRY_RUN') return 'true';
          if (key === 'SCRAPE_MAX_PAGES') return 5;
          if (key === 'SCRAPE_CACHE_TTL_MS') return 3600000;
          if (key === 'SCRAPE_BASE_DELAY_MS') return 10;
          return defaultValue;
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ScraperHttpService,
          { provide: ConfigService, useValue: dryRunConfig },
        ],
      }).compile();

      dryRunService = module.get<ScraperHttpService>(ScraperHttpService);
    });

    it('should return empty array in dry run mode', async () => {
      const result = await dryRunService.fetchJson('https://example.com/products.json');
      expect(result).toEqual([]);
    });

    it('should report isDryRun as true', () => {
      expect(dryRunService.isDryRun).toBe(true);
    });
  });
});
