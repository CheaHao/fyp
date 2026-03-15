/**
 * AEON — Playwright-based GraphQL discovery
 *
 * Navigate to myaeon2go.com category page via Playwright (bypasses DataDome),
 * intercept the site's own GraphQL API calls to discover the exact query format.
 *
 * Usage: node infrastructure/scripts/aeon-discover-graphql.js
 * Requires: playwright (available in the workspace devDependencies)
 */

const { chromium } = require('d:/dev/valuetrack/apps/api/node_modules/playwright');

async function main() {
  console.log('Launching Chromium...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-MY',
  });

  // Remove webdriver flag
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
  });

  const page = await context.newPage();

  // Intercept all /api/graphql requests
  const graphqlCalls = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/graphql')) {
      try {
        const postData = req.postData();
        if (postData) {
          const parsed = JSON.parse(postData);
          graphqlCalls.push({
            url: req.url(),
            operationName: parsed.operationName || 'unnamed',
            query: parsed.query,
            variables: parsed.variables,
          });
          console.log(`\n=== GraphQL Request: ${parsed.operationName || 'unnamed'} ===`);
          console.log('Variables:', JSON.stringify(parsed.variables, null, 2));
          console.log('Query:', parsed.query?.slice(0, 500));
        }
      } catch {}
    }
  });

  // Capture responses too
  page.on('response', async (resp) => {
    if (resp.url().includes('/api/graphql') && resp.status() === 200) {
      try {
        const body = await resp.json();
        const keys = Object.keys(body.data || {});
        console.log(`\n=== GraphQL Response — ${keys.join(', ')} ===`);

        // Look for product data
        for (const key of keys) {
          const val = body.data[key];
          if (val?.productListEntities) {
            console.log(`  ${key}: ${val.productListEntities.length} products`);
            if (val.productListEntities[0]) {
              const first = val.productListEntities[0];
              console.log(
                `  First product: ${first.nameText} — ${first.brandingText} — RM${first.price}`,
              );
              console.log(`  Fields: ${Object.keys(first).join(', ')}`);
            }
            // Check for pagination
            const allKeys = Object.keys(val);
            console.log(`  Response keys: ${allKeys.join(', ')}`);
          }
        }

        // Log full response for first call only
        if (graphqlCalls.length <= 2) {
          const preview = JSON.stringify(body, null, 2);
          console.log(`  Full response preview (first 5000 chars):\n${preview.slice(0, 5000)}`);
        }
      } catch {}
    }
  });

  // Navigate to a category page
  console.log('\n\n========== Navigating to category page... ==========');
  try {
    await page.goto('https://www.myaeon2go.com/products/category/6528959/grocery', {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    console.log('Page loaded. URL:', page.url());
    console.log('Title:', await page.title());

    // Wait a bit for all GraphQL calls to complete
    await new Promise((r) => setTimeout(r, 5000));

    // Check for DataDome challenge
    const html = await page.content();
    if (html.includes('captcha-delivery')) {
      console.log('\n*** DataDome CAPTCHA detected in page! ***');
    }

    // Check for __NEXT_DATA__
    const nextData = await page.evaluate(() => {
      const el = document.getElementById('__NEXT_DATA__');
      if (el) return JSON.parse(el.textContent);
      return null;
    });
    if (nextData) {
      console.log('\n__NEXT_DATA__ found!');
      console.log('Build ID:', nextData.buildId);
      console.log('Page:', nextData.page);
      console.log('PageProps keys:', Object.keys(nextData.props?.pageProps || {}));
    }
  } catch (e) {
    console.log('Navigation error:', e.message);
  }

  // Try making our own GraphQL call via page.evaluate
  console.log('\n\n========== Trying direct GraphQL via page.evaluate ==========');
  try {
    const result = await page.evaluate(async () => {
      const resp = await fetch('/api/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '{ __typename }' }),
      });
      return { status: resp.status, body: await resp.text() };
    });
    console.log(`Introspection: ${result.status}`);
    console.log('Response:', result.body.slice(0, 500));
  } catch (e) {
    console.log('page.evaluate error:', e.message);
  }

  // Also try navigating to a soft category
  console.log('\n\n========== Navigating to soft category (all-supermarket)... ==========');
  try {
    await page.goto('https://www.myaeon2go.com/products/highlight/16/all-supermarket', {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    console.log('Page loaded. URL:', page.url());
    await new Promise((r) => setTimeout(r, 5000));
  } catch (e) {
    console.log('Navigation error:', e.message);
  }

  // Summary
  console.log('\n\n========== SUMMARY ==========');
  console.log(`Total GraphQL calls captured: ${graphqlCalls.length}`);
  for (const call of graphqlCalls) {
    console.log(`\n--- ${call.operationName} ---`);
    console.log('Variables:', JSON.stringify(call.variables, null, 2));
    console.log('Full query:');
    console.log(call.query);
  }

  await browser.close();
  console.log('\nBrowser closed.');
}

main().catch(console.error);
