import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Browser, BrowserContext, Page } from 'playwright';

export interface PlaywrightScrapeOptions {
  /** Extra HTTP headers to send with every request */
  headers?: Record<string, string>;
  /** Override the default timeout per navigation (ms) */
  navigationTimeoutMs?: number;
  /** Playwright storageState to restore cookies/localStorage from a previous session */
  storageState?: string | { cookies: any[]; origins: any[] };
}

export interface PlaywrightDelayOptions {
  /** Override the default base delay (ms) for this call. */
  baseDelayMs?: number;
}

/**
 * Manages a shared Chromium browser instance for Playwright-based scrapers.
 *
 * Features:
 * - Lazy browser launch (first request)
 * - Isolated BrowserContext per run (cookies/storage don't leak)
 * - Anti-bot stealth: webdriver flag removal, UA spoofing, viewport randomisation
 * - Configurable headless mode, max pages, base delay w/ jitter
 * - Graceful shutdown via OnModuleDestroy
 */
@Injectable()
export class ScraperPlaywrightService implements OnModuleDestroy {
  private readonly logger = new Logger(ScraperPlaywrightService.name);
  private browser: Browser | null = null;

  private readonly headless: boolean;
  private readonly maxPages: number;
  private readonly baseDelayMs: number;

  constructor(private readonly configService: ConfigService) {
    this.headless = this.configService.get<string>('SCRAPE_HEADLESS', 'true') === 'true';
    this.maxPages = Number(this.configService.get('SCRAPE_MAX_PAGES', 50));
    this.baseDelayMs = Number(this.configService.get('SCRAPE_BASE_DELAY_MS', 2000));
  }

  get maxPagesLimit(): number {
    return this.maxPages;
  }

  // ─── Browser Lifecycle ──────────────────────────────────────────────────

  /**
   * Lazily launch Chromium (only once per process lifetime).
   */
  private async getBrowser(): Promise<Browser> {
    if (!this.browser || !this.browser.isConnected()) {
      const { chromium } = await import('playwright');
      this.browser = await chromium.launch({
        headless: this.headless,
        args: [
          '--disable-blink-features=AutomationControlled',
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',  // /dev/shm is too small in Docker containers — use /tmp instead
          '--disable-gpu',            // no GPU in container, prevents GPU process crashes
        ],
      });
      this.logger.log('Chromium browser launched');
    }
    return this.browser;
  }

  /**
   * Create an isolated BrowserContext with stealth settings.
   */
  async createContext(options?: PlaywrightScrapeOptions): Promise<BrowserContext> {
    const browser = await this.getBrowser();

    // Randomise viewport slightly to reduce fingerprinting
    const width = 1280 + Math.floor(Math.random() * 200);
    const height = 800 + Math.floor(Math.random() * 200);

    const context = await browser.newContext({
      viewport: { width, height },
      userAgent: this.randomDesktopUA(),
      locale: 'en-MY',
      timezoneId: 'Asia/Kuala_Lumpur',
      storageState: options?.storageState,
      extraHTTPHeaders: {
        'Accept-Language': 'en-MY,en;q=0.9',
        ...options?.headers,
      },
    });

    // Remove navigator.webdriver flag
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });
    });

    return context;
  }

  /**
   * Navigate a page to `url`, waiting for network idle.
   */
  async navigatePage(page: Page, url: string, options?: PlaywrightScrapeOptions): Promise<void> {
    const timeout = options?.navigationTimeoutMs ?? 30_000;
    await page.goto(url, { waitUntil: 'networkidle', timeout });
  }

  /**
   * Auto-scroll the page to trigger lazy-loaded content.
   * Scrolls in increments until no new content loads or maxScrolls reached.
   */
  async autoScroll(page: Page, maxScrolls = 20): Promise<void> {
    await page.evaluate(`
      (async () => {
        await new Promise((resolve) => {
          let totalHeight = 0;
          let scrolls = 0;
          const distance = 400;
          const max = ${maxScrolls};
          const timer = setInterval(() => {
            window.scrollBy(0, distance);
            totalHeight += distance;
            scrolls++;
            if (totalHeight >= document.body.scrollHeight || scrolls >= max) {
              clearInterval(timer);
              resolve();
            }
          }, 200);
        });
      })()
    `);
  }

  /**
   * Add a randomised delay (base ±30%) between actions to look human.
   * Accepts an optional override for per-adapter delay tuning.
   */
  async delay(options?: PlaywrightDelayOptions): Promise<void> {
    const base = options?.baseDelayMs ?? this.baseDelayMs;
    const jitter = base * 0.3 * (Math.random() * 2 - 1);
    const ms = Math.max(500, base + jitter);
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ─── Cleanup ─────────────────────────────────────────────────────────────

  async onModuleDestroy(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.logger.log('Chromium browser closed');
    }
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  /**
   * Simple desktop-class UA rotation.
   */
  private randomDesktopUA(): string {
    const userAgents = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:137.0) Gecko/20100101 Firefox/137.0',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
    ];
    return userAgents[Math.floor(Math.random() * userAgents.length)];
  }
}
