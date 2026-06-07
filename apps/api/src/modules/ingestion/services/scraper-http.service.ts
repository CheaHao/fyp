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

/** Extra fetch options (method, body) for non-GET requests like GraphQL POST. */
export interface ScraperFetchOptions {
  method?: string;
  body?: string;
}

// ─── SCRAPING FLOW — STEP 5 (Worker Container) — HTTP FETCH UTILITY ────────
//
// Low-level HTTP service used by HTTP-based adapters (JayaGrocerAdapter,
// LotusAdapter, MydinAdapter). Provides: rate-limiting, disk caching,
// User-Agent rotation, dry-run mode.
//
// Supports both GET and POST (via ScraperFetchOptions) for REST APIs and
// GraphQL endpoints. POST responses are cache-keyed by url + body hash.
//
// Called by:
//   JayaGrocerAdapter.scrape()  → scraperHttp.fetchJson(url)        (GET, Shopify API)
//   LotusAdapter.scrape()       → scraperHttp.fetchJson(url)        (GET, Lotus BFF API)
//   MydinAdapter.scrape()       → scraperHttp.fetchJson(url, opts, {method:'POST', body})
//                                                                    (POST, Magento GraphQL)
//
// Key features:
//   - p-queue: concurrency=1, interval=SCRAPE_BASE_DELAY_MS (default 2s)
//     Ensures only 1 request in flight, with a delay between requests.
//   - Jitter: ±30% randomization on delay to avoid predictable patterns.
//   - Disk cache: SHA256(url) → .cache/scraper/<hash>.json, TTL=1h
//     Useful during development to avoid re-fetching the same pages.
//   - User-Agent rotation: random desktop browser UA per request.
//   - Dry-run: SCRAPE_DRY_RUN=true returns empty data without hitting the network.
//   - Rate-limit handling: 429/503 responses trigger a Retry-After backoff.
//
// Config (env vars, all read from docker-compose.yml):
//   SCRAPE_DRY_RUN       = false  (skip network requests, return empty)
//   SCRAPE_MAX_PAGES     = 50     (max pages to paginate through)
//   SCRAPE_BASE_DELAY_MS = 2000   (ms between requests)
//   SCRAPE_CONCURRENCY   = 1      (parallel requests, raise to 3-5 for simple sites)
//   SCRAPE_CACHE_TTL_MS  = 3600000 (1h cache)
// ─────────────────────────────────────────────────────────────────────────────
@Injectable()
export class ScraperHttpService {
  private readonly logger = new Logger(ScraperHttpService.name);
  private readonly userAgent: UserAgent;
  private readonly dryRun: boolean;
  private readonly maxPages: number;
  private readonly cacheTtlMs: number;
  private readonly cacheDir: string;
  private readonly baseDelayMs: number;
  private readonly concurrency: number;
  /** Per-request timeout (ms). A hung socket must not stall a scrape queue
   *  forever or surface as an unhandled rejection that can kill the worker. */
  private readonly requestTimeoutMs: number;
  /**
   * Per-host p-queues — each retailer website gets its own rate-limited
   * queue so adapters scraping different sites run truly in parallel.
   * Key = hostname (e.g. "jayagrocer.com", "api-o2o.lotuss.com.my").
   */
  private readonly hostQueues = new Map<string, import('p-queue').default>();

  constructor(private readonly configService: ConfigService) {
    this.userAgent = new UserAgent({ deviceCategory: 'desktop' });
    this.dryRun = this.configService.get<string>('SCRAPE_DRY_RUN', 'false') === 'true';
    this.maxPages = Number(this.configService.get('SCRAPE_MAX_PAGES', 50));
    this.cacheTtlMs = Number(this.configService.get('SCRAPE_CACHE_TTL_MS', 3600000)); // 1h
    this.baseDelayMs = Number(this.configService.get('SCRAPE_BASE_DELAY_MS', 800));
    this.concurrency = Number(this.configService.get('SCRAPE_CONCURRENCY', 3));
    this.requestTimeoutMs = Number(this.configService.get('SCRAPE_REQUEST_TIMEOUT_MS', 20000));
    this.cacheDir = join(process.cwd(), '.cache', 'scraper');

    if (!existsSync(this.cacheDir)) {
      mkdirSync(this.cacheDir, { recursive: true });
    }
  }

  /**
   * Get or create a rate-limited queue for a specific host.
   * Each host gets its own queue so requests to different retailers
   * run in parallel, while requests to the same host are rate-limited.
   */
  private async getQueue(url: string): Promise<import('p-queue').default> {
    let host: string;
    try {
      host = new URL(url).hostname;
    } catch {
      host = '__default__';
    }

    let queue = this.hostQueues.get(host);
    if (!queue) {
      const { default: PQueue } = await import('p-queue');
      queue = new PQueue({
        concurrency: this.concurrency,
        interval: this.baseDelayMs,
        intervalCap: this.concurrency,
      });
      this.hostQueues.set(host, queue);
      this.logger.log(
        `Created rate-limit queue for host: ${host} (concurrency=${this.concurrency}, interval=${this.baseDelayMs}ms)`,
      );
    }
    return queue;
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
  async fetchJson<T = unknown>(
    url: string,
    options?: ScraperRequestOptions,
    fetchOpts?: ScraperFetchOptions,
  ): Promise<T> {
    // For POST requests, include the body in the cache key so different queries
    // to the same URL are cached separately.
    const cacheId = fetchOpts?.body ? `${url}::${fetchOpts.body}` : url;

    // Check cache first
    if (!options?.noCache) {
      const cached = this.readCache(cacheId);
      if (cached !== null) {
        this.logger.debug(`Cache hit: ${url}`);
        return cached as T;
      }
    }

    if (this.dryRun) {
      this.logger.warn(`DRY RUN — skipping fetch: ${url}`);
      return [] as unknown as T;
    }

    const queue = await this.getQueue(url);

    return queue.add(async () => {
      const ua = this.userAgent.toString();
      this.logger.debug(`Fetching: ${url}`);

      const response = await fetch(url, {
        method: fetchOpts?.method || 'GET',
        headers: {
          'User-Agent': ua,
          Accept: 'application/json',
          ...options?.headers,
        },
        ...(fetchOpts?.body ? { body: fetchOpts.body } : {}),
        // Abort hung connections so a single stalled socket can't block the
        // queue forever or bubble up as a process-killing unhandled rejection.
        signal: AbortSignal.timeout(this.requestTimeoutMs),
      });

      if (response.status === 429 || response.status === 503) {
        const retryAfter = parseInt(response.headers.get('Retry-After') ?? '30', 10);
        this.logger.warn(`Rate limited (${response.status}) on ${url}, backing off ${retryAfter}s`);
        await this.sleep(retryAfter * 1000);
        throw new Error(`Rate limited: ${response.status}`);
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching ${url}`);
      }

      const data = await response.json();

      // Write to cache
      this.writeCache(cacheId, data);

      return data as T;
    }) as T;
  }

  // ─── Cache Helpers ──────────────────────────────────────────────────────

  /**
   * Fetch a URL as raw HTML string with rate-limiting, caching, user-agent rotation,
   * and dry-run support. Used by adapters scraping server-rendered HTML pages.
   */
  async fetchHtml(url: string, options?: ScraperRequestOptions): Promise<string> {
    const cacheId = `html::${url}`;

    if (!options?.noCache) {
      const cached = this.readCache(cacheId);
      if (cached !== null) {
        this.logger.debug(`Cache hit (HTML): ${url}`);
        return cached as string;
      }
    }

    if (this.dryRun) {
      this.logger.warn(`DRY RUN — skipping HTML fetch: ${url}`);
      return '';
    }

    const queue = await this.getQueue(url);

    return queue.add(async () => {
      const ua = this.userAgent.toString();
      this.logger.debug(`Fetching HTML: ${url}`);

      const response = await fetch(url, {
        headers: {
          'User-Agent': ua,
          Accept: 'text/html,application/xhtml+xml',
          ...options?.headers,
        },
        // Abort hung connections — see fetchJson for why this matters.
        signal: AbortSignal.timeout(this.requestTimeoutMs),
      });

      if (response.status === 429 || response.status === 503) {
        const retryAfter = parseInt(response.headers.get('Retry-After') ?? '30', 10);
        this.logger.warn(`Rate limited (${response.status}) on ${url}, backing off ${retryAfter}s`);
        await this.sleep(retryAfter * 1000);
        throw new Error(`Rate limited: ${response.status}`);
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching ${url}`);
      }

      const html = await response.text();
      this.writeCache(cacheId, html);
      return html;
    }) as Promise<string>;
  }

  // ─── Internal Cache Helpers ─────────────────────────────────────────────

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
