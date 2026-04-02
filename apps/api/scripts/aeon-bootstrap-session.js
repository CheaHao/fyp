#!/usr/bin/env node
// ─── AEON Session Bootstrap ─────────────────────────────────────────────────
//
// Opens a headed browser, navigates to myaeon2go.com, and waits for you to
// solve the DataDome CAPTCHA manually. Once the page loads normally, saves
// the session cookies (including DataDome tokens) so the Docker worker can
// reuse them for automated scraping.
//
// This is a one-time setup step needed when:
//   1. The server IP is flagged by DataDome
//   2. The worker's saved cookies have expired (>2 hours)
//   3. First-time setup on a new environment
//
// Prerequisites:
//   - Run from your LOCAL machine (not the flagged server IP)
//   - Playwright must be installed: npx playwright install chromium
//
// Usage:
//   node apps/api/scripts/aeon-bootstrap-session.js [--output <path>]
//
// Output:
//   apps/api/aeon-storage-state.json (default)
//   Copy this file to the Docker worker volume at:
//     /app/browser-data/aeon-storage-state.json
//
// Docker copy example:
//   docker cp apps/api/aeon-storage-state.json valuetrack-worker:/app/browser-data/
// ─────────────────────────────────────────────────────────────────────────────

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.AEON_BASE_URL || 'https://myaeon2go.com';
const outputArg = process.argv.indexOf('--output');
const OUTPUT_PATH =
  outputArg !== -1 && process.argv[outputArg + 1]
    ? process.argv[outputArg + 1]
    : path.join(__dirname, '..', 'aeon-storage-state.json');

async function main() {
  console.log('=== AEON Session Bootstrap ===');
  console.log(`Target: ${BASE_URL}`);
  console.log(`Output: ${OUTPUT_PATH}`);
  console.log();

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

  console.log('Opening myaeon2go.com...');
  console.log('If you see a CAPTCHA, solve it in the browser window.');
  console.log();

  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 120_000 });

  // Poll for successful page load (product links visible = DataDome cleared)
  console.log('Waiting for DataDome to clear (looking for product links)...');

  let attempts = 0;
  const maxAttempts = 60; // 5 minutes
  let success = false;

  while (attempts < maxAttempts) {
    const hasProducts = await page
      .locator('a[href*="/products/"]')
      .count()
      .catch(() => 0);

    if (hasProducts > 0) {
      success = true;
      break;
    }

    // Check if CAPTCHA is present
    const hasCaptcha = await page
      .evaluate(() => {
        const doc = document;
        return (
          !!doc.querySelector('iframe[src*="captcha-delivery"]') ||
          (doc.body?.innerText || '').includes('Verification Required')
        );
      })
      .catch(() => false);

    if (hasCaptcha && attempts % 10 === 0) {
      console.log(
        `  CAPTCHA detected — please solve it in the browser window (attempt ${attempts + 1}/${maxAttempts})`,
      );
    }

    await new Promise((r) => setTimeout(r, 5000));
    attempts++;
  }

  if (!success) {
    console.error('\nTimeout: Could not verify DataDome was cleared.');
    console.error('Try solving the CAPTCHA and running the script again.');
    await browser.close();
    process.exit(1);
  }

  // Navigate to a category page to prime the session further
  console.log('\nDataDome cleared! Priming session with category navigation...');
  await page
    .goto(`${BASE_URL}/products/category/1208101/fresh_foods`, {
      waitUntil: 'networkidle',
      timeout: 45_000,
    })
    .catch(() => {});

  await new Promise((r) => setTimeout(r, 3000));

  // Save session state
  await context.storageState({ path: OUTPUT_PATH });

  console.log(`\n✓ Session cookies saved to: ${OUTPUT_PATH}`);
  console.log();
  console.log('Next steps:');
  console.log('  1. Copy to Docker worker:');
  console.log(
    `     docker cp ${OUTPUT_PATH} valuetrack-worker:/app/browser-data/aeon-storage-state.json`,
  );
  console.log('  2. Or for local development, the file is already in the right place.');
  console.log('  3. Trigger an ingestion job to test.');
  console.log();

  // Show saved cookies for reference
  const state = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf-8'));
  const ddCookies = state.cookies?.filter((c) => c.name === 'datadome' || c.name.startsWith('dd_'));
  if (ddCookies?.length > 0) {
    console.log(`DataDome cookies found: ${ddCookies.map((c) => c.name).join(', ')}`);
    const maxExpiry = Math.max(...ddCookies.map((c) => c.expires || 0));
    if (maxExpiry > 0) {
      const expiresIn = Math.round((maxExpiry * 1000 - Date.now()) / 60000);
      console.log(`Earliest expiry: ~${expiresIn} minutes from now`);
    }
  }

  await browser.close();
  console.log('\nDone!');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
