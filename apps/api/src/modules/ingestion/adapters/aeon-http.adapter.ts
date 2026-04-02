import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BrowserContext, Page } from 'playwright';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

// ─── SCRAPING FLOW — STEP 4 (Worker Container) — RETAILER ADAPTER ──────────
//
// Hybrid Playwright + API adapter for AEON / myaeon2go.com.
//
// Strategy:
//   1. Use Playwright to load the homepage, clearing DataDome's JS challenge.
//   2. Once DataDome cookies are set, call the Spresso internal API from within
//      the browser context using page.evaluate(() => fetch(...)). This bypasses
//      DataDome because the browser session already holds valid tokens + TLS
//      fingerprint. Direct HTTP from Node.js is blocked by DataDome regardless
//      of cookies (it also validates TLS fingerprint + JS environment).
//   3. The working API endpoint is /api/web-slug-configs/data with
//      moduleType=productListEntities, which returns product variant data
//      including price, name, brand, barcode, images, and categories.
//   4. Products are fetched per category using soft_category_gid.
//
// This is the PRIMARY adapter for AEON. The DOM-based AeonAdapter (legacy)
// is retained as a fallback (controlled by AEON_ADAPTER_MODE env var).
//
// Called by: IngestionService.runAdapterIngestion() → adapter.scrape()
//
// Config (env vars):
//   AEON_SUPERMARKET_ID  — UUID from supermarkets table (required)
//   AEON_BASE_URL        — site base URL (default: https://myaeon2go.com)
//   AEON_API_PAGE_SIZE   — products per API call (default: 500)
//   AEON_CATEGORIES      — JSON array of category GIDs (overrides discovery)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Spresso productListEntities variant shape as returned by
 * /api/web-slug-configs/data?moduleType=productListEntities
 */
interface SpressoVariant {
  _id: string;
  gid: number;
  nameText: string;
  brandingText: string;
  extendedInfoText: string;
  slug: string;
  upc?: string;
  sku?: string;
  price: number;
  standardPrice: number;
  externalIds?: Array<{ source: string; value: string }>;
  images?: Array<{ original?: string; r512x400?: string }>;
  product?: {
    categories?: Array<{ name: string; path: string }>;
  };
}

interface SpressoEntity {
  type: number;
  variant: SpressoVariant;
}

interface SpressoWebSlugResponse {
  data: {
    productListEntities?: SpressoEntity[];
  };
}

/**
 * Category GIDs exactly as used in URL paths /products/category/{gid}/{slug}.
 * Also accepted as soft_category_gid in the web-slug-configs API.
 */
const FALLBACK_CATEGORY_GIDS = [
  { gid: 1208101, slug: 'fresh_foods' },
  { gid: 8630656, slug: 'ready_to_eat' },
  { gid: 303964, slug: 'bakery' },
  { gid: 6528959, slug: 'grocery' },
  { gid: 6758871, slug: 'snacks_&_confectionery' },
  { gid: 3327670, slug: 'beverages' },
  { gid: 8629795, slug: 'household' },
  { gid: 5839461, slug: 'personal_care' },
  { gid: 1028696, slug: 'baby_&_kids' },
  { gid: 6758869, slug: 'pet_care' },
  { gid: 10000146, slug: 'chill_&_frozen' },
];

@Injectable()
export class AeonHttpAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(AeonHttpAdapter.name);
  readonly name = 'aeon';
  readonly supermarketId: string;

  private readonly baseUrl: string;
  private readonly pageSize: number;
  private readonly categories: Array<{ gid: number; slug: string }>;

  /** Path to persist DataDome cookies between runs (Docker volume). */
  private readonly storageStatePath = '/app/browser-data/aeon-storage-state.json';

  constructor(
    private readonly playwrightScraper: ScraperPlaywrightService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.get<string>('AEON_SUPERMARKET_ID', '');
    this.baseUrl = this.configService.get<string>('AEON_BASE_URL', 'https://myaeon2go.com');
    this.pageSize = Number(this.configService.get('AEON_API_PAGE_SIZE', 500));

    const categoriesJson = this.configService.get<string>('AEON_CATEGORIES', '');
    if (categoriesJson) {
      try {
        const parsed = JSON.parse(categoriesJson);
        this.categories = Array.isArray(parsed)
          ? (parsed.map((c: string | { gid: number; slug: string }) => {
              if (typeof c === 'string') {
                const match = c.match(/\/products\/category\/(\d+)\/(.+)/);
                return match
                  ? { gid: Number(match[1]), slug: decodeURIComponent(match[2]) }
                  : null;
              }
              return c;
            }).filter((c): c is { gid: number; slug: string } => c !== null))
          : FALLBACK_CATEGORY_GIDS;
      } catch {
        this.categories = FALLBACK_CATEGORY_GIDS;
      }
    } else {
      this.categories = FALLBACK_CATEGORY_GIDS;
    }

    if (!this.supermarketId) {
      this.logger.warn('AEON_SUPERMARKET_ID not set — adapter will be skipped');
    }
  }

  // ─── Main Scrape ──────────────────────────────────────────────────────

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const allProducts: ScrapedProduct[] = [];
    const errors: string[] = [];
    const seen = new Set<string>();
    let apiCalls = 0;

    this.logger.log(
      `Starting AEON hybrid scrape (categories=${this.categories.length}, pageSize=${this.pageSize})`,
    );

    // ── 1. Restore DataDome cookies if fresh enough (< 24h) ─────────
    let storageState: string | undefined;
    try {
      const fs = await import('fs');
      if (fs.existsSync(this.storageStatePath)) {
        const stats = fs.statSync(this.storageStatePath);
        const ageMs = Date.now() - stats.mtimeMs;
        if (ageMs < 24 * 60 * 60 * 1000) {
          storageState = this.storageStatePath;
          this.logger.log('Restoring DataDome cookies from previous session');
        } else {
          this.logger.log('DataDome cookies stale — starting fresh');
          fs.unlinkSync(this.storageStatePath);
        }
      }
    } catch {}

    // ── 2. Launch browser context with stealth patches ───────────────
    const context = await this.playwrightScraper.createContext({ storageState });
    await this.addDataDomeStealth(context);

    try {
      const page = await context.newPage();

      try {
        // ── 3. Homepage warm-up (DataDome JS challenge) ───────────────
        const warmupOk = await this.warmUpDataDome(page, errors);
        if (!warmupOk) {
          return {
            supermarketId: this.supermarketId,
            adapterName: this.name,
            products: [],
            pagesScraped: 0,
            durationMs: Date.now() - start,
            errors,
          };
        }

        // ── 4. Fetch all products via browser-context API ──────────
        //
        // Strategy: try a single bulk fetch first (no category filter).
        // If it returns enough products, skip per-category fetching.
        // Otherwise, fall back to per-category calls.
        const bulkResult = await this.fetchBulkProducts(page);
        apiCalls += bulkResult.calls;

        if (bulkResult.products.length > 0) {
          for (const product of bulkResult.products) {
            if (!seen.has(product.retailerSku)) {
              seen.add(product.retailerSku);
              allProducts.push(product);
            }
          }
          this.logger.log(
            `Bulk fetch: ${bulkResult.products.length} products, ${allProducts.length} unique`,
          );
        }

        // If bulk returned fewer products than expected, supplement with per-category
        if (allProducts.length < 3000) {
          this.logger.log(
            `Bulk returned only ${allProducts.length} — supplementing with per-category fetch`,
          );

          for (const category of this.categories) {
            try {
              const { products, calls } = await this.fetchCategoryProducts(
                page,
                category,
              );
              apiCalls += calls;

              for (const product of products) {
                if (!seen.has(product.retailerSku)) {
                  seen.add(product.retailerSku);
                  allProducts.push(product);
                }
              }

              this.logger.log(
                `[${category.slug}] fetched=${products.length} unique_total=${allProducts.length}`,
              );

              // Small delay between categories to be gentle
              await this.playwrightScraper.delay({ baseDelayMs: 1500 });
            } catch (err) {
              const msg = `Error fetching AEON category ${category.slug}: ${err instanceof Error ? err.message : String(err)}`;
              this.logger.error(msg);
              errors.push(msg);
            }
          }
        }

        // ── 5. Save DataDome cookies for next run ─────────────────────
        try {
          const fs = await import('fs');
          const dir = '/app/browser-data';
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          const state = await context.storageState();
          fs.writeFileSync(this.storageStatePath, JSON.stringify(state));
          this.logger.log('DataDome cookies saved for next run');
        } catch {}
      } finally {
        await page.close().catch(() => {});
      }
    } finally {
      await context.close().catch(() => {});
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `AEON hybrid scrape complete: ${allProducts.length} products, ${apiCalls} API calls, ${durationMs}ms`,
    );

    return {
      supermarketId: this.supermarketId,
      adapterName: this.name,
      products: allProducts,
      pagesScraped: apiCalls,
      durationMs,
      errors,
    };
  }

  // ─── DataDome Stealth Init Scripts ────────────────────────────────────

  private async addDataDomeStealth(context: BrowserContext): Promise<void> {
    await context.addInitScript(() => {
      const win = globalThis as unknown as Record<string, any>;

      // Fake Chrome runtime
      win.chrome = {
        runtime: { id: undefined, connect: () => {}, sendMessage: () => {} },
        loadTimes: () => ({
          commitLoadTime: Date.now() / 1000 - 0.5,
          connectionInfo: 'http/1.1',
          finishDocumentLoadTime: Date.now() / 1000 - 0.1,
          finishLoadTime: Date.now() / 1000 - 0.05,
          firstPaintAfterLoadTime: 0,
          firstPaintTime: Date.now() / 1000 - 0.3,
          navigationType: 'Other',
          npnNegotiatedProtocol: 'unknown',
          requestTime: Date.now() / 1000 - 0.6,
          startLoadTime: Date.now() / 1000 - 0.5,
          wasAlternateProtocolAvailable: false,
          wasFetchedViaSpdy: false,
          wasNpnNegotiated: false,
        }),
        csi: () => ({ pageT: Date.now(), startE: Date.now() - 500, onloadT: Date.now() - 100 }),
      };

      // Fake plugins
      Object.defineProperty(navigator, 'plugins', {
        get: () => [
          { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer', description: 'Portable Document Format' },
          { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai', description: '' },
          { name: 'Native Client', filename: 'internal-nacl-plugin', description: '' },
        ],
      });

      Object.defineProperty(navigator, 'languages', { get: () => ['en-MY', 'en', 'ms'] });

      // Override permissions query
      const nav = navigator as unknown as Record<string, any>;
      const origQuery = nav.permissions?.query?.bind(nav.permissions);
      if (origQuery) {
        nav.permissions.query = (params: any) => {
          if (params.name === 'notifications') return Promise.resolve({ state: 'prompt', onchange: null } as any);
          return origQuery(params);
        };
      }

      // Fake WebGL renderer
      const g = globalThis as unknown as Record<string, any>;
      const WebGLRC = g.WebGLRenderingContext;
      if (WebGLRC) {
        const getParameterOrig = WebGLRC.prototype.getParameter;
        WebGLRC.prototype.getParameter = function (param: number) {
          if (param === 0x9245) return 'Google Inc. (NVIDIA)';
          if (param === 0x9246) return 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)';
          return getParameterOrig.call(this, param);
        };
      }

      // Canvas fingerprint noise
      const CanvasEl = g.HTMLCanvasElement;
      if (CanvasEl) {
        const toDataURLOrig = CanvasEl.prototype.toDataURL;
        CanvasEl.prototype.toDataURL = function (type?: string, quality?: any) {
          if (this.width > 16 && this.height > 16) {
            const ctx = this.getContext('2d');
            if (ctx) {
              const style = ctx.fillStyle;
              ctx.fillStyle = `rgba(${Math.floor(Math.random() * 10)},${Math.floor(Math.random() * 10)},${Math.floor(Math.random() * 10)},0.01)`;
              ctx.fillRect(0, 0, 1, 1);
              ctx.fillStyle = style;
            }
          }
          return toDataURLOrig.call(this, type, quality);
        };
      }

      // Fake connection / hardware info
      Object.defineProperty(navigator, 'connection', {
        get: () => ({ effectiveType: '4g', rtt: 50, downlink: 10, saveData: false }),
      });
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
      Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    });
  }

  // ─── Homepage Warm-up ─────────────────────────────────────────────────

  private async warmUpDataDome(page: Page, errors: string[]): Promise<boolean> {
    this.logger.log('Warming up on homepage to clear DataDome JS challenge...');

    await this.playwrightScraper.navigatePage(page, this.baseUrl, {
      navigationTimeoutMs: 45_000,
    });

    // Simulate human behavior
    await page.mouse.move(400 + Math.random() * 200, 300 + Math.random() * 200);
    await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));
    await page.evaluate(() =>
      (globalThis as unknown as Record<string, any>).scrollBy(0, 200 + Math.random() * 300),
    );
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1500));

    await page.waitForSelector('a[href*="/products/"]', { timeout: 30_000 }).catch(() => null);

    // Check for DataDome blocking
    const info = await page.evaluate(() => {
      const doc = (globalThis as unknown as Record<string, any>).document;
      const bodyText = (doc.body?.innerText || '').substring(0, 500);
      const hasCaptchaIframe = !!doc.querySelector('iframe[src*="captcha-delivery"]');
      const productLinks = doc.querySelectorAll('a[href*="/products/"]').length;
      return { bodyText, hasCaptchaIframe, productLinks };
    }).catch(() => ({ bodyText: '', hasCaptchaIframe: true, productLinks: 0 }));

    const blocked =
      info.hasCaptchaIframe ||
      info.bodyText.toLowerCase().includes('automated (bot) activity') ||
      info.bodyText.toLowerCase().includes('verification required');

    if (blocked) {
      this.logger.warn('DataDome CAPTCHA detected — waiting and retrying...');
      await new Promise((r) => setTimeout(r, 15_000 + Math.random() * 10_000));
      await page.reload({ waitUntil: 'networkidle', timeout: 45_000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 5_000 + Math.random() * 5_000));

      const retryInfo = await page.evaluate(() => {
        const doc = (globalThis as unknown as Record<string, any>).document;
        const bodyText = (doc.body?.innerText || '').substring(0, 500);
        const hasCaptchaIframe = !!doc.querySelector('iframe[src*="captcha-delivery"]');
        return { bodyText, hasCaptchaIframe };
      }).catch(() => ({ bodyText: '', hasCaptchaIframe: true }));

      const stillBlocked =
        retryInfo.hasCaptchaIframe ||
        retryInfo.bodyText.toLowerCase().includes('automated (bot) activity') ||
        retryInfo.bodyText.toLowerCase().includes('verification required');

      if (stillBlocked) {
        try {
          const fs = await import('fs');
          if (fs.existsSync(this.storageStatePath)) fs.unlinkSync(this.storageStatePath);
        } catch {}

        const msg =
          `DataDome CAPTCHA persists — IP may be flagged. ` +
          `Visit ${this.baseUrl} in a browser to solve the CAPTCHA, then retry.`;
        this.logger.error(msg);
        errors.push(msg);
        return false;
      }
    }

    this.logger.log(
      `Homepage warm-up done (productLinks=${info.productLinks})`,
    );

    // Wait for DataDome cookies to propagate
    await new Promise((r) => setTimeout(r, 3_000 + Math.random() * 2_000));
    return true;
  }

  // ─── Bulk Product Fetching (no category filter) ────────────────────

  private async fetchBulkProducts(
    page: Page,
  ): Promise<{ products: ScrapedProduct[]; calls: number }> {
    const products: ScrapedProduct[] = [];
    let calls = 0;
    let offset = 0;
    const bulkLimit = 10000;

    while (true) {
      const url =
        `/api/web-slug-configs/data?moduleType=productListEntities` +
        `&limit=${bulkLimit}&offset=${offset}`;

      const result = await page.evaluate(async (apiUrl: string) => {
        try {
          const r = await fetch(apiUrl);
          if (!r.ok) return { error: `HTTP ${r.status}`, items: [] };
          const text = await r.text();
          if (text.startsWith('<!DOCTYPE') || text.startsWith('<html')) {
            return { error: 'DataDome HTML response', items: [] };
          }
          const data = JSON.parse(text);
          return {
            items: data?.data?.productListEntities || [],
            error: null,
          };
        } catch (err: any) {
          return { error: err.message || String(err), items: [] };
        }
      }, url);
      calls++;

      if (result.error) {
        this.logger.warn(`Bulk fetch error at offset=${offset}: ${result.error}`);
        break;
      }

      const entities: SpressoEntity[] = result.items;
      if (!entities.length) break;

      for (const entity of entities) {
        if (entity.type !== 0 || !entity.variant) continue;
        const mapped = this.mapVariant(entity.variant, 'all');
        if (mapped) products.push(mapped);
      }

      this.logger.log(
        `Bulk fetch offset=${offset}: ${entities.length} entities, ${products.length} mapped so far`,
      );

      if (entities.length < bulkLimit) break;

      offset += entities.length;
      if (offset >= 20000) break;

      await new Promise((r) => setTimeout(r, 1000));
    }

    return { products, calls };
  }

  // ─── Category Product Fetching ────────────────────────────────────────

  private async fetchCategoryProducts(
    page: Page,
    category: { gid: number; slug: string },
  ): Promise<{ products: ScrapedProduct[]; calls: number }> {
    const products: ScrapedProduct[] = [];
    let calls = 0;
    let offset = 0;

    // Paginate through the category using offset + limit.
    // Uses categoryGid (not soft_category_gid — that returns 400 for URL-based GIDs).
    while (true) {
      const url =
        `/api/web-slug-configs/data?moduleType=productListEntities` +
        `&categoryGid=${category.gid}&limit=${this.pageSize}&offset=${offset}`;

      const result = await page.evaluate(async (apiUrl: string) => {
        try {
          const r = await fetch(apiUrl);
          if (!r.ok) return { error: `HTTP ${r.status}`, items: [] };
          const text = await r.text();
          // Check for HTML response (DataDome challenge)
          if (text.startsWith('<!DOCTYPE') || text.startsWith('<html')) {
            return { error: 'DataDome HTML response', items: [] };
          }
          const data = JSON.parse(text);
          return {
            items: data?.data?.productListEntities || [],
            error: null,
          };
        } catch (err: any) {
          return { error: err.message || String(err), items: [] };
        }
      }, url);
      calls++;

      if (result.error) {
        this.logger.warn(`[${category.slug}] API error at offset=${offset}: ${result.error}`);
        break;
      }

      const entities: SpressoEntity[] = result.items;
      if (!entities.length) break;

      for (const entity of entities) {
        if (entity.type !== 0 || !entity.variant) continue;
        const mapped = this.mapVariant(entity.variant, category.slug);
        if (mapped) products.push(mapped);
      }

      // If we got fewer items than requested, we've reached the end
      if (entities.length < this.pageSize) break;

      offset += entities.length;

      // Safety: cap at 5000 products per category
      if (offset >= 5000) {
        this.logger.warn(`[${category.slug}] Hit 5000 product cap`);
        break;
      }

      // Small delay between pagination calls
      await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
    }

    return { products, calls };
  }

  // ─── Product Mapping ──────────────────────────────────────────────────

  private mapVariant(
    v: SpressoVariant,
    categorySlug: string,
  ): ScrapedProduct | null {
    const price = v.price;
    if (!price || isNaN(price) || price <= 0) return null;

    // Use gid as primary SKU — matches the legacy AeonAdapter format (aeon-{gid})
    // so existing product_listings are found by the ingestion fast-path.
    // AMY external ID is stored in rawData for reference.
    const gid = v.gid;
    if (!gid) return null;

    const name = v.extendedInfoText
      ? `${v.nameText} ${v.extendedInfoText}`
      : v.nameText;

    // Guard: skip products with no name (prevents "column undefined" SQL errors)
    if (!name) return null;

    // Build category hint from Spresso category path
    const categoryPath = v.product?.categories
      ?.map((c) => c.name)
      .filter((n) => n && n !== 'ALL')
      .join(' > ');

    const imageUrl =
      v.images?.[0]?.original || v.images?.[0]?.r512x400 || undefined;

    const amySku =
      v.externalIds?.find((e) => e.source === 'AMY')?.value || undefined;

    return {
      retailerSku: `aeon-${gid}`,
      name,
      brand: v.brandingText || undefined,
      price,
      currency: 'MYR',
      sourceUrl: v.slug
        ? `${this.baseUrl}/product/${gid}/${v.slug}`
        : `${this.baseUrl}/product/${gid}`,
      categoryHint: categoryPath || categorySlug,
      imageUrl,
      barcode: v.upc || undefined,
      rawData: {
        aeonGid: gid,
        amySku,
        spressoId: v._id,
        standardPrice: v.standardPrice,
        size: v.extendedInfoText,
        category: categorySlug,
      },
    };
  }
}
