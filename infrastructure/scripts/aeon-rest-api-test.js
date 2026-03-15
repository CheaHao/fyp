/**
 * AEON — REST API data extraction via Playwright
 *
 * The site uses REST API endpoints:
 *   /api/web-slug-configs/data?soft_category_gid={id}&limit={n}&moduleType=productListEntities
 *   /api/product/ples?limit=200&inStockOnly=true
 *
 * These work from within the browser after DataDome is resolved.
 */

const { chromium } = require('d:/dev/valuetrack/apps/api/node_modules/playwright');
const path = require('path');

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

  const page = context.pages()[0] || (await context.newPage());

  // Navigate to homepage first
  console.log('--- Navigate to homepage ---');
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'domcontentloaded', timeout: 60000 });

  await page.waitForTimeout(3000);
  const html = await page.content();
  if (html.includes('captcha-delivery')) {
    console.log('CAPTCHA detected. Waiting 30s for manual solve...');
    await page.waitForTimeout(30000);
  }

  console.log('Homepage loaded:', page.url());
  await page.waitForTimeout(3000);

  // === Test 1: Fetch /api/web-slug-configs/data ===
  console.log('\n\n========== Test 1: /api/web-slug-configs/data ==========');
  try {
    // Use soft_category_gid=8412982 which is "all" from the sitemap
    const result = await page.evaluate(async () => {
      const r = await fetch(
        '/api/web-slug-configs/data?soft_category_gid=8412982&limit=5&moduleType=productListEntities',
      );
      const data = await r.json();
      return { status: r.status, data };
    });
    console.log('Status:', result.status);
    console.log('Response keys:', Object.keys(result.data));
    console.log('Data keys:', Object.keys(result.data.data || {}));

    if (result.data?.data?.productListEntities) {
      const items = result.data.data.productListEntities;
      console.log(`Products: ${items.length}`);
      if (items[0]) {
        console.log('\nFirst product (ALL fields):');
        console.log(JSON.stringify(items[0], null, 2).slice(0, 3000));
      }
    } else {
      console.log('Full response:', JSON.stringify(result.data, null, 2).slice(0, 2000));
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  // === Test 2: Fetch /api/product/ples ===
  console.log('\n\n========== Test 2: /api/product/ples ==========');
  try {
    const result = await page.evaluate(async () => {
      const r = await fetch('/api/product/ples?inStockOnly=true&limit=5');
      const data = await r.json();
      return { status: r.status, data };
    });
    console.log('Status:', result.status);
    console.log('Response keys:', Object.keys(result.data));

    if (result.data?.data) {
      console.log('Data keys:', Object.keys(result.data.data));
      const items =
        result.data.data.productListEntities || result.data.data.items || result.data.data;
      if (Array.isArray(items)) {
        console.log(`Items: ${items.length}`);
        if (items[0]) {
          console.log('\nFirst item (ALL fields):');
          console.log(JSON.stringify(items[0], null, 2).slice(0, 3000));
        }
      } else {
        console.log('Data:', JSON.stringify(result.data.data, null, 2).slice(0, 2000));
      }
    } else {
      console.log('Full response:', JSON.stringify(result.data, null, 2).slice(0, 2000));
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  // === Test 3: Try category-based API with different soft category GIDs ===
  console.log('\n\n========== Test 3: Category GIDs ==========');
  const testGids = [
    { gid: 6528959, name: 'grocery' },
    { gid: 6758871, name: 'snacks' },
    { gid: 4995043, name: 'beverage' },
  ];

  for (const { gid, name } of testGids) {
    try {
      const result = await page.evaluate(async (g) => {
        const r = await fetch(
          `/api/web-slug-configs/data?soft_category_gid=${g}&limit=3&moduleType=productListEntities`,
        );
        return { status: r.status, data: await r.json() };
      }, gid);

      const items = result.data?.data?.productListEntities || [];
      console.log(`\n${name} (GID ${gid}): ${result.status} — ${items.length} items`);
      if (items[0]) {
        console.log(`  Sample: ${items[0].nameText} — RM${items[0].price}`);
      }
    } catch (e) {
      console.log(`${name}: Error — ${e.message}`);
    }
  }

  // === Test 4: Test pagination ===
  console.log('\n\n========== Test 4: Pagination ==========');
  try {
    // Check if offset/skip works
    const result = await page.evaluate(async () => {
      // Try with offset/skip parameter
      const urls = [
        '/api/web-slug-configs/data?soft_category_gid=6528959&limit=3&offset=0&moduleType=productListEntities',
        '/api/web-slug-configs/data?soft_category_gid=6528959&limit=3&offset=3&moduleType=productListEntities',
        '/api/web-slug-configs/data?soft_category_gid=6528959&limit=3&skip=0&moduleType=productListEntities',
        '/api/web-slug-configs/data?soft_category_gid=6528959&limit=3&skip=3&moduleType=productListEntities',
        '/api/web-slug-configs/data?soft_category_gid=6528959&limit=3&page=1&moduleType=productListEntities',
        '/api/web-slug-configs/data?soft_category_gid=6528959&limit=3&page=2&moduleType=productListEntities',
      ];

      const results = [];
      for (const url of urls) {
        const r = await fetch(url);
        const data = await r.json();
        const items = data?.data?.productListEntities || [];
        results.push({
          url: url.split('?')[1],
          status: r.status,
          count: items.length,
          firstItem: items[0]?.nameText || 'none',
          firstGid: items[0]?.gid || 'none',
        });
      }
      return results;
    });

    for (const r of result) {
      console.log(`${r.url}`);
      console.log(
        `  → ${r.status} — ${r.count} items — first: ${r.firstItem} (GID: ${r.firstGid})`,
      );
    }
  } catch (e) {
    console.log('Pagination error:', e.message);
  }

  // === Test 5: Large limit to see how many products we can get ===
  console.log('\n\n========== Test 5: Large limit ==========');
  try {
    const result = await page.evaluate(async () => {
      const r = await fetch(
        '/api/web-slug-configs/data?soft_category_gid=6528959&limit=200&moduleType=productListEntities',
      );
      const data = await r.json();
      const items = data?.data?.productListEntities || [];
      return {
        status: r.status,
        count: items.length,
        totalInResponse: data?.data?.total || data?.data?.totalCount || 'unknown',
        responseKeys: Object.keys(data?.data || {}),
        first: items[0] ? { name: items[0].nameText, gid: items[0].gid } : null,
        last: items[items.length - 1]
          ? { name: items[items.length - 1].nameText, gid: items[items.length - 1].gid }
          : null,
      };
    });
    console.log('Result:', JSON.stringify(result, null, 2));
  } catch (e) {
    console.log('Error:', e.message);
  }

  // === Test 6: Check for category list API ===
  console.log('\n\n========== Test 6: Category list API ==========');
  try {
    const result = await page.evaluate(async () => {
      const urls = [
        '/api/categories',
        '/api/category',
        '/api/product/categories',
        '/api/nav',
        '/api/navigation',
      ];
      const results = [];
      for (const url of urls) {
        try {
          const r = await fetch(url);
          const text = await r.text();
          results.push({ url, status: r.status, length: text.length, preview: text.slice(0, 300) });
        } catch (e) {
          results.push({ url, error: e.message });
        }
      }
      return results;
    });
    for (const r of result) {
      console.log(`${r.url}: ${r.status || r.error} (${r.length || 0} bytes)`);
      if (r.status === 200 && r.preview) console.log(`  ${r.preview}`);
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  await context.close();
  console.log('\nDone.');
}

main().catch(console.error);
