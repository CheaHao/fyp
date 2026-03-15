/**
 * AEON — Stealth Playwright GraphQL discovery
 *
 * DataDome detects headless Chromium. Let's try with maximum stealth settings.
 */

const { chromium } = require('d:/dev/valuetrack/apps/api/node_modules/playwright');

async function main() {
  console.log('Launching Chromium (headed mode)...');
  const browser = await chromium.launch({
    headless: false,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
      '--window-size=1366,768',
    ],
  });

  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-MY',
    timezoneId: 'Asia/Kuala_Lumpur',
    extraHTTPHeaders: {
      'Accept-Language': 'en-MY,en;q=0.9',
    },
  });

  // Comprehensive stealth
  await context.addInitScript(() => {
    // Remove webdriver
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    // Override plugins
    Object.defineProperty(navigator, 'plugins', {
      get: () => [1, 2, 3, 4, 5],
    });
    // Override languages
    Object.defineProperty(navigator, 'languages', {
      get: () => ['en-US', 'en', 'ms'],
    });
    // Fix chrome object
    window.chrome = { runtime: {} };
    // Fix permissions
    const originalQuery = window.navigator.permissions.query;
    window.navigator.permissions.query = (parameters) =>
      parameters.name === 'notifications'
        ? Promise.resolve({ state: Notification.permission })
        : originalQuery(parameters);
  });

  const page = await context.newPage();

  // Collect GraphQL calls
  const graphqlCalls = [];
  const graphqlResponses = [];

  page.on('request', (req) => {
    if (req.url().includes('/api/graphql') || req.url().includes('graphql')) {
      try {
        const postData = req.postData();
        if (postData) {
          const parsed = JSON.parse(postData);
          graphqlCalls.push(parsed);
          console.log(`\n>>> GraphQL Request: ${parsed.operationName || 'unnamed'}`);
          console.log('Variables:', JSON.stringify(parsed.variables, null, 2)?.slice(0, 500));
        }
      } catch {}
    }
  });

  page.on('response', async (resp) => {
    if (
      (resp.url().includes('/api/graphql') || resp.url().includes('graphql')) &&
      resp.status() === 200
    ) {
      try {
        const body = await resp.json();
        graphqlResponses.push(body);
        console.log(`\n<<< GraphQL Response: ${Object.keys(body.data || {}).join(', ')}`);
      } catch {}
    }
  });

  // Navigate to home page first (DataDome challenge is often solved on first page load)
  console.log('\n--- Step 1: Navigate to homepage ---');
  try {
    await page.goto('https://www.myaeon2go.com', {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    console.log('Homepage loaded:', page.url());

    // Wait for potential captcha resolution
    await page.waitForTimeout(10000);

    // Check if captcha is present
    const hasCaptcha = await page.evaluate(() =>
      document.documentElement.innerHTML.includes('captcha-delivery'),
    );
    console.log('Has captcha:', hasCaptcha);

    if (hasCaptcha) {
      console.log('\nDataDome captcha detected. Waiting 30s for manual solve...');
      await page.waitForTimeout(30000);
    }
  } catch (e) {
    console.log('Homepage error:', e.message);
  }

  // Now navigate to a category page
  console.log('\n--- Step 2: Navigate to category ---');
  try {
    await page.goto('https://www.myaeon2go.com/products/category/6528959/grocery', {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    console.log('Category page URL:', page.url());
    await page.waitForTimeout(5000);

    // Check for products
    const productCount = await page.evaluate(() => {
      return document.querySelectorAll('[class*="product"], [class*="Product"], [class*="variant"]')
        .length;
    });
    console.log('Product elements on page:', productCount);

    // Try to extract product data from the page's React/Redux/Apollo state
    const pageState = await page.evaluate(() => {
      // Multiple approaches:
      // 1. Check for __NEXT_DATA__
      const nextData = document.getElementById('__NEXT_DATA__');
      if (nextData) return { source: '__NEXT_DATA__', data: JSON.parse(nextData.textContent) };

      // 2. Check for __APOLLO_STATE__
      if (window.__APOLLO_STATE__)
        return { source: '__APOLLO_STATE__', data: window.__APOLLO_STATE__ };

      // 3. Check for window.__INITIAL_STATE__
      if (window.__INITIAL_STATE__)
        return { source: '__INITIAL_STATE__', data: window.__INITIAL_STATE__ };

      // 4. Check for window.__store__
      for (const key of Object.keys(window)) {
        if (key.startsWith('__') && typeof window[key] === 'object' && window[key] !== null) {
          if (JSON.stringify(window[key]).includes('productListEntities')) {
            return { source: key, data: 'contains productListEntities' };
          }
        }
      }

      return { source: 'none', html_length: document.documentElement.innerHTML.length };
    });
    console.log('Page state:', JSON.stringify(pageState, null, 2)?.slice(0, 3000));
  } catch (e) {
    console.log('Category error:', e.message);
  }

  // Try our own GraphQL call
  console.log('\n--- Step 3: Try page.evaluate GraphQL ---');
  try {
    const result = await page.evaluate(async () => {
      try {
        const resp = await fetch('/api/graphql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `{
              plesBySoftCategoryGid(gid: 16, first: 3) {
                productListEntities {
                  ... on Variant {
                    gid
                    nameText
                    brandingText
                    price
                    salePrice
                    standardPrice
                    slug
                    images { original }
                    inventory { sku }
                    product { categories { name path } }
                  }
                }
              }
            }`,
          }),
        });
        const body = await resp.text();
        return { status: resp.status, body: body.slice(0, 2000) };
      } catch (e) {
        return { error: e.message };
      }
    });
    console.log('GraphQL result:', JSON.stringify(result, null, 2));
  } catch (e) {
    console.log('page.evaluate error:', e.message);
  }

  // Summary
  console.log('\n\n========== SUMMARY ==========');
  console.log(`GraphQL requests captured: ${graphqlCalls.length}`);
  console.log(`GraphQL responses captured: ${graphqlResponses.length}`);

  for (let i = 0; i < graphqlCalls.length; i++) {
    console.log(`\n=== Call ${i + 1}: ${graphqlCalls[i].operationName || 'unnamed'} ===`);
    console.log('Query:', graphqlCalls[i].query);
    console.log('Variables:', JSON.stringify(graphqlCalls[i].variables, null, 2));
  }

  await browser.close();
  console.log('\nDone.');
}

main().catch(console.error);
