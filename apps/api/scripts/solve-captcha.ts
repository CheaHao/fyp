/**
 * AEON CAPTCHA Solver — opens a visible Chromium window so you can manually
 * solve the DataDome CAPTCHA, then saves cookies for the Docker worker.
 *
 * Usage (from repo root):
 *   cd apps/api
 *   npx tsx src/solve-captcha.ts
 *
 * After the CAPTCHA is solved, cookies are copied into the Docker worker
 * container so the next AEON scrape reuses them.
 */
import { chromium } from 'playwright';
import * as path from 'path';
import { execSync } from 'child_process';

const AEON_URL = 'https://myaeon2go.com';

async function main() {
  console.log('Launching visible Chromium browser...');
  console.log(`Navigating to: ${AEON_URL}`);
  console.log('Solve the CAPTCHA if one appears, then wait for the homepage to load.\n');

  const browser = await chromium.launch({
    headless: false,
    args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'],
  });

  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
  });

  // Stealth patches matching the worker
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    (window as any).chrome = { runtime: {}, loadTimes: () => {}, csi: () => {} };
    Object.defineProperty(navigator, 'plugins', {
      get: () => [
        { name: 'Chrome PDF Plugin' },
        { name: 'Chrome PDF Viewer' },
        { name: 'Native Client' },
      ],
    });
    Object.defineProperty(navigator, 'languages', {
      get: () => ['en-MY', 'en', 'ms'],
    });
  });

  const page = await context.newPage();
  await page.goto(AEON_URL, { waitUntil: 'commit', timeout: 60_000 });

  console.log('Waiting for CAPTCHA to be solved (looking for product links on homepage)...');
  console.log('If no CAPTCHA appears, the page will be detected automatically.\n');

  // Wait up to 5 minutes for the user to solve the CAPTCHA
  try {
    await page.waitForSelector('a[href*="/products/"]', { timeout: 300_000 });
    console.log('✓ Homepage loaded successfully! Saving cookies...\n');
  } catch {
    console.log('⚠ Timed out waiting for homepage. Saving whatever cookies exist...\n');
  }

  // Save storage state to a local temp file
  const localPath = path.join(__dirname, '..', 'aeon-storage-state.json');
  await context.storageState({ path: localPath });
  console.log(`Cookies saved to: ${localPath}`);

  // Copy into the Docker volume
  try {
    execSync(
      `docker cp "${localPath}" valuetrack-worker:/app/browser-data/aeon-storage-state.json`,
    );
    console.log('✓ Cookies copied into Docker worker container.');
    console.log('\nYou can now trigger the AEON scrape:');
    console.log('  POST http://localhost:3000/api/v1/ingestion/trigger');
    console.log('  Body: {"supermarketId":"872ac28c-035b-4e62-91b6-1be41cecb2c9"}');
  } catch {
    console.log(
      '\n⚠ Could not copy to Docker container. Copy manually:',
    );
    console.log(
      `  docker cp "${localPath}" valuetrack-worker:/app/browser-data/aeon-storage-state.json`,
    );
  }

  await browser.close();
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
