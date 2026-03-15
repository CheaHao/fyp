/**
 * AEON — Full flow investigation
 *
 * The site requires:
 * 1. DataDome captcha resolution
 * 2. Store/location selection (fulfillment area)
 * 3. Then category pages become accessible
 *
 * Let's discover the location selection flow.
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

  // Track ALL network requests
  const allRequests = [];
  page.on('request', (req) => {
    const url = req.url();
    if (
      url.includes('myaeon2go.com') &&
      !url.includes('.js') &&
      !url.includes('.css') &&
      !url.includes('.png') &&
      !url.includes('.svg') &&
      !url.includes('.jpg') &&
      !url.includes('.woff')
    ) {
      allRequests.push({
        method: req.method(),
        url: url,
        type: req.resourceType(),
      });
    }
  });

  page.on('response', async (resp) => {
    const url = resp.url();
    if (url.includes('/api/') || url.includes('graphql')) {
      try {
        const text = await resp.text();
        console.log(`\n<<< ${resp.status()} ${url.slice(0, 100)}`);
        if (resp.status() === 200 && text.length < 5000) {
          console.log('  Body:', text.slice(0, 1000));
        } else {
          console.log('  Body length:', text.length);
        }
      } catch {}
    }
  });

  console.log('--- Step 1: Navigate to homepage ---');
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
  console.log('URL:', page.url());

  // Wait for captcha if present
  await page.waitForTimeout(3000);
  const html = await page.content();
  if (html.includes('captcha-delivery')) {
    console.log('CAPTCHA present. Waiting 30s...');
    await page.waitForTimeout(30000);
  }

  // Now check the page state
  console.log('\n--- Step 2: Analyze homepage state ---');
  await page.waitForTimeout(3000);

  const pageInfo = await page.evaluate(() => {
    return {
      url: window.location.href,
      title: document.title,
      cookies: document.cookie.split(';').map((c) => c.trim().split('=')[0]),
      localStorageKeys: Object.keys(localStorage),
      sessionStorageKeys: Object.keys(sessionStorage),
    };
  });
  console.log('Page info:', JSON.stringify(pageInfo, null, 2));

  // Check for store/location-related UI
  const locationUI = await page.evaluate(() => {
    const body = document.body.innerHTML;
    const hasLocationModal =
      body.includes('postal') ||
      body.includes('location') ||
      body.includes('address') ||
      body.includes('deliver');
    const hasStoreSelector = body.includes('store') || body.includes('fulfil');
    return { hasLocationModal, hasStoreSelector, bodyLength: body.length };
  });
  console.log('Location UI:', JSON.stringify(locationUI));

  // Check localStorage for location/store data
  const storedData = await page.evaluate(() => {
    const result = {};
    for (const key of Object.keys(localStorage)) {
      const val = localStorage.getItem(key);
      if (val && val.length < 2000) {
        result[key] = val;
      } else if (val) {
        result[key] = `[${val.length} bytes]`;
      }
    }
    return result;
  });
  console.log('\nLocalStorage:', JSON.stringify(storedData, null, 2)?.slice(0, 3000));

  // Try to find and interact with location/store selection
  console.log('\n--- Step 3: Look for location picker ---');
  const buttons = await page.evaluate(() => {
    const btns = [
      ...document.querySelectorAll(
        'button, [role="button"], a[href*="location"], a[href*="store"]',
      ),
    ];
    return btns.slice(0, 20).map((b) => ({
      tag: b.tagName,
      text: b.textContent?.trim().slice(0, 50),
      class: b.className?.slice(0, 80),
      href: b.href || '',
    }));
  });
  console.log('Buttons/links:', JSON.stringify(buttons, null, 2));

  // Check for postal code input
  const inputs = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('input')];
    return inputs.map((i) => ({
      type: i.type,
      name: i.name,
      placeholder: i.placeholder,
      id: i.id,
    }));
  });
  console.log('Inputs:', JSON.stringify(inputs, null, 2));

  // Try to set a location using cookie/localStorage
  console.log('\n--- Step 4: Try setting location via cookie ---');
  // Common Malaysian postal codes: 55100 (Taman Maluri/Cheras)
  await page.evaluate(() => {
    // Set common location data patterns
    localStorage.setItem('postalCode', '55100');
    localStorage.setItem('postal_code', '55100');
    localStorage.setItem('fulfiller_location', 'taman-maluri');
  });

  // Check cookies for DataDome
  const cookies = await context.cookies();
  const ddCookies = cookies.filter(
    (c) => c.name.toLowerCase().includes('datadome') || c.domain.includes('myaeon2go'),
  );
  console.log(
    'DataDome/AEON cookies:',
    ddCookies.map((c) => ({ name: c.name, domain: c.domain, value: c.value.slice(0, 30) + '...' })),
  );

  // Navigate again
  console.log('\n--- Step 5: Navigate to category page ---');
  await page.goto('https://www.myaeon2go.com/products/category/6528959/grocery', {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  console.log('URL after navigation:', page.url());
  await page.waitForTimeout(5000);

  const catHtml = await page.content();
  console.log('Category page length:', catHtml.length);
  console.log('Has products:', catHtml.includes('product'));
  console.log('Has captcha:', catHtml.includes('captcha-delivery'));

  // Print request summary
  console.log('\n--- ALL REQUESTS ---');
  // Group by type
  const apiReqs = allRequests.filter((r) => r.url.includes('/api/') || r.url.includes('graphql'));
  console.log(`API requests: ${apiReqs.length}`);
  apiReqs.forEach((r) => console.log(`  ${r.method} ${r.url.slice(0, 120)}`));

  const docReqs = allRequests.filter((r) => r.type === 'document');
  console.log(`\nDocument requests: ${docReqs.length}`);
  docReqs.forEach((r) => console.log(`  ${r.method} ${r.url}`));

  await context.close();
  console.log('\nDone.');
}

main().catch(console.error);
