/**
 * AEON — Try with real Chrome channel and user-data-dir for persistent cookies
 */

const { chromium } = require('d:/dev/valuetrack/apps/api/node_modules/playwright');
const path = require('path');

async function main() {
  const userDataDir = path.join(process.env.TEMP || '/tmp', 'aeon-persistent-profile');
  console.log('Launching with persistent profile:', userDataDir);

  // Use launchPersistentContext — this is closer to a real browser
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    channel: 'chrome', // Use real Chrome if available
    args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'],
    viewport: { width: 1366, height: 768 },
    locale: 'en-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    delete navigator.__proto__.webdriver;
  });

  const page = context.pages()[0] || (await context.newPage());

  // Collect GraphQL calls
  const graphqlCalls = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/graphql')) {
      try {
        const parsed = JSON.parse(req.postData());
        graphqlCalls.push(parsed);
        console.log(`\n>>> GraphQL: ${parsed.operationName || 'unnamed'}`);
      } catch {}
    }
  });

  page.on('response', async (resp) => {
    if (resp.url().includes('/api/graphql') && resp.status() === 200) {
      try {
        const body = await resp.json();
        const keys = Object.keys(body.data || {});
        console.log(`\n<<< GraphQL OK: ${keys.join(', ')}`);
        // Get first product
        for (const key of keys) {
          const items = body.data[key]?.productListEntities || body.data[key]?.items || [];
          if (items.length) {
            console.log(`  Items: ${items.length}`);
            const first = items[0];
            console.log(`  Sample: ${first.nameText || first.name} — RM${first.price}`);
          }
        }
      } catch {}
    }
  });

  console.log('\n--- Navigating to homepage ---');
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
  console.log('URL:', page.url());

  // Check for captcha
  await page.waitForTimeout(5000);
  const html = await page.content();
  const hasCaptcha = html.includes('captcha-delivery') || html.includes('geo.captcha-delivery');

  if (hasCaptcha) {
    console.log('\nCAPTCHA detected. Waiting 45 seconds for you to solve it manually...');
    await page.waitForTimeout(45000);
  }

  // Check again
  const html2 = await page.content();
  const stillCaptcha = html2.includes('captcha-delivery');
  console.log('Still has captcha:', stillCaptcha);

  if (!stillCaptcha) {
    console.log('\n--- Navigating to category ---');
    await page.goto('https://www.myaeon2go.com/products/category/6528959/grocery', {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    console.log('URL:', page.url());
    await page.waitForTimeout(10000);

    // Try to count products
    const productCount = await page.evaluate(
      () =>
        document.querySelectorAll('[class*="product"], [class*="variant"], [class*="Item"]').length,
    );
    console.log('Product elements:', productCount);

    // See if there are any visible product names/prices
    const visibleProducts = await page.evaluate(() => {
      const results = [];
      // Try various selectors used by Spresso sites
      const selectors = [
        '[data-testid*="product"]',
        '[class*="ProductCard"]',
        '[class*="product-card"]',
        '[class*="product-tile"]',
        '[class*="ProductList"] [class*="item"]',
        '[class*="ple-"] [class*="card"]',
      ];
      for (const sel of selectors) {
        const els = document.querySelectorAll(sel);
        if (els.length > 0) {
          results.push({ selector: sel, count: els.length });
        }
      }
      return results;
    });
    console.log('Visible product selectors:', JSON.stringify(visibleProducts, null, 2));

    // Try GraphQL from within the browser
    console.log('\n--- Trying GraphQL from browser ---');
    const gqlResult = await page.evaluate(async () => {
      try {
        const r = await fetch('/api/graphql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `query { plesBySoftCategoryGid(gid: 16, first: 2) { productListEntities { ... on Variant { gid nameText price } } } }`,
          }),
        });
        const text = await r.text();
        return { status: r.status, body: text.slice(0, 2000) };
      } catch (e) {
        return { error: e.message };
      }
    });
    console.log('GraphQL result:', JSON.stringify(gqlResult, null, 2));
  }

  console.log(`\n\nTotal GraphQL calls captured: ${graphqlCalls.length}`);
  for (const call of graphqlCalls) {
    console.log(`\n${call.operationName}:`);
    console.log('Query:', call.query?.slice(0, 1000));
    console.log('Variables:', JSON.stringify(call.variables, null, 2)?.slice(0, 500));
  }

  await context.close();
  console.log('Done.');
}

main().catch(console.error);
