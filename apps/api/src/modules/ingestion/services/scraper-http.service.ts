import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'fs';
import { join } from 'path';
import UserAgent from 'user-agents';

export interface ScraperRequestOptions {
  headers?: Record<string, string>;
  /** Skip cache for this request */
  noCache?: boolean;
}

@Injectable()
export class ScraperHttpService {
  private readonly logger = new Logger(ScraperHttpService.name);
  private readonly userAgent: UserAgent;
  private readonly dryRun: boolean;
  private readonly maxPages: number;
  private readonly cacheTtlMs: number;
  private readonly cacheDir: string;
  private readonly baseDelayMs: number;
  private pQueue: import('p-queue').default | null = null;

  constructor(private readonly configService: ConfigService) {
    this.userAgent = new UserAgent({ deviceCategory: 'desktop' });
    this.dryRun = this.configService.get<string>('SCRAPE_DRY_RUN', 'false') === 'true';
    this.maxPages = this.configService.get<number>('SCRAPE_MAX_PAGES', 50);
    this.cacheTtlMs = this.configService.get<number>('SCRAPE_CACHE_TTL_MS', 3600000); // 1h
    this.baseDelayMs = this.configService.get<number>('SCRAPE_BASE_DELAY_MS', 2000);
    this.cacheDir = join(process.cwd(), '.cache', 'scraper');

    if (!existsSync(this.cacheDir)) {
      mkdirSync(this.cacheDir, { recursive: true });
    }
  }

  /**
   * Lazily initialise p-queue (ESM-only module).
   */
  private async getQueue(): Promise<import('p-queue').default> {
    if (!this.pQueue) {
      const { default: PQueue } = await import('p-queue');
      this.pQueue = new PQueue({ concurrency: 1, interval: this.baseDelayMs, intervalCap: 1 });
    }
    return this.pQueue;
  }

  get isDryRun(): boolean {
    return this.dryRun;
  }

  get maxPagesLimit(): number {
    return this.maxPages;
  }

  /**
   * Fetch a URL as JSON with rate-limiting, caching, user-agent rotation,
   * and dry-run support.
   */
  async fetchJson<T = unknown>(url: string, options?: ScraperRequestOptions): Promise<T> {
    // Check cache first
    if (!options?.noCache) {
      const cached = this.readCache(url);
      if (cached !== null) {
        this.logger.debug(`Cache hit: ${url}`);
        return cached as T;
      }
    }

    if (this.dryRun) {
      this.logger.warn(`DRY RUN — skipping fetch: ${url}`);
      return [] as unknown as T;
    }

    const queue = await this.getQueue();

    return queue.add(async () => {
      // Add jitter: ±30% of base delay
      const jitter = this.baseDelayMs * 0.3 * (Math.random() * 2 - 1);
      const delay = Math.max(500, this.baseDelayMs + jitter);
      await this.sleep(delay);

      const ua = this.userAgent.toString();
      this.logger.debug(`Fetching: ${url}`);

      const response = await fetch(url, {
        headers: {
          'User-Agent': ua,
          Accept: 'application/json',
          ...options?.headers,
        },
      });

      if (response.status === 429 || response.status === 503) {
        const retryAfter = parseInt(response.headers.get('Retry-After') ?? '30', 10);
        this.logger.warn(
          `Rate limited (${response.status}) on ${url}, backing off ${retryAfter}s`,
        );
        await this.sleep(retryAfter * 1000);
        throw new Error(`Rate limited: ${response.status}`);
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching ${url}`);
      }

      const data = await response.json();

      // Write to cache
      this.writeCache(url, data);

      return data as T;
    }) as T;
  }

  // ─── Cache Helpers ──────────────────────────────────────────────────────

  private cacheKey(url: string): string {
    const hash = createHash('sha256').update(url).digest('hex').slice(0, 16);
    return join(this.cacheDir, `${hash}.json`);
  }

  private readCache(url: string): unknown | null {
    const path = this.cacheKey(url);
    if (!existsSync(path)) return null;

    const stat = statSync(path);
    const age = Date.now() - stat.mtimeMs;
    if (age > this.cacheTtlMs) return null;

    try {
      return JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      return null;
    }
  }

  private writeCache(url: string, data: unknown): void {
    try {
      writeFileSync(this.cacheKey(url), JSON.stringify(data));
    } catch (err) {
      this.logger.warn(`Failed to write cache: ${err}`);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
