/**
 * AEON — Category navigation + API interception
 * 
 * Navigate to category pages via force-click (SPA routing) and
 * intercept all API responses to capture product data with pagination.
 */

const { chromium } = require('d:/dev/valuetrack/apps/api/node_modules/playwright');
const path = require('path');
const fs = require('fs');

async function main() {
  const userDataDir = path.join(process.env.TEMP || '/tmp', 'aeon-persistent-profile');

  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    channel: 'chrome',
    args: ['--disable-blink-features=AutomationControlled'],
    viewport: { width: 1366, height: 768 },
    locale: 'en-MY',
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  const page = context.pages()[0] || await context.newPage();

  // Collect API responses
  const apiResponses = [];

  page.on('response', async (resp) => {
    const url = resp.url();
    if (url.includes('/api/') && resp.status() === 200) {
      try {
        const ct = resp.headers()['content-type'] || '';
        if (ct.includes('json')) {
          const body = await resp.json();
          const items = body?.data?.productListEntities || [];
          apiResponses.push({ url, itemCount: items.length, cursor: body?.data?.cursor, body });
          if (items.length > 0) {
            console.log(`  [API] ${url.substring(0, 120)}... → ${items.length} products (cursor: ${body?.data?.cursor?.substring(0, 20)}...)`);
          }
        }
      } catch {}
    }
  });

  // 1. Navigate to homepage
  console.log('=== Step 1: Homepage ===');
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  const html = await page.content();
  if (html.includes('captcha-delivery')) {
    console.log('CAPTCHA detected. Waiting 45s for manual solve...');
    await page.waitForTimeout(45000);
  }

  await page.waitForTimeout(8000);
  console.log(`Homepage API calls captured: ${apiResponses.length}`);

  // Log all homepage API URLs (full params)
  console.log('\nHomepage API URLs:');
  for (const r of apiResponses) {
    const u = new URL(r.url);
    console.log(`  ${u.pathname}?${u.searchParams.toString()} → ${r.itemCount} items`);
  }

  // 2. Try SPA navigation to a category using force-click
  console.log('\n=== Step 2: Force-click category link ===');
  apiResponses.length = 0; // clear

  // Pick a category with many products (Grocery is usually the biggest)
  const categoryPaths = [
    '/products/category/6236298/vegetable',
    '/products/category/7644592/fruits',
    '/products/category/1208101/fresh_foods',
  ];

  for (const catPath of categoryPaths) {
    console.log(`\nForce-clicking: ${catPath}`);
    apiResponses.length = 0;
    try {
      await page.locator(`a[href="${catPath}"]`).first().click({ force: true, timeout: 5000 });
      await page.waitForTimeout(8000);
      console.log(`  Current URL: ${page.url()}`);
      console.log(`  API calls captured: ${apiResponses.length}`);
      
      for (const r of apiResponses) {
        const u = new URL(r.url);
        console.log(`    ${u.pathname}?${u.searchParams.toString()} → ${r.itemCount} items`);
      }

      if (apiResponses.some(r => r.itemCount > 0)) {
        break; // Got product data!
      }
    } catch (e) {
      console.log(`  Error: ${e.message.split('\n')[0]}`);
    }
  }

  // 3. Try direct page.goto() to a category after SPA is loaded
  console.log('\n=== Step 3: Direct page.goto to category ===');
  apiResponses.length = 0;
  try {
    await page.goto('https://myaeon2go.com/products/category/6236298/vegetable', {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await page.waitForTimeout(8000);
    console.log(`Current URL: ${page.url()}`);
    console.log(`API calls captured: ${apiResponses.length}`);
    for (const r of apiResponses) {
      const u = new URL(r.url);
      console.log(`  ${u.pathname}?${u.searchParams.toString()} → ${r.itemCount} items`);
    }
  } catch (e) {
    console.log(`Error: ${e.message.split('\n')[0]}`);
  }

  // 4. Try a soft category (highlight)
  console.log('\n=== Step 4: Direct goto soft category (highlight) ===');
  apiResponses.length = 0;
  try {
    await page.goto('https://myaeon2go.com/products/highlight/4/best-sellers', {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await page.waitForTimeout(8000);
    console.log(`Current URL: ${page.url()}`);
    console.log(`API calls captured: ${apiResponses.length}`);
    for (const r of apiResponses) {
      const u = new URL(r.url);
      console.log(`  ${u.pathname}?${u.searchParams.toString()} → ${r.itemCount} items`);
    }
  } catch (e) {
    console.log(`Error: ${e.message.split('\n')[0]}`);
  }

  // 5. Examine the page for scroll/pagination  
  console.log('\n=== Step 5: Scroll to load more products ===');
  apiResponses.length = 0;

  // Go back to homepage and try scrolling
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(5000);
  apiResponses.length = 0; // clear homepage calls

  // Scroll down to trigger lazy loading
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.scrollBy(0, 800));
    await page.waitForTimeout(2000);
  }
  console.log(`API calls from scrolling: ${apiResponses.length}`);
  for (const r of apiResponses) {
    const u = new URL(r.url);
    console.log(`  ${u.pathname}?${u.searchParams.toString()} → ${r.itemCount} items`);
  }

  // 6. Summary of all unique API URL patterns
  console.log('\n\n========== FULL URL PATTERN ANALYSIS ==========');
  // Collect ALL homepage API call params
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'domcontentloaded', timeout: 30000 });
  apiResponses.length = 0;
  await page.waitForTimeout(15000);
  
  console.log(`\nAll API calls from fresh homepage load:`);
  for (const r of apiResponses) {
    const u = new URL(r.url);
    const params = {};
    for (const [k, v] of u.searchParams) params[k] = v;
    console.log(`\n  Endpoint: ${u.pathname}`);
    console.log(`  Params: ${JSON.stringify(params)}`);
    console.log(`  Items: ${r.itemCount}, Cursor: ${r.cursor}`);
  }

  await context.close();
  console.log('\nDone.');
}

main().catch(console.error);
