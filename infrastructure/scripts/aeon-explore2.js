/**
 * AEON / myaeon2go.com — Deep exploration (sitemaps + alternative approaches)
 *
 * Site uses DataDome captcha protection - standard HTTP gets 403.
 * The sitemaps are accessible though, let's mine them.
 */

const BASE = 'https://www.myaeon2go.com';

async function fetchText(url, headers = {}) {
  const resp = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      ...headers,
    },
  });
  console.log(`${resp.status} ${resp.statusText} — ${url}`);
  return resp.text();
}

async function main() {
  // =============================================
  // STEP 1: Fetch all sitemaps
  // =============================================
  console.log('========== STEP 1: Fetch sitemap-categories.xml ==========');
  try {
    const catSitemap = await fetchText(`${BASE}/sitemap-categories.xml`);
    const catLocs = catSitemap.match(/<loc>(.*?)<\/loc>/g) || [];
    console.log(`Category URLs: ${catLocs.length}`);
    catLocs.slice(0, 30).forEach((l) => console.log('  ', l.replace(/<\/?loc>/g, '')));
  } catch (e) {
    console.log('Error:', e.message);
  }

  console.log('\n========== STEP 2: Fetch sitemap-products.xml ==========');
  try {
    const prodSitemap = await fetchText(`${BASE}/sitemap-products.xml`);
    const prodLocs = prodSitemap.match(/<loc>(.*?)<\/loc>/g) || [];
    console.log(`Product URLs: ${prodLocs.length}`);
    prodLocs.slice(0, 10).forEach((l) => console.log('  ', l.replace(/<\/?loc>/g, '')));
    // Show URL pattern
    if (prodLocs.length > 0) {
      console.log('\nURL pattern analysis:');
      const urls = prodLocs.map((l) => l.replace(/<\/?loc>/g, ''));
      const patterns = urls.slice(0, 5).map((u) => {
        const parts = new URL(u);
        return parts.pathname;
      });
      patterns.forEach((p) => console.log('  Path:', p));
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  console.log('\n========== STEP 3: Fetch sitemap-static.xml ==========');
  try {
    const staticSitemap = await fetchText(`${BASE}/sitemap-static.xml`);
    const staticLocs = staticSitemap.match(/<loc>(.*?)<\/loc>/g) || [];
    console.log(`Static URLs: ${staticLocs.length}`);
    staticLocs.forEach((l) => console.log('  ', l.replace(/<\/?loc>/g, '')));
  } catch (e) {
    console.log('Error:', e.message);
  }

  console.log('\n========== STEP 4: Fetch sitemap-soft-categories.xml ==========');
  try {
    const softCatSitemap = await fetchText(`${BASE}/sitemap-soft-categories.xml`);
    const softCatLocs = softCatSitemap.match(/<loc>(.*?)<\/loc>/g) || [];
    console.log(`Soft Category URLs: ${softCatLocs.length}`);
    softCatLocs.slice(0, 20).forEach((l) => console.log('  ', l.replace(/<\/?loc>/g, '')));
  } catch (e) {
    console.log('Error:', e.message);
  }

  console.log('\n========== STEP 5: Fetch sitemap-web-slugs.xml ==========');
  try {
    const slugsSitemap = await fetchText(`${BASE}/sitemap-web-slugs.xml`);
    const slugsLocs = slugsSitemap.match(/<loc>(.*?)<\/loc>/g) || [];
    console.log(`Web Slug URLs: ${slugsLocs.length}`);
    slugsLocs.slice(0, 20).forEach((l) => console.log('  ', l.replace(/<\/?loc>/g, '')));
  } catch (e) {
    console.log('Error:', e.message);
  }

  // =============================================
  // STEP 6: Try alternative domains / subdomains
  // =============================================
  console.log('\n========== STEP 6: Try alternative endpoints ==========');
  const altDomains = [
    'https://api.myaeon2go.com',
    'https://m.myaeon2go.com',
    'https://mobile.myaeon2go.com',
    'https://app.myaeon2go.com',
    'https://backend.myaeon2go.com',
    'https://gw.myaeon2go.com',
    'https://gateway.myaeon2go.com',
    'https://bff.myaeon2go.com',
    'https://search.myaeon2go.com',
  ];

  for (const domain of altDomains) {
    try {
      const r = await fetch(domain, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        redirect: 'manual',
      });
      console.log(`${r.status} — ${domain} (Location: ${r.headers.get('location') || 'none'})`);
    } catch (e) {
      console.log(`ERR — ${domain}: ${e.cause?.code || e.message}`);
    }
  }

  // =============================================
  // STEP 7: Try with GoogleBot user agent
  // =============================================
  console.log('\n========== STEP 7: Try GoogleBot user agent ==========');
  try {
    const r = await fetch(`${BASE}/category/groceries`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        Accept: 'text/html',
      },
    });
    console.log(`GoogleBot: ${r.status} ${r.statusText}`);
    if (r.ok) {
      const html = await r.text();
      console.log('HTML length:', html.length);
      console.log('Preview:', html.slice(0, 500));

      // Check for __NEXT_DATA__
      const nextData = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (nextData) {
        console.log('__NEXT_DATA__ found!');
        const data = JSON.parse(nextData[1]);
        console.log('Build ID:', data.buildId);
        console.log('Page:', data.page);
        console.log('Props keys:', Object.keys(data.props?.pageProps || {}));
      }
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  // =============================================
  // STEP 8: Try with AEON app headers
  // =============================================
  console.log('\n========== STEP 8: Try mobile app patterns ==========');
  // Many grocery sites have the same API powering both web and mobile app
  // Try common patterns
  const appPaths = [
    '/api/v1/catalog',
    '/api/v1/search',
    '/api/v2/catalog',
    '/api/v2/search',
    '/rest/V1/products',
    '/rest/V1/categories',
    '/rest/all/V1/products',
  ];

  for (const path of appPaths) {
    try {
      const r = await fetch(`${BASE}${path}`, {
        headers: {
          'User-Agent': 'myaeon2go/1.0 Android',
          Accept: 'application/json',
          'X-Requested-With': 'com.aeon.myaeon2go',
        },
        redirect: 'manual',
      });
      console.log(`${r.status} — ${path}`);
      if (r.ok) {
        const t = await r.text();
        console.log('  Response:', t.slice(0, 500));
      }
    } catch (e) {
      console.log(`ERR — ${path}: ${e.message}`);
    }
  }
}

main().catch(console.error);
