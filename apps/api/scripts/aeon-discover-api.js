#!/usr/bin/env node
// ─── AEON API Discovery Script ──────────────────────────────────────────────
//
// Launches a headed Chromium browser, navigates to myaeon2go.com, and
// captures ALL XHR/fetch requests the Spresso SPA makes when browsing
// categories and clicking "LOAD MORE". This reveals the backend API
// endpoints, headers, and payload shapes that the SPA uses internally.
//
// Prerequisites:
//   - Run from your LOCAL machine (not the flagged server IP)
//   - Playwright must be installed: npx playwright install chromium
//
// Usage:
//   node apps/api/scripts/aeon-discover-api.js
//
// Output:
//   apps/api/scripts/aeon-api-capture.json — all captured API requests
//   apps/api/aeon-storage-state.json       — session cookies for worker reuse
//
// After running, examine aeon-api-capture.json to identify:
//   1. Product listing API endpoint (URL pattern, method, headers)
//   2. Pagination mechanism (offset, cursor, page)
//   3. Whether DataDome cookies are required on API requests
//   4. Response shape (product fields, pricing, images)
// ─────────────────────────────────────────────────────────────────────────────

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.AEON_BASE_URL || 'https://myaeon2go.com';
const CAPTURE_FILE = path.join(__dirname, 'aeon-api-capture.json');
const STORAGE_STATE_FILE = path.join(__dirname, '..', 'aeon-storage-state.json');

// Category to test with (fresh_foods has many products)
const TEST_CATEGORY = '/products/category/1208101/fresh_foods';

async function main() {
  console.log('=== AEON API Discovery Script ===');
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Capture file: ${CAPTURE_FILE}`);
  console.log();

  const browser = await chromium.launch({
    headless: false, // Must be visible so you can solve CAPTCHA
    args: ['--disable-blink-features=AutomationControlled'],
  });

  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
    locale: 'en-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
  });

  // Remove webdriver flag
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
  });

  const page = await context.newPage();

  // ── Network capture ──────────────────────────────────────────────────
  const captured = [];
  const ignoredExtensions = [
    '.js',
    '.css',
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.svg',
    '.woff',
    '.woff2',
    '.ttf',
    '.ico',
    '.webp',
  ];
  const ignoredHosts = [
    'datadome.co',
    'google-analytics.com',
    'googletagmanager.com',
    'facebook.net',
    'doubleclick.net',
    'analytics',
    'sentry.io',
  ];

  page.on('response', async (response) => {
    const request = response.request();
    const url = request.url();
    const resourceType = request.resourceType();

    // Only capture XHR/fetch (API calls)
    if (resourceType !== 'xhr' && resourceType !== 'fetch') return;

    // Skip static assets and tracking
    const urlLower = url.toLowerCase();
    if (ignoredExtensions.some((ext) => urlLower.includes(ext))) return;
    if (ignoredHosts.some((host) => urlLower.includes(host))) return;

    let responseBody = null;
    try {
      const contentType = response.headers()['content-type'] || '';
      if (contentType.includes('json')) {
        responseBody = await response.json().catch(() => null);
      }
    } catch {}

    const entry = {
      timestamp: new Date().toISOString(),
      url,
      method: request.method(),
      resourceType,
      status: response.status(),
      requestHeaders: request.headers(),
      requestPostData: request.postData() || null,
      responseHeaders: response.headers(),
      responseBodyPreview: responseBody ? JSON.stringify(responseBody).substring(0, 5000) : null,
      responseBodyFull: responseBody,
    };

    captured.push(entry);

    // Log interesting API calls to console
    const shortUrl = url.length > 120 ? url.substring(0, 120) + '...' : url;
    const hasProducts =
      responseBody &&
      (JSON.stringify(responseBody).includes('"price"') ||
        JSON.stringify(responseBody).includes('"products"') ||
        JSON.stringify(responseBody).includes('"items"') ||
        JSON.stringify(responseBody).includes('"gid"'));

    console.log(
      `${hasProducts ? '★' : ' '} ${request.method()} ${response.status()} ${shortUrl}` +
        (responseBody ? ` [${JSON.stringify(responseBody).length} bytes]` : ''),
    );
  });

  // ── Step 1: Navigate to homepage ─────────────────────────────────────
  console.log('\n--- Step 1: Navigating to homepage ---');
  console.log('If you see a CAPTCHA, solve it manually in the browser window.');
  console.log('The script will wait for you.\n');

  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 120_000 });

  // Wait for either product links or user to solve CAPTCHA
  console.log('Waiting for homepage content (solve CAPTCHA if needed)...');
  await page.waitForSelector('a[href*="/products/"]', { timeout: 300_000 }).catch(() => {
    console.log('Timeout waiting for product links — check the browser window.');
  });

  // Save cookies after homepage (DataDome should be cleared)
  await context.storageState({ path: STORAGE_STATE_FILE });
  console.log(`\nSession cookies saved to: ${STORAGE_STATE_FILE}`);

  // ── Step 2: Navigate to test category ────────────────────────────────
  const categoryUrl = `${BASE_URL}${TEST_CATEGORY}`;
  console.log(`\n--- Step 2: Navigating to category: ${categoryUrl} ---`);

  await page.goto(categoryUrl, { waitUntil: 'networkidle', timeout: 60_000 });
  await page.waitForSelector('a[href*="/product/"]', { timeout: 30_000 }).catch(() => {
    console.log('No product links found — check browser window.');
  });

  // ── Step 3: Click "LOAD MORE" a few times ────────────────────────────
  console.log('\n--- Step 3: Clicking LOAD MORE (up to 3 times) ---');
  console.log('Watch for ★ markers — those are likely product API calls.\n');

  for (let i = 0; i < 3; i++) {
    const btn = page.getByRole('button', { name: /load more/i });
    const isVisible = await btn.isVisible().catch(() => false);
    if (!isVisible) {
      console.log('No more LOAD MORE button visible.');
      break;
    }

    console.log(`Clicking LOAD MORE #${i + 1}...`);
    await btn.click();
    await page.waitForLoadState('networkidle').catch(() => {});
    await new Promise((r) => setTimeout(r, 3000));
  }

  // ── Step 4: Save all captured requests ───────────────────────────────
  console.log(`\n--- Step 4: Saving ${captured.length} captured API requests ---`);

  fs.writeFileSync(CAPTURE_FILE, JSON.stringify(captured, null, 2));
  console.log(`Saved to: ${CAPTURE_FILE}`);

  // ── Summary ──────────────────────────────────────────────────────────
  console.log('\n=== Summary ===');
  console.log(`Total API requests captured: ${captured.length}`);

  // Group by URL pattern
  const urlPatterns = new Map();
  for (const entry of captured) {
    try {
      const u = new URL(entry.url);
      const key = `${entry.method} ${u.origin}${u.pathname}`;
      if (!urlPatterns.has(key)) urlPatterns.set(key, []);
      urlPatterns.get(key).push(entry);
    } catch {}
  }

  console.log('\nUnique API endpoints:');
  for (const [pattern, entries] of urlPatterns) {
    console.log(`  ${pattern} (${entries.length} calls)`);
  }

  // Highlight product-related endpoints
  console.log('\nLikely product data endpoints (contain "product", "catalog", "item", "price"):');
  for (const [pattern, entries] of urlPatterns) {
    const patternLower = pattern.toLowerCase();
    if (
      patternLower.includes('product') ||
      patternLower.includes('catalog') ||
      patternLower.includes('item') ||
      patternLower.includes('price') ||
      patternLower.includes('category')
    ) {
      const sample = entries[0];
      console.log(`  ★ ${pattern}`);
      console.log(`    Status: ${sample.status}`);
      console.log(`    Request headers: ${Object.keys(sample.requestHeaders).join(', ')}`);
      if (sample.requestPostData) {
        console.log(`    POST body: ${sample.requestPostData.substring(0, 300)}`);
      }
      if (sample.responseBodyPreview) {
        console.log(`    Response preview: ${sample.responseBodyPreview.substring(0, 500)}`);
      }
    }
  }

  console.log('\n--- Done! ---');
  console.log('Review the capture file for full request/response details.');
  console.log('Session cookies have been saved for the worker to reuse.');
  console.log(
    '\nPress Ctrl+C to close the browser, or browse more pages to capture additional requests.',
  );

  // Keep browser open for manual exploration
  await new Promise(() => {});
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
