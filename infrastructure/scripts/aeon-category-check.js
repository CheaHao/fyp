/**
 * AEON — Check category pages for embedded/inline product data
 * 
 * Category pages don't trigger API calls — might be SSR with inline data.
 * Check __NEXT_DATA__, __APOLLO_STATE__, window.__data, etc.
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

  // Track ALL requests (not just API) 
  const allRequests = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.includes('.png') && !url.includes('.jpg') && !url.includes('.svg') 
        && !url.includes('.css') && !url.includes('.woff')
        && !url.includes('datadome') && !url.includes('google')
        && !url.includes('analytics') && !url.includes('facebook')
        && !url.includes('sentry') && !url.includes('segment')) {
      allRequests.push({ method: req.method(), url: url.substring(0, 150) });
    }
  });

  // 1. Load homepage first (establish session)
  console.log('=== Loading Homepage ===');
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3000);

  if ((await page.content()).includes('captcha-delivery')) {
    console.log('CAPTCHA. Waiting 45s...');
    await page.waitForTimeout(45000);
  }

  console.log('Homepage loaded.');

  // 2. Navigate to category page
  console.log('\n=== Navigating to Vegetable category ===');
  allRequests.length = 0;
  await page.goto('https://myaeon2go.com/products/category/6236298/vegetable', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });
  await page.waitForTimeout(5000);

  console.log(`Current URL: ${page.url()}`);
  console.log(`Network requests: ${allRequests.length}`);
  allRequests.forEach(r => console.log(`  ${r.method} ${r.url}`));

  // 3. Check for inline data
  console.log('\n=== Checking for Inline Data ===');
  const inlineData = await page.evaluate(() => {
    const data = {};
    
    // Common SSR data patterns
    if (window.__NEXT_DATA__) data.__NEXT_DATA__ = JSON.stringify(window.__NEXT_DATA__).length;
    if (window.__APOLLO_STATE__) data.__APOLLO_STATE__ = JSON.stringify(window.__APOLLO_STATE__).length;
    if (window.__NUXT__) data.__NUXT__ = JSON.stringify(window.__NUXT__).length;
    if (window.__INITIAL_STATE__) data.__INITIAL_STATE__ = JSON.stringify(window.__INITIAL_STATE__).length;
    if (window.__PRELOADED_STATE__) data.__PRELOADED_STATE__ = JSON.stringify(window.__PRELOADED_STATE__).length;
    if (window.__data) data.__data = JSON.stringify(window.__data).length;
    if (window.__store) data.__store = JSON.stringify(window.__store).length;
    
    // Check all window keys that might contain data
    const suspiciousKeys = Object.keys(window).filter(k => {
      try {
        const val = window[k];
        return (typeof val === 'object' && val !== null && !k.startsWith('_') && 
                JSON.stringify(val).length > 1000);
      } catch { return false; }
    });
    data.largeWindowObjects = suspiciousKeys;

    // Check script tags for inline JSON
    const scripts = document.querySelectorAll('script[type="application/json"], script#__NEXT_DATA__');
    data.jsonScriptTags = scripts.length;
    if (scripts.length > 0) {
      data.jsonScriptSizes = [...scripts].map(s => ({ id: s.id, type: s.type, size: s.textContent.length }));
    }

    // Check for product elements on the page
    const productCards = document.querySelectorAll('[data-testid*="product"], [class*="product"], [class*="Product"]');
    data.productElements = productCards.length;
    
    // Page title
    data.title = document.title;
    data.h1 = document.querySelector('h1')?.textContent;
    
    // Count visible product-like text
    const allText = document.body.innerText;
    data.bodyTextLength = allText.length;
    data.hasRM = (allText.match(/RM\s*\d/g) || []).length;
    
    return data;
  });
  
  console.log('Inline data:', JSON.stringify(inlineData, null, 2));

  // 4. If there's __NEXT_DATA__ or similar, extract it
  if (inlineData.__NEXT_DATA__ > 0) {
    const nextData = await page.evaluate(() => JSON.stringify(window.__NEXT_DATA__));
    if (!fs.existsSync('d:/dev/valuetrack/.cache')) fs.mkdirSync('d:/dev/valuetrack/.cache', { recursive: true });
    fs.writeFileSync('d:/dev/valuetrack/.cache/aeon-next-data.json', nextData);
    console.log('Saved __NEXT_DATA__ to .cache/aeon-next-data.json');
  }

  // 5. Get visible product text from page
  console.log('\n=== Page Content Sample ===');
  const visibleText = await page.evaluate(() => {
    return document.body.innerText.substring(0, 3000);
  });
  console.log(visibleText.substring(0, 2000));

  // 6. Check if category page actually shows products 
  console.log('\n=== Product Card Analysis ===');
  const productAnalysis = await page.evaluate(() => {
    // Try various selectors
    const selectors = [
      'a[href*="/product/"]',
      '[data-testid]',
      'img[alt]',
      '[class*="card"]',
      '[class*="Card"]',
      '[class*="tile"]',
      '[class*="Tile"]',
      '[class*="item"]',
      '[class*="Item"]',
    ];
    
    const results = {};
    for (const sel of selectors) {
      try {
        const els = document.querySelectorAll(sel);
        if (els.length > 0) {
          results[sel] = {
            count: els.length,
            samples: [...els].slice(0, 3).map(e => ({
              tag: e.tagName,
              text: e.textContent?.trim().substring(0, 80),
              href: e.getAttribute('href')?.substring(0, 80),
              class: e.className?.substring?.(0, 80),
            }))
          };
        }
      } catch {}
    }
    return results;
  });
  console.log(JSON.stringify(productAnalysis, null, 2));

  // 7. Try navigating within SPA using evaluate
  console.log('\n=== Step 7: SPA Navigation via evaluate ===');
  allRequests.length = 0;
  
  await page.goto('https://www.myaeon2go.com', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);
  allRequests.length = 0; // Clear homepage requests

  // Try to use the Next.js router for client-side navigation
  const navResult = await page.evaluate(async () => {
    try {
      // Try Next.js router
      if (window.__NEXT_DATA__?.props?.pageProps) {
        return { hasNextData: true, pageProps: Object.keys(window.__NEXT_DATA__.props.pageProps) };
      }
      return { hasNextData: !!window.__NEXT_DATA__ };
    } catch (e) {
      return { error: e.message };
    }
  });
  console.log('Navigation context:', JSON.stringify(navResult));

  // Try clicking a visible link (maybe in the header nav)
  console.log('\nLooking for visible nav items...');
  const navItems = await page.evaluate(() => {
    const nav = document.querySelector('nav') || document.querySelector('header');
    if (!nav) return { found: false };
    const links = [...nav.querySelectorAll('a')];
    return {
      found: true,
      links: links.map(l => ({
        text: l.textContent.trim().substring(0, 50),
        href: l.getAttribute('href'),
        visible: l.offsetHeight > 0 && l.offsetWidth > 0,
      })).filter(l => l.href && l.visible),
    };
  });
  console.log(JSON.stringify(navItems, null, 2));

  await context.close();
  console.log('\nDone.');
}

main().catch(console.error);
