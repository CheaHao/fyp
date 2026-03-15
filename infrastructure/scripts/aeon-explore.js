/**
 * AEON / myaeon2go.com — API exploration script
 *
 * Goal: Discover hidden APIs behind myaeon2go.com to avoid Playwright.
 * Strategy: Fetch the HTML, look for __NEXT_DATA__, API endpoints, etc.
 */

const BASE = 'https://www.myaeon2go.com';

async function fetchText(url, headers = {}) {
  const resp = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ...headers,
    },
  });
  console.log(`${resp.status} ${resp.statusText} — ${url}`);
  return resp.text();
}

async function fetchJson(url, headers = {}) {
  const resp = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'application/json',
      ...headers,
    },
  });
  console.log(`${resp.status} ${resp.statusText} — ${url}`);
  const text = await resp.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function main() {
  console.log('========== STEP 1: Fetch homepage HTML ==========');
  const html = await fetchText(BASE);

  // Look for __NEXT_DATA__ (Next.js)
  const nextMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nextMatch) {
    console.log('\n__NEXT_DATA__ found! (Next.js app)');
    const data = JSON.parse(nextMatch[1]);
    console.log('Build ID:', data.buildId);
    console.log(
      'Runtime config:',
      JSON.stringify(
        data.runtimeConfig || data.props?.pageProps?.runtimeConfig || 'N/A',
        null,
        2,
      ).slice(0, 2000),
    );
  }

  // Look for __NUXT__ (Nuxt/Vue)
  const nuxtMatch = html.match(/window\.__NUXT__[\s\S]*?(?=<\/script>)/);
  if (nuxtMatch) console.log('\n__NUXT__ found! (Vue/Nuxt app)');

  // Look for any API/config URLs embedded in the HTML
  const apiUrls = html.match(/https?:\/\/[^\s"'<>]+api[^\s"'<>]*/gi) || [];
  const uniqueApis = [...new Set(apiUrls)];
  console.log('\nAPI URLs found in HTML:', uniqueApis.length);
  uniqueApis.slice(0, 20).forEach((u) => console.log('  ', u));

  // Look for graphql
  const gqlUrls = html.match(/https?:\/\/[^\s"'<>]*graphql[^\s"'<>]*/gi) || [];
  if (gqlUrls.length) {
    console.log('\nGraphQL URLs:', [...new Set(gqlUrls)]);
  }

  // Look for common endpoints
  const configUrls =
    html.match(/https?:\/\/[^\s"'<>]+(?:config|endpoint|backend|gateway|cdn)[^\s"'<>]*/gi) || [];
  console.log('\nConfig/backend URLs:', [...new Set(configUrls)].slice(0, 10));

  console.log('\n========== STEP 2: Try common API patterns ==========');

  // Try /api/products, /api/categories, etc
  const tryPaths = [
    '/api/products',
    '/api/categories',
    '/api/v1/products',
    '/api/v1/categories',
    '/api/v2/products',
    '/_next/data/',
    '/graphql',
  ];

  for (const path of tryPaths) {
    try {
      const r = await fetch(`${BASE}${path}`, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        redirect: 'follow',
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

  console.log('\n========== STEP 3: Fetch a category page ==========');
  const catHtml = await fetchText(`${BASE}/category/groceries`);

  // Look for embedded product data
  const nextDataCat = catHtml.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nextDataCat) {
    const catData = JSON.parse(nextDataCat[1]);
    const pageProps = catData.props?.pageProps;
    console.log('\nCategory page props keys:', Object.keys(pageProps || {}));
    if (pageProps?.products) {
      console.log(
        'Products count:',
        pageProps.products.length || pageProps.products.total || 'unknown',
      );
      console.log(
        'First product sample:',
        JSON.stringify(pageProps.products[0] || pageProps.products.items?.[0], null, 2)?.slice(
          0,
          1000,
        ),
      );
    }
    if (pageProps?.category) {
      console.log('Category data:', JSON.stringify(pageProps.category, null, 2).slice(0, 500));
    }
    // Print all available data keys
    console.log('\nFull pageProps preview:', JSON.stringify(pageProps, null, 2).slice(0, 3000));
  }

  // Check for XHR patterns in scripts
  const scriptSrcs = catHtml.match(/src="([^"]*_next[^"]*\.js)"/g) || [];
  console.log('\nNext.js script bundles:', scriptSrcs.length);

  // Look for fetch/axios patterns
  const fetchPatterns = catHtml.match(/fetch\(["'][^"']+["']/g) || [];
  console.log('Inline fetch() calls:', fetchPatterns.slice(0, 10));

  console.log('\n========== STEP 4: Try sitemap ==========');
  try {
    const sitemap = await fetchText(`${BASE}/sitemap.xml`);
    const locs = sitemap.match(/<loc>(.*?)<\/loc>/g)?.slice(0, 20) || [];
    console.log('Sitemap entries:', locs.length > 0 ? locs : 'none or not XML');
  } catch (e) {
    console.log('Sitemap error:', e.message);
  }

  console.log('\n========== STEP 5: Try robots.txt ==========');
  try {
    const robots = await fetchText(`${BASE}/robots.txt`);
    console.log(robots.slice(0, 1000));
  } catch (e) {
    console.log('Robots error:', e.message);
  }
}

main().catch(console.error);
