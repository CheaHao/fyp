import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperPlaywrightService } from '../services/scraper-playwright.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

// ─── SCRAPING FLOW — STEP 4 (Worker Container) — RETAILER ADAPTER ──────────
//
// This adapter scrapes AEON / myaeon2go.com product catalog using Playwright.
//
// Platform:  Spresso (formerly Boxed) — React SPA with server-side rendering.
// Anti-bot:  DataDome — blocks all direct HTTP requests (403), so Playwright
//            headless browser is required. Cookies from a solved CAPTCHA are
//            persisted to a Docker volume and restored on subsequent runs.
//
// Called by: IngestionService.runAdapterIngestion() → adapter.scrape()
//
// Scraping strategy:
//   1. Restore DataDome cookies from /app/browser-data/aeon-storage-state.json
//   2. Homepage warm-up — navigate to baseUrl to clear DataDome JS challenge
//   3. Dynamic category discovery — extract /products/category/{gid}/{slug}
//      links from the homepage nav (AEON changes GIDs periodically)
//   4. For each category:
//      a. Navigate with networkidle wait
//      b. waitForSelector('a[href*="/product/"]', state:'attached') — SSR
//         renders links into the DOM but they may not pass visibility checks
//      c. Click "LOAD MORE" button to reveal all products
//      d. Extract product data via page.evaluate() using stable DOM features:
//         • Product links: a[href*="/product/"]
//         • Product images: img[alt] with thumbnails from Spresso CDN
//         • Prices: accessibility text "Discounted price of RM X.XX" / "RM X.XX"
//         • SKU / GID: from URL pattern /product/{gid}/{slug}
//      e. Deduplicate across categories (parent + child overlap)
//   - CSS class names are hashed per-build (e.g. ZRZJFsdRTOxOXtHGhTEz),
//     so selectors rely on semantic attributes and text patterns instead.
//
// Output: ScrapeResult { products: ScrapedProduct[], pagesScraped, errors }
//
// Config (env vars):
//   AEON_SUPERMARKET_ID  — UUID from supermarkets table (required)
//   AEON_BASE_URL        — site base URL (default: https://myaeon2go.com)
//   AEON_CATEGORIES      — JSON array of category paths (overrides discovery)
//   AEON_MAX_LOAD_MORE   — max "Load More" clicks per category (default: 50)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Product data extracted from the DOM via page.evaluate().
 * This mirrors the visible card structure on the Spresso SPA.
 */
interface AeonDomProduct {
  gid: string | null;
  name: string;
  brand: string | null;
  size: string | null;
  price: number;
  originalPrice: number | null;
  imageUrl: string;
  href: string;
}

/**
 * Fallback category paths used only when dynamic discovery fails.
 *
 * Format: /products/category/{gid}/{slug}
 * The GID is a Spresso category ID visible in the sitemap and nav links.
 * These IDs change when AEON reorganises categories, so dynamic discovery
 * from the homepage nav is preferred (see discoverCategories()).
 *
 * Override via AEON_CATEGORIES env var to force specific categories.
 */
const FALLBACK_CATEGORIES = [
  '/products/category/1208101/fresh_foods',
  '/products/category/8630656/ready_to_eat',
  '/products/category/303964/bakery',
  '/products/category/6528959/grocery',
  '/products/category/6758871/snacks_%26_confectionery',
  '/products/category/3327670/beverages',
  '/products/category/8629795/household',
  '/products/category/5839461/personal_care',
  '/products/category/1028696/baby_%26_kids',
  '/products/category/6758869/pet_care',
  '/products/category/10000146/chill_%26_frozen',
];

@Injectable()
export class AeonAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(AeonAdapter.name);
  readonly name = 'aeon';
  readonly supermarketId: string;

  private readonly baseUrl: string;
  private readonly categories: string[];
  private readonly maxLoadMore: number;

  constructor(
    private readonly playwrightScraper: ScraperPlaywrightService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.get<string>('AEON_SUPERMARKET_ID', '');
    this.baseUrl = this.configService.get<string>('AEON_BASE_URL', 'https://myaeon2go.com');
    this.maxLoadMore = Number(this.configService.get('AEON_MAX_LOAD_MORE', 50));

    const categoriesJson = this.configService.get<string>('AEON_CATEGORIES', '');
    this.categories = categoriesJson ? JSON.parse(categoriesJson) : [];

    if (!this.supermarketId) {
      this.logger.warn('AEON_SUPERMARKET_ID not set — adapter will be skipped');
    }
  }

  /** Path to persist DataDome cookies between runs (mounted volume in Docker). */
  private readonly storageStatePath = '/app/browser-data/aeon-storage-state.json';

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const allProducts: ScrapedProduct[] = [];
    const errors: string[] = [];
    const seen = new Set<string>();

    this.logger.log(
      `Starting AEON scrape (categories=${this.categories.length}, ` +
        `maxLoadMore=${this.maxLoadMore})`,
    );

    // Try to restore DataDome cookies from a previous successful session
    let storageState: string | undefined;
    try {
      const fs = await import('fs');
      if (fs.existsSync(this.storageStatePath)) {
        storageState = this.storageStatePath;
        this.logger.log('Restoring DataDome cookies from previous session');
      }
    } catch {}

    const context = await this.playwrightScraper.createContext({ storageState });

    // Add DataDome stealth: patch browser properties to pass JS fingerprinting.
    // DataDome checks navigator.plugins, chrome runtime, WebGL renderer, etc.
    await context.addInitScript(() => {
      // Fake Chrome runtime
      const win = globalThis as unknown as Record<string, any>;
      win.chrome = { runtime: {}, loadTimes: () => {}, csi: () => {} };

      // Fake plugins array (DataDome checks length > 0)
      Object.defineProperty(navigator, 'plugins', {
        get: () => [
          { name: 'Chrome PDF Plugin' },
          { name: 'Chrome PDF Viewer' },
          { name: 'Native Client' },
        ],
      });

      // Fake languages
      Object.defineProperty(navigator, 'languages', {
        get: () => ['en-MY', 'en', 'ms'],
      });

      // Override permissions query (DataDome uses this)
      const nav = navigator as unknown as Record<string, any>;
      const origQuery = nav.permissions?.query?.bind(nav.permissions);
      if (origQuery) {
        nav.permissions.query = (params: any) => {
          if (params.name === 'notifications') {
            return Promise.resolve({ state: 'prompt', onchange: null } as any);
          }
          return origQuery(params);
        };
      }
    });

    try {
      // Reuse a single page across all categories. DataDome's browser verification
      // (JS challenge) sets client-side state that persists within the same page session.
      // Creating a new page per category would force re-verification each time,
      // which DataDome often blocks after the first attempt.
      const page = await context.newPage();

      try {
        // ── Homepage warm-up ──────────────────────────────────────────────
        // DataDome's JS challenge runs on the first page load of a fresh
        // browser session. Navigate to the homepage first so the challenge
        // resolves and sets DataDome cookies (dd, datadome) BEFORE we
        // hit any category pages. Without this step the first category
        // navigation always lands on the challenge page.
        this.logger.log('Warming up on homepage to clear DataDome JS challenge...');
        await this.playwrightScraper.navigatePage(page, this.baseUrl, {
          navigationTimeoutMs: 45_000,
        });

        // Wait for the JS challenge to resolve — the real homepage has a
        // nav/header/footer or at minimum an anchor tag.
        await page.waitForSelector('a[href*="/products/"]', { timeout: 30_000 }).catch(() => null);

        // Log what page we ended up on (diagnostic)
        const warmupTitle = await page.title().catch(() => '(unknown)');
        this.logger.log(`Homepage warm-up done — page title: "${warmupTitle}"`);

        // Diagnose the homepage content to see if DataDome is blocking
        const warmupInfo = await page
          .evaluate(() => {
            const doc = (globalThis as unknown as Record<string, any>).document;
            const bodyText = (doc.body?.innerText || '').substring(0, 500);
            const hasCaptchaIframe = !!doc.querySelector('iframe[src*="captcha-delivery"]');
            const iframeSrcs = Array.from(doc.querySelectorAll('iframe')).map(
              (f: any) => f.src || f.getAttribute('src') || '',
            );
            const productLinks = doc.querySelectorAll('a[href*="/products/"]').length;
            const url = doc.location?.href || '';
            return { bodyText, hasCaptchaIframe, iframeSrcs, productLinks, url };
          })
          .catch(() => ({
            bodyText: '?',
            hasCaptchaIframe: false,
            iframeSrcs: [] as string[],
            productLinks: 0,
            url: '?',
          }));

        this.logger.log(
          `Homepage diagnosis — url="${warmupInfo.url}", ` +
            `productLinks=${warmupInfo.productLinks}, ` +
            `captchaIframe=${warmupInfo.hasCaptchaIframe}, ` +
            `iframes=[${warmupInfo.iframeSrcs.join(', ')}], ` +
            `body="${warmupInfo.bodyText.substring(0, 200).replace(/\n/g, ' ')}"`,
        );

        const warmupBlocked =
          warmupInfo.hasCaptchaIframe ||
          warmupInfo.bodyText.toLowerCase().includes('automated (bot) activity') ||
          warmupInfo.bodyText.toLowerCase().includes('verification required');

        if (warmupBlocked) {
          const msg =
            `DataDome CAPTCHA detected during homepage warm-up — ` +
            `IP is flagged. Visit ${this.baseUrl} in a browser to solve the CAPTCHA, ` +
            `then retry.`;
          this.logger.error(msg);
          errors.push(msg);
          return {
            supermarketId: this.supermarketId,
            adapterName: this.name,
            products: [],
            pagesScraped: 0,
            durationMs: Date.now() - start,
            errors,
          };
        }

        // Save homepage screenshot for comparison
        await page
          .screenshot({ path: '/app/browser-data/debug-homepage.png', fullPage: false })
          .catch(() => {});

        // Longer delay after warm-up so DataDome cookies propagate
        await new Promise((r) => setTimeout(r, 5_000));

        // Persist DataDome cookies for future runs
        await context
          .storageState({ path: this.storageStatePath })
          .then(() => this.logger.log('DataDome cookies saved for future sessions'))
          .catch(() => {});

        // ── Discover categories from homepage nav ─────────────────────────
        // AEON periodically changes category GIDs, so discover them dynamically
        // from the homepage navigation links instead of relying on hardcoded IDs.
        // Falls back to FALLBACK_CATEGORIES if dynamic discovery finds nothing.
        const categories =
          this.categories.length > 0
            ? this.categories // env override takes priority
            : await this.discoverCategories(page);

        this.logger.log(`Scraping ${categories.length} categories`);

        // ── Category scraping ─────────────────────────────────────────────
        for (const category of categories) {
          try {
            const categoryUrl = `${this.baseUrl}${category}`;
            this.logger.log(`Scraping category: ${categoryUrl}`);

            // Navigate — use networkidle so DataDome JS fully executes
            await page.goto(categoryUrl, {
              waitUntil: 'networkidle',
              timeout: 45_000,
            });

            // Wait for product links to appear in the DOM. Use state:'attached'
            // instead of default 'visible' because the Spresso SPA renders links
            // into the DOM via SSR but they may not pass Playwright's visibility
            // check (scroll containers, lazy rendering, below-fold content).
            const hasProducts = await page
              .waitForSelector('a[href*="/product/"]', { state: 'attached', timeout: 20_000 })
              .catch(() => null);

            if (!hasProducts) {
              // No products appeared — diagnose what the page actually shows.
              const pageInfo = await page
                .evaluate(() => {
                  const doc = (globalThis as unknown as Record<string, any>).document;
                  const title = doc.title || '';
                  const bodyText = (doc.body?.innerText || '').substring(0, 500);
                  const hasCaptchaIframe = !!doc.querySelector('iframe[src*="captcha-delivery"]');
                  const url = doc.location?.href || '';
                  // Count link patterns to understand what's on the page
                  const allLinks = Array.from(doc.querySelectorAll('a'))
                    .map((a: any) => a.getAttribute('href') || '')
                    .filter(Boolean);
                  const productLinks = allLinks.filter((h: string) =>
                    h.includes('/product/'),
                  ).length;
                  const productsLinks = allLinks.filter((h: string) =>
                    h.includes('/products/'),
                  ).length;
                  // Check for delivery/store modals or overlays
                  const modals = doc.querySelectorAll(
                    '[role="dialog"], [role="alertdialog"], .modal, [class*="modal"], [class*="overlay"], [class*="Modal"], [class*="Overlay"]',
                  );
                  const modalTexts = Array.from(modals)
                    .map((m: any) => (m.innerText || '').substring(0, 200))
                    .filter(Boolean);
                  // Check for buttons that might indicate a delivery selection prompt
                  const buttons = Array.from(doc.querySelectorAll('button'))
                    .map((b: any) => (b.innerText || '').trim())
                    .filter(Boolean);
                  return {
                    title,
                    bodyText,
                    hasCaptchaIframe,
                    url,
                    productLinks,
                    productsLinks,
                    modalTexts,
                    buttons: buttons.slice(0, 20),
                  };
                })
                .catch(() => ({
                  title: '?',
                  bodyText: '?',
                  hasCaptchaIframe: false,
                  url: '?',
                  productLinks: 0,
                  productsLinks: 0,
                  modalTexts: [] as string[],
                  buttons: [] as string[],
                }));

              // Save screenshot for visual diagnosis
              const slug = this.categorySlug(category);
              await page
                .screenshot({ path: `/app/browser-data/debug-${slug}.png`, fullPage: true })
                .catch(() => {});

              this.logger.warn(
                `[${slug}] No products found — ` +
                  `title="${pageInfo.title}", url="${pageInfo.url}", ` +
                  `captchaIframe=${pageInfo.hasCaptchaIframe}, ` +
                  `a[href*="/product/"]=${pageInfo.productLinks}, ` +
                  `a[href*="/products/"]=${pageInfo.productsLinks}, ` +
                  `modals=${pageInfo.modalTexts.length}, ` +
                  `buttons=[${pageInfo.buttons.join(' | ')}]`,
              );
              if (pageInfo.modalTexts.length > 0) {
                this.logger.warn(
                  `[${slug}] Modal text: ${pageInfo.modalTexts[0].substring(0, 300)}`,
                );
              }

              // Only abort on definitive CAPTCHA signals
              const isBlocked =
                pageInfo.hasCaptchaIframe ||
                pageInfo.bodyText.toLowerCase().includes('automated (bot) activity') ||
                pageInfo.bodyText.toLowerCase().includes('verification required');

              if (isBlocked) {
                const msg =
                  `DataDome CAPTCHA/block detected — ` +
                  `visit ${this.baseUrl} in a browser to solve the CAPTCHA, then retry.`;
                this.logger.error(msg);
                errors.push(msg);
                break;
              }

              continue;
            }

            // Click "LOAD MORE" button until all products are visible
            await this.loadAllProducts(page);

            // Extract via page.evaluate() — stable against hashed CSS class changes
            const products = await this.extractProducts(page, category);

            // Deduplicate across categories (some products appear in parent + child)
            for (const product of products) {
              if (!seen.has(product.retailerSku)) {
                seen.add(product.retailerSku);
                allProducts.push(product);
              }
            }

            this.logger.log(
              `[${this.categorySlug(category)}] ${products.length} products ` +
                `(${allProducts.length} total unique)`,
            );
          } catch (err) {
            const msg = `Error scraping ${category}: ${err instanceof Error ? err.message : String(err)}`;
            this.logger.error(msg);
            errors.push(msg);
          }

          await this.playwrightScraper.delay();
        }
      } finally {
        await page.close();
      }
    } finally {
      await context.close();
    }

    const durationMs = Date.now() - start;
    this.logger.log(`AEON scrape complete: ${allProducts.length} products, ${durationMs}ms`);

    return {
      supermarketId: this.supermarketId,
      adapterName: this.name,
      products: allProducts,
      pagesScraped: this.categories.length,
      durationMs,
      errors,
    };
  }

  /**
   * Discover category URLs from the homepage navigation.
   *
   * The Spresso SPA renders a navigation menu with links like:
   *   /products/category/{gid}/{slug}
   * Extract all unique top-level category paths. If discovery fails or finds
   * nothing, fall back to FALLBACK_CATEGORIES.
   */
  private async discoverCategories(page: import('playwright').Page): Promise<string[]> {
    const discovered: string[] = await page
      .evaluate(() => {
        const doc = (globalThis as unknown as Record<string, any>).document;
        const links = Array.from(doc.querySelectorAll('a[href*="/products/category/"]'));
        const paths = new Set<string>();
        for (const link of links) {
          const href = (link as any).getAttribute('href') || '';
          // Match /products/category/{gid}/{slug} — extract just the path
          const match = href.match(/\/products\/category\/\d+\/[^/?#]+/);
          if (match) paths.add(match[0]);
        }
        return Array.from(paths);
      })
      .catch(() => []);

    if (discovered.length > 0) {
      this.logger.log(
        `Discovered ${discovered.length} categories from homepage nav: ` +
          discovered.map((c) => this.categorySlug(c)).join(', '),
      );
      return discovered;
    }

    this.logger.warn(
      `Dynamic category discovery found 0 links — using ${FALLBACK_CATEGORIES.length} fallback categories`,
    );
    return FALLBACK_CATEGORIES;
  }

  /**
   * Click the "LOAD MORE" button repeatedly until it disappears.
   *
   * The Spresso SPA initially renders ~60 products per category page, then
   * uses a "LOAD MORE" button to append more. The button fires an API call
   * behind the scenes (handled by the SPA's own JavaScript + DataDome cookies).
   */
  private async loadAllProducts(page: import('playwright').Page): Promise<void> {
    let clicks = 0;

    while (clicks < this.maxLoadMore) {
      // Select by visible text — the button text is "LOAD MORE"
      const btn = page.getByRole('button', { name: /load more/i });
      const isVisible = await btn.isVisible().catch(() => false);
      if (!isVisible) break;

      await btn.click();
      await page.waitForLoadState('networkidle').catch(() => {});
      await this.playwrightScraper.delay();
      clicks++;
    }

    if (clicks > 0) {
      this.logger.debug(`Clicked "Load More" ${clicks} time(s)`);
    }
  }

  /**
   * Extract all products from the fully-loaded category page DOM.
   *
   * Uses semantic DOM features that survive hashed CSS class name changes:
   * - Product links have href="/product/{gid}/{slug}"
   * - Product images carry alt="ProductName BrandName"
   * - Accessibility text provides reliable price labels
   * - The card container is the nearest ancestor with both img[alt] and "RM" text
   */
  private async extractProducts(
    page: import('playwright').Page,
    category: string,
  ): Promise<ScrapedProduct[]> {
    const baseUrl = this.baseUrl;
    const categoryHint = this.categorySlug(category);

    const domProducts: AeonDomProduct[] = await page.evaluate(() => {
      const results: {
        gid: string | null;
        name: string;
        brand: string | null;
        size: string | null;
        price: number;
        originalPrice: number | null;
        imageUrl: string;
        href: string;
      }[] = [];
      const seen = new Set<string>();

      /* eslint-disable no-undef -- runs in browser context via Playwright */
      const doc = (globalThis as unknown as Record<string, any>).document;
      const links = doc.querySelectorAll('a[href*="/product/"]');

      for (const link of links) {
        const href = link.getAttribute('href');
        if (!href || seen.has(href)) continue;
        seen.add(href);

        // Walk up to find the product card container.
        // A card has: a product image (img[alt]) and price text ("RM"), and
        // is small enough (< 2000 chars) to exclude full-page banner wrappers.
        let card: any = link;
        let foundCard = false;
        for (let i = 0; i < 8 && card; i++) {
          card = card.parentElement;
          if (!card) break;
          const hasImg = card.querySelector('img[alt]:not([alt=""])');
          const text = card.innerText || '';
          if (hasImg && text.includes('RM') && text.length < 2000) {
            foundCard = true;
            break;
          }
        }
        if (!foundCard || !card) continue;

        // Image: Spresso uses img[alt] with text "ProductName BrandName"
        const img = card.querySelector('img[alt]:not([alt=""])');
        if (!img) continue;

        const alt = (img.getAttribute('alt') || '').trim();
        const imgSrc = img.getAttribute('src') || img.getAttribute('data-src') || '';

        // Text lines from the card — skip empty and duplicate lines
        const text = card.innerText || '';
        const lines = text
          .split('\n')
          .map((l: string) => l.trim())
          .filter(Boolean);

        // Name line: first line after any "X% OFF" discount badges
        let nameIdx = 0;
        while (nameIdx < lines.length && /^\d+%\s*OFF$/i.test(lines[nameIdx])) nameIdx++;
        const rawName = lines[nameIdx] || alt;

        // Try to split "Brand ProductName" from alt text "ProductName Brand"
        // Alt format: "Mushroom Shabu Shabu Hokto" → name=Mushroom Shabu Shabu, brand=Hokto
        // Visible format: "Hokto Mushroom Shabu Shabu" (brand first)
        let brand: string | null = null;
        if (rawName && alt && rawName !== alt) {
          // The visible name line has "Brand Name" while alt has "Name Brand"
          // Try to extract brand: find the word(s) that are at the start of rawName
          // but at the end of alt
          const altWords = alt.split(' ');
          const nameWords = rawName.split(' ');
          if (altWords.length > 1) {
            const lastAltWord = altWords[altWords.length - 1];
            if (nameWords[0] === lastAltWord) {
              brand = nameWords[0];
            }
          }
        }

        // Size/weight: line after the name
        const size =
          nameIdx + 1 < lines.length && !/RM|OFF|Discounted|Instead/i.test(lines[nameIdx + 1])
            ? lines[nameIdx + 1]
            : null;

        // Prices via accessibility text labels (most reliable)
        const saleMatch = text.match(/Discounted price of RM\s*([\d.]+)/);
        const origMatch = text.match(/Instead of the original price of RM\s*([\d.]+)/);
        // Fallback: first "RM X.XX" in the card text
        const simpleMatch = text.match(/RM\s*([\d.]+)/);

        const price = saleMatch
          ? parseFloat(saleMatch[1])
          : simpleMatch
            ? parseFloat(simpleMatch[1])
            : NaN;
        const originalPrice = origMatch ? parseFloat(origMatch[1]) : null;

        if (isNaN(price) || price <= 0) continue;

        // GID from URL: /product/{gid}/{slug}
        const gidMatch = href.match(/\/product\/(\d+)\//);

        results.push({
          gid: gidMatch ? gidMatch[1] : null,
          name: rawName,
          brand,
          size,
          price,
          originalPrice,
          imageUrl: imgSrc.startsWith('//') ? 'https:' + imgSrc : imgSrc,
          href,
        });
      }

      return results;
    });

    return domProducts.map((p) => ({
      retailerSku: p.gid ? `aeon-${p.gid}` : `aeon-${p.href.split('/').filter(Boolean).pop()}`,
      name: p.size ? `${p.name} ${p.size}` : p.name,
      brand: p.brand ?? undefined,
      price: p.price,
      currency: 'MYR',
      sourceUrl: `${baseUrl}${p.href}`,
      categoryHint,
      imageUrl: p.imageUrl || undefined,
      rawData: {
        aeonGid: p.gid ? Number(p.gid) : undefined,
        originalPrice: p.originalPrice,
        size: p.size,
        category,
      },
    }));
  }

  /** Extract human-readable slug from a category path. */
  private categorySlug(category: string): string {
    const parts = category.split('/').filter(Boolean);
    return decodeURIComponent(parts[parts.length - 1] || category)
      .replace(/_/g, ' ')
      .replace(/%26/g, '&');
  }
}
