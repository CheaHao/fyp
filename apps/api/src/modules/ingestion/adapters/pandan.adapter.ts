import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScraperHttpService } from '../services/scraper-http.service';
import { IRetailerAdapter, ScrapeResult, ScrapedProduct } from '../interfaces';

// ─── SCRAPING FLOW — PANDAN (MIDAS MART) ADAPTER ────────────────────────────
//
// Scrapes Pandan Midas Mart's OpenCart e-store for product data + barcodes.
// The site has no JSON API — all data is in server-rendered HTML.
//
// Strategy (2-pass, category-based):
//   Pass 1: Crawl category pages to collect product IDs + basic info (name, price)
//           GET /product/category&path={catPath}&page={n}&limit=100
//   Pass 2: For each product, fetch the detail page to extract the barcode
//           GET /product/product&product_id={id}
//
// Key HTML patterns:
//   Category page: <a href="...product_id={id}">  (product links)
//                  "Showing X to Y of Z"           (pagination)
//   Detail page:   <li class="product-ean"><b>Barcode:</b> <span>{barcode}</span></li>
//                  JSON-LD @type=Product with name, sku, price, image
//
// The adapter first fetches the homepage to discover all category paths,
// then crawls only leaf categories (subcategories) to avoid duplicate products.
// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class PandanAdapter implements IRetailerAdapter {
  private readonly logger = new Logger(PandanAdapter.name);
  readonly name = 'pandan';
  readonly supermarketId: string;

  private readonly baseUrl: string;

  constructor(
    private readonly scraperHttp: ScraperHttpService,
    private readonly configService: ConfigService,
  ) {
    this.supermarketId = this.configService.get<string>('PANDAN_SUPERMARKET_ID', '');
    this.baseUrl = this.configService.get<string>(
      'PANDAN_BASE_URL',
      'https://pandan-jb.estore.midas.com.my',
    );
    if (!this.supermarketId) {
      this.logger.warn('PANDAN_SUPERMARKET_ID not set — adapter will be skipped');
    }
  }

  async scrape(): Promise<ScrapeResult> {
    const start = Date.now();
    const errors: string[] = [];

    this.logger.log('Starting Pandan scrape — discovering categories...');

    // Pass 1a: Discover all category paths from the homepage
    const categoryPaths = await this.discoverCategories(errors);
    this.logger.log(`Discovered ${categoryPaths.length} category paths`);

    // Filter to leaf categories only (subcategories with underscore, e.g. "2_18")
    // to avoid duplicate products that appear in both parent and child categories.
    const leafPaths = categoryPaths.filter((p) => p.includes('_'));
    this.logger.log(`Crawling ${leafPaths.length} leaf categories`);

    // Pass 1b: Crawl category pages to collect product stubs (id, name, price, image)
    //
    // Crawl categories in concurrent batches. A plain serial for-loop awaits each
    // category before starting the next, so it only ever issues ONE fetch at a
    // time — the per-host rate-limit queue's concurrency is wasted. Batching here
    // feeds enough parallel work for the queue to use its full concurrency, while
    // the queue still enforces the per-host rate limit. ~5-6x faster Pass 1.
    const productMap = new Map<string, ProductStub>();
    const CATEGORY_BATCH_SIZE = 8;
    for (let i = 0; i < leafPaths.length; i += CATEGORY_BATCH_SIZE) {
      const batch = leafPaths.slice(i, i + CATEGORY_BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((catPath) => this.crawlCategory(catPath, productMap, errors)),
      );
      for (let j = 0; j < results.length; j++) {
        const r = results[j];
        if (r.status === 'rejected') {
          const msg = `Error crawling category ${batch[j]}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`;
          this.logger.error(msg);
          errors.push(msg);
        }
      }
    }

    this.logger.log(`Pass 1 complete: ${productMap.size} unique products found`);

    // Pass 2: Fetch detail pages to extract barcodes.
    // Batch size set a little above the per-host queue concurrency so the queue
    // always has work queued and stays saturated at its rate limit.
    const allProducts: ScrapedProduct[] = [];
    let detailsFetched = 0;
    const BATCH_SIZE = 10;
    const entries = [...productMap.entries()];

    for (let i = 0; i < entries.length; i += BATCH_SIZE) {
      const batch = entries.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map(([productId, stub]) => this.fetchProductDetail(productId, stub, errors)),
      );
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value) {
          allProducts.push(result.value);
        } else if (result.status === 'rejected') {
          errors.push(`Detail fetch error: ${result.reason}`);
        }
      }
      detailsFetched += batch.length;
      if (detailsFetched % 100 < BATCH_SIZE) {
        this.logger.log(`Detail progress: ${detailsFetched}/${productMap.size}`);
        // Periodically hint a GC so the per-page HTML strings (each ~50-100 KB
        // × thousands of products) are reclaimed promptly instead of piling up
        // until V8 hits its heap limit mid-run. Best-effort: only fires when the
        // worker is started with --expose-gc.
        if (typeof global.gc === 'function') {
          global.gc();
        }
      }
      // Yield to event loop between batches so V8 can GC the HTML strings
      await new Promise((r) => setTimeout(r, 0));
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `Pandan scrape complete: ${allProducts.length} products, ${durationMs}ms, ${errors.length} errors`,
    );

    return {
      supermarketId: this.supermarketId,
      adapterName: this.name,
      products: allProducts,
      pagesScraped: detailsFetched,
      durationMs,
      errors,
    };
  }

  /**
   * Discover all category paths from the homepage sidebar/nav.
   * Extracts path=X_Y patterns from category links.
   */
  private async discoverCategories(errors: string[]): Promise<string[]> {
    try {
      const html = await this.scraperHttp.fetchHtml(`${this.baseUrl}/index.php?route=common/home`);
      const pathMatches = html.match(/path=(\d+(?:_\d+)*)/g) ?? [];
      const paths = [...new Set(pathMatches.map((m) => m.replace('path=', '')))];
      return paths.sort();
    } catch (err) {
      const msg = `Failed to discover categories: ${err instanceof Error ? err.message : String(err)}`;
      this.logger.error(msg);
      errors.push(msg);
      return [];
    }
  }

  /**
   * Crawl a single category page (with pagination) to collect product stubs.
   * Uses limit=100 to reduce the number of page fetches.
   */
  private async crawlCategory(
    catPath: string,
    productMap: Map<string, ProductStub>,
    errors: string[],
  ): Promise<void> {
    let page = 1;
    const maxPages = this.scraperHttp.maxPagesLimit;

    while (page <= maxPages) {
      const url = `${this.baseUrl}/index.php?route=product/category&path=${catPath}&page=${page}&limit=100`;
      const html = await this.scraperHttp.fetchHtml(url);

      // Extract product IDs and basic info from category listing
      const productEntries = this.extractProductsFromCategoryPage(html);
      if (productEntries.length === 0) break;

      for (const entry of productEntries) {
        if (!productMap.has(entry.productId)) {
          productMap.set(entry.productId, entry);
        }
      }

      // Check pagination: "Showing X to Y of Z"
      const pagingMatch = html.match(/Showing\s+\d+\s+to\s+(\d+)\s+of\s+(\d+)/);
      if (!pagingMatch) break;

      const shown = parseInt(pagingMatch[1], 10);
      const total = parseInt(pagingMatch[2], 10);
      if (shown >= total) break;

      page++;
    }
  }

  /**
   * Extract product stubs from a category listing page.
   * Parses product cards for: product_id, name, price, image URL, category hint.
   */
  private extractProductsFromCategoryPage(html: string): ProductStub[] {
    const products: ProductStub[] = [];

    // Extract category name from breadcrumb for category hint
    const breadcrumbMatch = html.match(/<ul class="breadcrumb"[^>]*>[\s\S]*?<\/ul>/);
    let categoryHint: string | undefined;
    if (breadcrumbMatch) {
      const crumbs = breadcrumbMatch[0].match(/<a[^>]*>([^<]+)<\/a>/g) ?? [];
      if (crumbs.length > 1) {
        // Last breadcrumb is the current category
        const last = crumbs[crumbs.length - 1].match(/>([^<]+)</);
        if (last) categoryHint = last[1].trim();
      }
    }

    // Split HTML into product card blocks: each card is wrapped in
    // <div class="product-layout ...">...</div> with a nested product-thumb.
    // We extract each block and parse product_id, name, image, price from it.
    const cardBlocks = html.split(/<div class="product-layout\b/);

    for (const block of cardBlocks) {
      // Extract product ID from href containing product_id=DIGITS
      const idMatch = block.match(/product_id=(\d+)/);
      if (!idMatch) continue;
      const id = idMatch[1];

      // Extract product name from <div class="name"><a ...>NAME</a></div>
      const nameMatch = block.match(/<div class="name"[^>]*>\s*<a[^>]*>([^<]+)<\/a>/);
      const name = nameMatch?.[1]?.trim();

      // Extract image URL from data-src (lazy-loaded; src is a base64 placeholder)
      const imgMatch = block.match(/data-src="([^"]+)"/);
      const imageUrl = imgMatch?.[1];

      // Extract price: prefer price-new (sale price), fall back to price-old
      const priceNewMatch = block.match(/class="price-new"[^>]*>\s*RM\s*([\d,]+\.\d{2})/);
      const priceOldMatch = block.match(/class="price-old"[^>]*>\s*RM\s*([\d,]+\.\d{2})/);
      // For non-sale items the price may be in a plain <span> inside .price div
      const pricePlainMatch = block.match(/class="price[^"]*"[^>]*>\s*RM\s*([\d,]+\.\d{2})/);
      const priceStr = priceNewMatch?.[1] ?? priceOldMatch?.[1] ?? pricePlainMatch?.[1];
      const price = priceStr ? parseFloat(priceStr.replace(/,/g, '')) : 0;

      if (name) {
        products.push({
          productId: id,
          name,
          price,
          imageUrl,
          categoryHint,
        });
      }
    }

    return products;
  }

  /**
   * Fetch a product detail page and extract full product data including barcode.
   * Uses JSON-LD structured data for reliable name/price extraction,
   * plus HTML parsing for barcode (which is NOT in JSON-LD).
   */
  private async fetchProductDetail(
    productId: string,
    stub: ProductStub,
    errors: string[],
  ): Promise<ScrapedProduct | null> {
    const url = `${this.baseUrl}/index.php?route=product/product&product_id=${productId}`;
    let html: string;

    try {
      // noCache: detail pages are fetched exactly once per run, so caching them
      // just serializes ~9,600 large HTML blobs to disk and keeps the buffers
      // around — pure memory/IO overhead with no reuse benefit.
      html = await this.scraperHttp.fetchHtml(url, { noCache: true });
    } catch (err) {
      errors.push(
        `Failed to fetch detail for ${productId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      // Return stub data without barcode
      return {
        retailerSku: productId,
        name: stub.name,
        price: stub.price,
        currency: 'MYR',
        sourceUrl: url,
        categoryHint: stub.categoryHint,
        imageUrl: stub.imageUrl,
      };
    }

    // Extract barcode from HTML: <li class="product-ean"><b>Barcode:</b> <span>{barcode}</span></li>
    const barcodeMatch = html.match(/class="product-ean"[^>]*>[\s\S]*?<span>(\d{8,14})<\/span>/);
    const barcode = barcodeMatch?.[1];

    // Extract JSON-LD Product data for reliable name/price
    let name = stub.name;
    let price = stub.price;
    let imageUrl = stub.imageUrl;
    let brand: string | undefined;

    const jsonLdPattern = /"@type"\s*:\s*"Product"[\s\S]*?}\s*}/;
    const jsonLdMatch = html.match(jsonLdPattern);
    if (jsonLdMatch) {
      try {
        // Find the full JSON-LD script block containing the Product type
        const scriptPattern =
          /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?"@type"\s*:\s*"Product"[\s\S]*?)<\/script>/;
        const scriptMatch = html.match(scriptPattern);
        if (scriptMatch) {
          const jsonLd = JSON.parse(scriptMatch[1]);
          if (jsonLd.name) name = jsonLd.name;
          if (jsonLd.image) imageUrl = jsonLd.image;
          if (jsonLd.brand?.name) brand = jsonLd.brand.name;
          if (jsonLd.offers?.price) {
            const parsedPrice = parseFloat(jsonLd.offers.price);
            if (!isNaN(parsedPrice) && parsedPrice > 0) price = parsedPrice;
          }
        }
      } catch {
        // JSON-LD parsing failed — fall back to stub data
      }
    }

    return {
      retailerSku: productId,
      name,
      brand,
      price,
      currency: 'MYR',
      sourceUrl: url,
      categoryHint: stub.categoryHint,
      imageUrl,
      barcode,
      rawData: barcode ? { barcode, midasProductId: productId } : { midasProductId: productId },
    };
  }
}

/** Intermediate product data extracted from category listing pages. */
interface ProductStub {
  productId: string;
  name: string;
  price: number;
  imageUrl?: string;
  categoryHint?: string;
}
