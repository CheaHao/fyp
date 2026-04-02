#!/usr/bin/env node
// ─── AEON Category GID Discovery ──────────────────────────────────────────
//
// Discovers the correct soft_category_gid values by:
//   1. Trying the no-category endpoint with increasing limits
//   2. Navigating to each category URL and intercepting the API calls
//   3. Trying the homepage-discovered GIDs (928, 1598, 940)
//
// Usage:
//   node apps/api/scripts/aeon-discover-gids.js
// ─────────────────────────────────────────────────────────────────────────────

const { chromium } = require('playwright');

const BASE_URL = process.env.AEON_BASE_URL || 'https://myaeon2go.com';

// Category URLs from the existing adapter
const CATEGORY_URLS = [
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

// Homepage-discovered GIDs from probe
const HOMEPAGE_GIDS = [928, 1598, 940];

async function main() {
  console.log('=== AEON Category GID Discovery ===\n');

  const browser = await chromium.launch({
    headless: false,
    args: ['--disable-blink-features=AutomationControlled'],
  });

  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
    locale: 'en-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    globalThis.chrome = {
      runtime: { id: undefined, connect: () => {}, sendMessage: () => {} },
      loadTimes: () => ({}),
      csi: () => ({}),
    };
    Object.defineProperty(navigator, 'plugins', {
      get: () => [{ name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer', description: '' }],
    });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });

  const page = await context.newPage();

  // Step 1: Clear DataDome
  console.log('Step 1: Clearing DataDome...');
  console.log('If CAPTCHA appears, solve it in the browser window.\n');

  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForSelector('a[href*="/products/"]', { timeout: 300_000 }).catch(() => {});
  console.log('DataDome cleared!\n');
  await new Promise((r) => setTimeout(r, 3000));

  // Step 2: Try no-category endpoint with increasing limits
  console.log('Step 2: Testing no-category endpoint with increasing limits...\n');

  for (const limit of [10, 100, 500, 2000, 5000]) {
    const result = await page.evaluate(async (lim) => {
      try {
        const r = await fetch(
          `/api/web-slug-configs/data?moduleType=productListEntities&limit=${lim}`,
        );
        if (!r.ok) return { error: `HTTP ${r.status}`, count: 0 };
        const text = await r.text();
        if (text.startsWith('<!DOCTYPE')) return { error: 'HTML (DataDome)', count: 0 };
        const data = JSON.parse(text);
        const items = data?.data?.productListEntities || [];
        return { count: items.length, error: null };
      } catch (err) {
        return { error: err.message, count: 0 };
      }
    }, limit);

    if (result.error) {
      console.log(`  limit=${limit}: ERROR — ${result.error}`);
    } else {
      console.log(`  limit=${limit}: ${result.count} products returned`);
    }
  }

  // Step 3: Test homepage GIDs
  console.log('\nStep 3: Testing homepage-discovered GIDs...\n');

  for (const gid of HOMEPAGE_GIDS) {
    const result = await page.evaluate(async (g) => {
      try {
        const r = await fetch(
          `/api/web-slug-configs/data?moduleType=productListEntities&soft_category_gid=${g}&limit=500`,
        );
        if (!r.ok) return { error: `HTTP ${r.status}`, count: 0 };
        const text = await r.text();
        if (text.startsWith('<!DOCTYPE')) return { error: 'HTML', count: 0 };
        const data = JSON.parse(text);
        const items = data?.data?.productListEntities || [];
        // Get first product category for context
        const firstCat =
          items[0]?.variant?.product?.categories?.map((c) => c.name).join(' > ') || '';
        return { count: items.length, firstCat, error: null };
      } catch (err) {
        return { error: err.message, count: 0 };
      }
    }, gid);

    if (result.error) {
      console.log(`  soft_category_gid=${gid}: ERROR — ${result.error}`);
    } else {
      console.log(`  soft_category_gid=${gid}: ${result.count} products [${result.firstCat}]`);
    }
  }

  // Step 4: Navigate to category pages and intercept API calls
  console.log('\nStep 4: Intercepting API calls on category pages...\n');

  const discoveredGids = new Map();

  for (const catUrl of CATEGORY_URLS.slice(0, 3)) {
    // Only test 3 categories to save time
    const fullUrl = BASE_URL + catUrl;
    const catName = catUrl.split('/').pop();

    console.log(`  Navigating to ${catName}...`);

    // Set up request interception to capture API calls
    const capturedUrls = [];
    const handler = (request) => {
      const url = request.url();
      if (url.includes('web-slug-configs') || url.includes('product/ples')) {
        capturedUrls.push(url);
      }
    };
    page.on('request', handler);

    try {
      await page.goto(fullUrl, { waitUntil: 'networkidle', timeout: 30_000 });
      await new Promise((r) => setTimeout(r, 3000));
    } catch (err) {
      console.log(`    Navigation error: ${err.message}`);
    }

    page.off('request', handler);

    console.log(`    Captured ${capturedUrls.length} API calls:`);
    for (const url of capturedUrls) {
      const parsed = new URL(url);
      const params = Object.fromEntries(parsed.searchParams);
      console.log(`      ${parsed.pathname}?${parsed.search.substring(1)}`);
      if (params.soft_category_gid) {
        discoveredGids.set(catName, params.soft_category_gid);
        console.log(`      → soft_category_gid = ${params.soft_category_gid}`);
      }
    }

    await new Promise((r) => setTimeout(r, 2000));
  }

  // Step 5: Try to get categories from homepage nav links
  console.log('\nStep 5: Extracting category nav links from homepage...\n');

  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 30_000 });
  await new Promise((r) => setTimeout(r, 3000));

  const navLinks = await page.evaluate(() => {
    const links = document.querySelectorAll('a[href*="/products/"]');
    return Array.from(links)
      .map((a) => ({
        href: a.getAttribute('href'),
        text: a.textContent?.trim()?.substring(0, 50),
      }))
      .filter((l, i, arr) => arr.findIndex((x) => x.href === l.href) === i);
  });

  console.log(`  Found ${navLinks.length} unique category nav links:`);
  for (const link of navLinks.slice(0, 20)) {
    console.log(`    ${link.text.padEnd(30)} ${link.href}`);
  }

  // Step 6: Check if the URL pattern is different
  console.log('\nStep 6: Trying URL GIDs as soft_category_gid with different formats...\n');

  // Maybe the API wants a different URL param name?
  const testGid = 1208101;
  const attempts = [
    `/api/web-slug-configs/data?moduleType=productListEntities&soft_category_gid=${testGid}&limit=5`,
    `/api/web-slug-configs/data?moduleType=productListEntities&categoryGid=${testGid}&limit=5`,
    `/api/web-slug-configs/data?moduleType=productListEntities&category_gid=${testGid}&limit=5`,
    `/api/web-slug-configs/data?moduleType=productListEntities&gid=${testGid}&limit=5`,
    // Try the Spresso slug format
    `/api/web-slug-configs/data?moduleType=productListEntities&slug=fresh_foods&limit=5`,
    `/api/web-slug-configs/data?moduleType=productListEntities&slug=fresh-foods&limit=5`,
    `/api/web-slug-configs/data?moduleType=productListEntities&slug=products/category/${testGid}/fresh_foods&limit=5`,
    // Try the nav path format
    `/api/web-slug-configs/data?moduleType=productListEntities&path=/products/fresh-foods-${testGid}&limit=5`,
    // web-slug-configs with slug
    `/api/web-slug-configs/fresh-foods-${testGid}?moduleType=productListEntities&limit=5`,
  ];

  for (const url of attempts) {
    const result = await page.evaluate(async (apiUrl) => {
      try {
        const r = await fetch(apiUrl);
        if (!r.ok) return { status: r.status, count: 0 };
        const text = await r.text();
        if (text.startsWith('<!DOCTYPE')) return { status: 'HTML', count: 0 };
        const data = JSON.parse(text);
        const items = data?.data?.productListEntities || [];
        return { status: r.status, count: items.length };
      } catch (err) {
        return { status: 'error', count: 0 };
      }
    }, url);

    console.log(`  ${url.substring(0, 100)}  → ${result.status} (${result.count} products)`);
  }

  console.log('\n=== Summary ===');
  console.log('Discovered soft_category_gid mappings:');
  for (const [name, gid] of discoveredGids) {
    console.log(`  ${name}: ${gid}`);
  }

  await browser.close();
  console.log('\n=== Done! ===');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
