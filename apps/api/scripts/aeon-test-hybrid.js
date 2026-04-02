#!/usr/bin/env node
// ─── AEON Hybrid Adapter Test ─────────────────────────────────────────────
//
// Exercises the hybrid Playwright + API strategy end-to-end:
//   1. Launch Chromium with stealth patches
//   2. Navigate to homepage to clear DataDome
//   3. Call /api/web-slug-configs/data via page.evaluate(fetch())
//   4. Map products and report totals
//
// Usage:
//   node apps/api/scripts/aeon-test-hybrid.js
// ─────────────────────────────────────────────────────────────────────────────

const { chromium } = require('playwright');

const BASE_URL = process.env.AEON_BASE_URL || 'https://myaeon2go.com';
const PAGE_SIZE = 500;

const CATEGORIES = [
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

async function main() {
  console.log('=== AEON Hybrid Adapter Test ===\n');
  const startTime = Date.now();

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

  // Stealth patches
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    const win = globalThis;
    win.chrome = {
      runtime: { id: undefined, connect: () => {}, sendMessage: () => {} },
      loadTimes: () => ({}),
      csi: () => ({}),
    };
    Object.defineProperty(navigator, 'plugins', {
      get: () => [
        { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer', description: '' },
        {
          name: 'Chrome PDF Viewer',
          filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai',
          description: '',
        },
      ],
    });
    Object.defineProperty(navigator, 'languages', { get: () => ['en-MY', 'en', 'ms'] });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
  });

  const page = await context.newPage();

  // Step 1: Clear DataDome
  console.log('Step 1: Homepage warm-up to clear DataDome...');
  console.log('If CAPTCHA appears, solve it in the browser window.\n');

  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.mouse.move(400 + Math.random() * 200, 300 + Math.random() * 200);
  await new Promise((r) => setTimeout(r, 2000));
  await page.evaluate(() => window.scrollBy(0, 300));
  await new Promise((r) => setTimeout(r, 1500));

  // Wait for homepage to fully load (product links appear)
  await page
    .waitForSelector('a[href*="/products/"]', { timeout: 300_000 })
    .catch(() => console.log('  Warning: Timed out waiting for product links'));

  const productLinks = await page.evaluate(
    () => document.querySelectorAll('a[href*="/products/"]').length,
  );
  console.log(`  Homepage loaded, product links found: ${productLinks}`);

  // Check for blocking
  const blocked = await page.evaluate(() => {
    const body = document.body?.innerText || '';
    const captcha = !!document.querySelector('iframe[src*="captcha-delivery"]');
    return captcha || body.toLowerCase().includes('verification required');
  });

  if (blocked) {
    console.log('\n  ❌ DataDome CAPTCHA is blocking. Solve it in the browser, then re-run.');
    await new Promise((r) => setTimeout(r, 60_000)); // Give user time to solve
    await browser.close();
    return;
  }

  console.log('  ✅ DataDome cleared!\n');
  await new Promise((r) => setTimeout(r, 3000));

  // Step 2: Fetch products — try bulk first, then per-category
  console.log('Step 2: Bulk-fetching products (no category filter)...\n');

  let totalApiCalls = 0;
  const allProducts = new Map();

  // Bulk fetch — no category, large limit
  for (const limit of [5000, 10000]) {
    const result = await page.evaluate(async (lim) => {
      try {
        const r = await fetch(
          `/api/web-slug-configs/data?moduleType=productListEntities&limit=${lim}`,
        );
        if (!r.ok) return { error: `HTTP ${r.status}`, items: [] };
        const text = await r.text();
        if (text.startsWith('<!DOCTYPE')) return { error: 'HTML', items: [] };
        const data = JSON.parse(text);
        const entities = data?.data?.productListEntities || [];
        return {
          items: entities.map((e) => ({
            type: e.type,
            gid: e.variant?.gid,
            name: e.variant?.nameText,
            brand: e.variant?.brandingText,
            size: e.variant?.extendedInfoText,
            price: e.variant?.price,
            standardPrice: e.variant?.standardPrice,
            sku: e.variant?.sku || e.variant?.externalIds?.[0]?.value,
            upc: e.variant?.upc,
            slug: e.variant?.slug,
            image: e.variant?.images?.[0]?.original,
            categories: e.variant?.product?.categories
              ?.map((c) => c.name)
              .filter((n) => n && n !== 'ALL'),
          })),
          error: null,
        };
      } catch (err) {
        return { error: err.message || String(err), items: [] };
      }
    }, limit);
    totalApiCalls++;

    if (result.error) {
      console.log(`  Bulk limit=${limit}: ❌ ${result.error}`);
      continue;
    }

    console.log(`  Bulk limit=${limit}: ${result.items.length} products returned`);

    for (const item of result.items) {
      if (item.type !== 0 || !item.gid) continue;
      const sku = item.sku || String(item.gid);
      if (!allProducts.has(sku)) {
        allProducts.set(sku, item);
      }
    }

    console.log(`  After dedup: ${allProducts.size} unique products`);

    // If we got fewer than limit, we have all products
    if (result.items.length < limit) {
      console.log('  ✅ Got fewer than limit — all products fetched!');
      break;
    }
  }

  // If bulk didn't get enough, supplement with per-category
  const categoryResults = [];
  if (allProducts.size < 3000) {
    console.log(`\n  Bulk only got ${allProducts.size}, supplementing with per-category...\n`);

    for (const category of CATEGORIES) {
      const url =
        `/api/web-slug-configs/data?moduleType=productListEntities` +
        `&categoryGid=${category.gid}&limit=${PAGE_SIZE}`;

      const result = await page.evaluate(async (apiUrl) => {
        try {
          const r = await fetch(apiUrl);
          if (!r.ok) return { error: `HTTP ${r.status}`, items: [] };
          const text = await r.text();
          if (text.startsWith('<!DOCTYPE')) return { error: 'HTML', items: [] };
          const data = JSON.parse(text);
          const entities = data?.data?.productListEntities || [];
          return {
            items: entities.map((e) => ({
              type: e.type,
              gid: e.variant?.gid,
              name: e.variant?.nameText,
              brand: e.variant?.brandingText,
              size: e.variant?.extendedInfoText,
              price: e.variant?.price,
              sku: e.variant?.sku || e.variant?.externalIds?.[0]?.value,
              upc: e.variant?.upc,
            })),
            error: null,
          };
        } catch (err) {
          return { error: err.message || String(err), items: [] };
        }
      }, url);
      totalApiCalls++;

      let newCount = 0;
      if (!result.error) {
        for (const item of result.items) {
          if (item.type !== 0 || !item.gid) continue;
          const sku = item.sku || String(item.gid);
          if (!allProducts.has(sku)) {
            allProducts.set(sku, item);
            newCount++;
          }
        }
      }

      const status = result.error
        ? `❌ ${result.error}`
        : `${result.items.length} fetched, ${newCount} new`;
      categoryResults.push({ slug: category.slug, status, newCount });
      console.log(`  [${category.slug}] (gid=${category.gid}): ${status}`);

      await new Promise((r) => setTimeout(r, 1000 + Math.random() * 500));
    }
  }

  // Step 3: Summary
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n=== Results ===`);
  console.log(`Total unique products: ${allProducts.size}`);
  console.log(`Total API calls: ${totalApiCalls}`);
  console.log(`Elapsed: ${elapsed}s\n`);

  console.log('\nCategory breakdown:');
  for (const cr of categoryResults) {
    console.log(`  ${cr.slug.padEnd(25)} ${cr.status}`);
  }

  // Show a few sample products
  console.log('\nSample products (first 5):');
  let i = 0;
  for (const [sku, p] of allProducts) {
    if (i >= 5) break;
    console.log(`  ${sku}: ${p.name} ${p.size || ''} — RM${p.price} [${p.brand || 'no brand'}]`);
    i++;
  }

  await browser.close();
  console.log('\n=== Done! ===');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
