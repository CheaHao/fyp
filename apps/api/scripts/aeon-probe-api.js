#!/usr/bin/env node
// ─── AEON API Probe ─────────────────────────────────────────────────────────
//
// Clears DataDome via homepage load, then calls the Spresso API endpoints
// using browser-context fetch() to examine response shapes. Outputs JSON
// samples for each endpoint so we know exactly what fields are available.
//
// Usage:
//   node apps/api/scripts/aeon-probe-api.js
//
// Output:
//   apps/api/scripts/aeon-api-products-sample.json
//   apps/api/scripts/aeon-api-categories-sample.json
// ─────────────────────────────────────────────────────────────────────────────

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.AEON_BASE_URL || 'https://myaeon2go.com';
const OUTPUT_DIR = __dirname;

async function main() {
  console.log('=== AEON API Probe ===\n');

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
  });

  const page = await context.newPage();

  // ── Step 1: Clear DataDome ──────────────────────────────────────────
  console.log('Step 1: Navigating to homepage to clear DataDome...');
  console.log('If CAPTCHA appears, solve it in the browser window.\n');

  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 120_000 });
  await page
    .waitForSelector('a[href*="/products/"]', { timeout: 300_000 })
    .catch(() => console.log('Timeout waiting for product links'));

  console.log('DataDome cleared!\n');

  // ── Step 2: Probe product/ples API ──────────────────────────────────
  console.log('Step 2: Probing /api/product/ples (product listing)...');

  const productsResult = await page.evaluate(async () => {
    const endpoints = [
      // Main product listing — no category filter
      '/api/product/ples?inStockOnly=true&limit=5&serviceType=1&sort=relevance',
      // With category filter
      '/api/product/ples?inStockOnly=true&limit=5&serviceType=1&sort=relevance&soft_category_gid=1208101',
      // With pagination offset
      '/api/product/ples?inStockOnly=true&limit=5&offset=10&serviceType=1&sort=relevance',
      // Larger batch
      '/api/product/ples?inStockOnly=true&limit=60&serviceType=1&sort=relevance&getSmartBrand=true',
    ];

    const results = {};
    for (const ep of endpoints) {
      try {
        const r = await fetch(ep);
        const data = await r.json();
        results[ep] = {
          status: r.status,
          dataKeys: Object.keys(data),
          dataPreview: JSON.stringify(data).substring(0, 5000),
          fullData: data,
        };
      } catch (err) {
        results[ep] = { error: err.message };
      }
    }
    return results;
  });

  console.log('\nProduct API results:');
  for (const [ep, result] of Object.entries(productsResult)) {
    console.log(`\n  ${ep}`);
    if (result.error) {
      console.log(`    ERROR: ${result.error}`);
    } else {
      console.log(`    Status: ${result.status}`);
      console.log(`    Top-level keys: ${result.dataKeys.join(', ')}`);

      // Analyze the response structure
      const data = result.fullData;
      if (data.products && Array.isArray(data.products)) {
        console.log(`    Products count: ${data.products.length}`);
        if (data.products[0]) {
          console.log(`    Product fields: ${Object.keys(data.products[0]).join(', ')}`);
          // Log first product as sample
          console.log(`    Sample product: ${JSON.stringify(data.products[0]).substring(0, 500)}`);
        }
      }
      if (data.data && Array.isArray(data.data)) {
        console.log(`    Data count: ${data.data.length}`);
        if (data.data[0]) {
          console.log(`    Data item fields: ${Object.keys(data.data[0]).join(', ')}`);
          console.log(`    Sample item: ${JSON.stringify(data.data[0]).substring(0, 500)}`);
        }
      }
      if (data.totalCount !== undefined) console.log(`    totalCount: ${data.totalCount}`);
      if (data.total !== undefined) console.log(`    total: ${data.total}`);
      if (data.hasMore !== undefined) console.log(`    hasMore: ${data.hasMore}`);
      if (data.meta) console.log(`    meta: ${JSON.stringify(data.meta).substring(0, 300)}`);
      if (data.pagination)
        console.log(`    pagination: ${JSON.stringify(data.pagination).substring(0, 300)}`);
    }
  }

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'aeon-api-products-sample.json'),
    JSON.stringify(productsResult, null, 2),
  );

  // ── Step 3: Probe web-slug-configs API (categories) ──────────────────
  console.log('\n\nStep 3: Probing /api/web-slug-configs/data (categories)...');

  const categoriesResult = await page.evaluate(async () => {
    const endpoints = [
      '/api/web-slug-configs/data?limit=50&moduleType=productListEntities',
      '/api/web-slug-configs/data?limit=8&sort=listPosition&soft_category_gid=928&moduleType=productListEntities',
      '/api/web-slug-configs/data?limit=8&soft_category_gid=1598&moduleType=productListEntities',
      // Try to discover category list
      '/api/categories',
      '/api/soft-categories',
      '/api/web-slug-configs',
    ];

    const results = {};
    for (const ep of endpoints) {
      try {
        const r = await fetch(ep);
        if (r.ok) {
          const data = await r.json();
          results[ep] = {
            status: r.status,
            dataKeys: Object.keys(data),
            dataPreview: JSON.stringify(data).substring(0, 5000),
            fullData: data,
          };
        } else {
          results[ep] = { status: r.status, error: `HTTP ${r.status}` };
        }
      } catch (err) {
        results[ep] = { error: err.message };
      }
    }
    return results;
  });

  console.log('\nCategory API results:');
  for (const [ep, result] of Object.entries(categoriesResult)) {
    console.log(`\n  ${ep}`);
    if (result.error) {
      console.log(`    ${result.status ? `Status ${result.status} — ` : ''}${result.error}`);
    } else {
      console.log(`    Status: ${result.status}`);
      console.log(`    Top-level keys: ${result.dataKeys.join(', ')}`);
      if (result.fullData && Array.isArray(result.fullData)) {
        console.log(`    Array length: ${result.fullData.length}`);
        if (result.fullData[0]) {
          console.log(`    Item fields: ${Object.keys(result.fullData[0]).join(', ')}`);
        }
      }
      const str = JSON.stringify(result.fullData).substring(0, 500);
      console.log(`    Preview: ${str}`);
    }
  }

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'aeon-api-categories-sample.json'),
    JSON.stringify(categoriesResult, null, 2),
  );

  // ── Step 4: Probe product/ples with all categories ──────────────────
  console.log('\n\nStep 4: Probing product counts per category...');

  const categoryGids = [
    1208101, 8630656, 303964, 6528959, 6758871, 3327670, 8629795, 5839461, 1028696, 6758869,
    10000146,
  ];
  const categoryNames = [
    'fresh_foods',
    'ready_to_eat',
    'bakery',
    'grocery',
    'snacks_confectionery',
    'beverages',
    'household',
    'personal_care',
    'baby_kids',
    'pet_care',
    'chill_frozen',
  ];

  const categoryCounts = await page.evaluate(async (gids) => {
    const results = {};
    for (const gid of gids) {
      try {
        const r = await fetch(
          `/api/product/ples?inStockOnly=true&limit=1&serviceType=1&soft_category_gid=${gid}`,
        );
        const data = await r.json();
        results[gid] = {
          status: r.status,
          totalCount:
            data.totalCount ||
            data.total ||
            data.meta?.total ||
            (data.products || data.data || []).length,
          topKeys: Object.keys(data),
        };
      } catch (err) {
        results[gid] = { error: err.message };
      }
    }
    return results;
  }, categoryGids);

  console.log('\nProduct counts per category:');
  let totalProducts = 0;
  for (let i = 0; i < categoryGids.length; i++) {
    const gid = categoryGids[i];
    const name = categoryNames[i];
    const result = categoryCounts[gid];
    if (result.error) {
      console.log(`  ${name} (${gid}): ERROR — ${result.error}`);
    } else {
      console.log(
        `  ${name} (${gid}): ${result.totalCount} products [keys: ${result.topKeys.join(', ')}]`,
      );
      totalProducts += result.totalCount || 0;
    }
  }
  console.log(`\nEstimated total: ${totalProducts} (with overlap between categories)`);

  // ── Step 5: Full product fetch for one category ─────────────────────
  console.log('\n\nStep 5: Full product schema from fresh_foods (limit=3)...');

  const fullSample = await page.evaluate(async () => {
    try {
      const r = await fetch(
        '/api/product/ples?inStockOnly=true&limit=3&serviceType=1&soft_category_gid=1208101&getSmartBrand=true',
      );
      return await r.json();
    } catch (err) {
      return { error: err.message };
    }
  });

  if (fullSample.error) {
    console.log(`  ERROR: ${fullSample.error}`);
  } else {
    console.log(`  Top-level keys: ${Object.keys(fullSample).join(', ')}`);
    const products = fullSample.products || fullSample.data || [];
    if (products[0]) {
      console.log(`\n  Full product schema (first product):`);
      console.log(JSON.stringify(products[0], null, 2).substring(0, 3000));
    }
  }

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'aeon-api-full-sample.json'),
    JSON.stringify(fullSample, null, 2),
  );

  console.log('\n=== Done! Files saved. ===');
  await browser.close();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
