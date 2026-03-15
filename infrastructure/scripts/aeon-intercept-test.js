/**
 * AEON — Intercept-based product data extraction
 *
 * Strategy: Instead of making our own API calls (which get blocked),
 * intercept the responses from API calls the frontend makes naturally.
 * The frontend has proper cookies/headers, so its calls succeed.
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

  const page = context.pages()[0] || (await context.newPage());

  // Collect ALL API response data
  const apiResponses = [];

  page.on('response', async (resp) => {
    const url = resp.url();
    if ((url.includes('/api/') || url.includes('graphql')) && resp.status() === 200) {
      try {
        const contentType = resp.headers()['content-type'] || '';
        if (contentType.includes('json')) {
          const body = await resp.json();
          apiResponses.push({ url, body });

          // Log product data from known endpoints
          if (url.includes('/api/product/ples') || url.includes('web-slug-configs')) {
            const items = body?.data?.productListEntities || body?.data?.items || [];
            console.log(`\n[API] ${url.split('?')[0].split('/').pop()} — ${items.length} items`);
            if (items.length > 0) {
              console.log(
                `  First: ${items[0].nameText || items[0].name} — ${items[0].brandingText || ''} — RM${items[0].price || items[0].salePrice}`,
              );
              console.log(`  Keys: ${Object.keys(items[0]).join(', ')}`);
            }
          }
        }
      } catch {}
    }
  });

  // Navigate to homepage
  console.log('--- Navigating to homepage ---');
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'domcontentloaded', timeout: 60000 });

  await page.waitForTimeout(3000);
  const html = await page.content();
  if (html.includes('captcha-delivery')) {
    console.log('CAPTCHA detected. Waiting 30s...');
    await page.waitForTimeout(30000);
  }

  console.log('Homepage loaded. Waiting for API calls...');
  await page.waitForTimeout(10000);

  // Now try navigating via client-side routing (clicking links)
  console.log('\n--- Clicking category links ---');
  try {
    // Find category link in the sidebar/nav
    const categoryLinks = await page.evaluate(() => {
      const links = [
        ...document.querySelectorAll('a[href*="/products/category/"], a[href*="/category/"]'),
      ];
      return links.map((l) => ({ href: l.href, text: l.textContent?.trim().slice(0, 50) }));
    });
    console.log(`Found ${categoryLinks.length} category links:`);
    categoryLinks.slice(0, 15).forEach((l) => console.log(`  ${l.text} — ${l.href}`));

    // Click the first category link
    if (categoryLinks.length > 0) {
      console.log(`\nClicking: ${categoryLinks[0].text}`);
      await page.click(`a[href="${new URL(categoryLinks[0].href).pathname}"]`);
      await page.waitForTimeout(8000);
      console.log('URL after click:', page.url());
    }
  } catch (e) {
    console.log('Category click error:', e.message);
  }

  // Also try soft category links (highlights)
  console.log('\n--- Looking for "See All" / "Show More" links ---');
  try {
    const seeAllLinks = await page.evaluate(() => {
      const links = [...document.querySelectorAll('a')];
      return links
        .filter(
          (l) =>
            l.textContent.match(/see all|show more|view all/i) || l.href.includes('/products/'),
        )
        .map((l) => ({ href: l.href, text: l.textContent.trim().slice(0, 50) }));
    });
    console.log(`Found ${seeAllLinks.length} "see all" links:`);
    seeAllLinks.slice(0, 10).forEach((l) => console.log(`  ${l.text} — ${l.href}`));

    if (seeAllLinks.length > 0) {
      console.log(`\nClicking: ${seeAllLinks[0].text}`);
      await page.click(`a[href="${new URL(seeAllLinks[0].href).pathname}"]`);
      await page.waitForTimeout(8000);
      console.log('URL after click:', page.url());
    }
  } catch (e) {
    console.log('See all click error:', e.message);
  }

  // Analyze all collected API data
  console.log('\n\n========== API DATA ANALYSIS ==========');
  console.log(`Total API responses collected: ${apiResponses.length}`);

  // Group by endpoint
  const grouped = {};
  for (const resp of apiResponses) {
    const key = resp.url.split('?')[0];
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(resp);
  }

  for (const [endpoint, responses] of Object.entries(grouped)) {
    console.log(`\n${endpoint}: ${responses.length} responses`);
    for (const resp of responses) {
      const items = resp.body?.data?.productListEntities || resp.body?.data?.items || [];
      if (items.length > 0) {
        console.log(`  Products: ${items.length}`);
        console.log(`  Response data keys: ${Object.keys(resp.body?.data || {}).join(', ')}`);

        // Save first response for analysis
        if (!fs.existsSync('d:/dev/valuetrack/.cache'))
          fs.mkdirSync('d:/dev/valuetrack/.cache', { recursive: true });
        fs.writeFileSync(
          `d:/dev/valuetrack/.cache/aeon-${endpoint.split('/').pop()}-sample.json`,
          JSON.stringify(resp.body, null, 2),
        );
        console.log(`  Saved sample to .cache/aeon-${endpoint.split('/').pop()}-sample.json`);
      } else {
        console.log(`  Response keys: ${Object.keys(resp.body || {}).join(', ')}`);
        if (JSON.stringify(resp.body).length < 1000) {
          console.log(`  Data: ${JSON.stringify(resp.body).slice(0, 500)}`);
        }
      }
    }
  }

  // Extract and display product sample
  console.log('\n\n========== PRODUCT SAMPLE ==========');
  for (const resp of apiResponses) {
    const items = resp.body?.data?.productListEntities || [];
    if (items.length > 0 && items[0].nameText) {
      console.log('\nFull first product object:');
      console.log(JSON.stringify(items[0], null, 2));

      // Also check for pagination info in the response
      console.log('\nResponse-level fields (non-product):');
      const dataKeys = Object.keys(resp.body?.data || {});
      for (const k of dataKeys) {
        if (k !== 'productListEntities') {
          const val = resp.body.data[k];
          console.log(
            `  ${k}: ${typeof val === 'object' ? JSON.stringify(val)?.slice(0, 200) : val}`,
          );
        }
      }
      break;
    }
  }

  await context.close();
  console.log('\nDone.');
}

main().catch(console.error);
