/**
 * AEON / myaeon2go.com — Deep exploration v3
 *
 * Findings so far:
 * - DataDome captcha blocks most direct requests (403)
 * - Sitemaps are accessible: 227 categories, 30k+ products
 * - /rest/V1/* returns 301 → possibly Magento REST
 * - Product URLs: /product/{id}/{slug}
 * - Category URLs: /products/category/{id}/{name}
 */

const BASE = 'https://www.myaeon2go.com';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function main() {
  // =============================================
  // STEP 1: Follow Magento REST redirects
  // =============================================
  console.log('========== STEP 1: Follow /rest/* redirects ==========');
  const restPaths = [
    '/rest/V1/products',
    '/rest/V1/categories',
    '/rest/all/V1/products',
    '/rest/V1/cmsPage/search',
    '/rest/V1/store/storeConfigs',
    '/rest/V1/directory/currency',
  ];

  for (const path of restPaths) {
    try {
      // Follow redirect
      const r = await fetch(`${BASE}${path}`, {
        headers: { ...HEADERS, Accept: 'application/json' },
        redirect: 'follow',
      });
      console.log(`${r.status} — ${path} → ${r.url}`);
      if (r.ok) {
        const t = await r.text();
        console.log('  Response:', t.slice(0, 500));
      }
    } catch (e) {
      console.log(`ERR — ${path}: ${e.message}`);
    }
  }

  // Also try with redirect: manual to see where they point
  console.log('\n--- Redirect targets ---');
  for (const path of restPaths.slice(0, 3)) {
    try {
      const r = await fetch(`${BASE}${path}`, {
        headers: { ...HEADERS, Accept: 'application/json' },
        redirect: 'manual',
      });
      console.log(`${r.status} — ${path} → Location: ${r.headers.get('location')}`);
    } catch (e) {
      console.log(`ERR — ${path}: ${e.message}`);
    }
  }

  // =============================================
  // STEP 2: Check for GraphQL endpoint patterns
  // =============================================
  console.log('\n========== STEP 2: GraphQL endpoints ==========');
  const gqlEndpoints = [`${BASE}/graphql`, `${BASE}/api/graphql`, `${BASE}/_api/graphql`];
  for (const url of gqlEndpoints) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: {
          ...HEADERS,
          'Content-Type': 'application/json',
          Accept: '*/*',
        },
        body: JSON.stringify({ query: '{ __typename }' }),
      });
      console.log(`${r.status} — POST ${url}`);
      if (r.status !== 403) {
        const t = await r.text();
        console.log('  Response:', t.slice(0, 500));
      }
    } catch (e) {
      console.log(`ERR — ${url}: ${e.message}`);
    }
  }

  // =============================================
  // STEP 3: Full sitemap-products to understand IDs
  // =============================================
  console.log('\n========== STEP 3: Analyze product ID ranges ==========');
  const resp = await fetch(`${BASE}/sitemap-products.xml`, { headers: HEADERS });
  const xml = await resp.text();
  const allIds = [...xml.matchAll(/<loc>https:\/\/www\.myaeon2go\.com\/product\/(\d+)\//g)].map(
    (m) => parseInt(m[1]),
  );
  console.log(`Total products in sitemap: ${allIds.length}`);
  console.log(`Min ID: ${Math.min(...allIds)}`);
  console.log(`Max ID: ${Math.max(...allIds)}`);
  console.log(`Sample IDs:`, allIds.slice(0, 20));

  // =============================================
  // STEP 4: Fetch product page HTML via sitemap URL
  // =============================================
  console.log('\n========== STEP 4: Fetch product page ==========');
  try {
    const productResp = await fetch(`${BASE}/product/1083/cheese-slices-original`, {
      headers: HEADERS,
    });
    console.log(`Product page: ${productResp.status}`);
    if (productResp.ok) {
      const html = await productResp.text();
      console.log('Preview:', html.slice(0, 1000));
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  // =============================================
  // STEP 5: Try Algolia-style search API
  // =============================================
  console.log('\n========== STEP 5: Search APIs ==========');
  // Many e-commerce sites use Algolia. Let's check.
  const searchEndpoints = [
    `${BASE}/api/search?q=milk`,
    `${BASE}/_next/data/search.json?q=milk`,
    `${BASE}/search?q=milk`,
    `${BASE}/api/v1/products/search?q=milk`,
  ];
  for (const url of searchEndpoints) {
    try {
      const r = await fetch(url, {
        headers: { ...HEADERS, Accept: 'application/json' },
      });
      console.log(`${r.status} — ${url}`);
      if (r.ok) {
        const t = await r.text();
        console.log('  Response:', t.slice(0, 500));
      }
    } catch (e) {
      console.log(`ERR — ${url}: ${e.message}`);
    }
  }

  // =============================================
  // STEP 6: Look at sitemap-products for more sitemaps
  // =============================================
  console.log('\n========== STEP 6: Additional product sitemaps ==========');
  for (const n of [2, 3]) {
    const r = await fetch(`${BASE}/sitemap-products-${n}.xml`, { headers: HEADERS });
    console.log(`${r.status} — sitemap-products-${n}.xml`);
    if (r.ok) {
      const t = await r.text();
      const locs = t.match(/<loc>(.*?)<\/loc>/g) || [];
      console.log(`  Product URLs: ${locs.length}`);
    }
  }

  // =============================================
  // STEP 7: Try fetching via __NEXT_DATA__ JSON API
  // =============================================
  console.log('\n========== STEP 7: _next/data JSON routes ==========');
  // If it's a Next.js app, there might be JSON routes like /_next/data/{buildId}/...
  // Let's try some buildId patterns
  const nextDataPaths = [
    `${BASE}/_next/data/development/category/groceries.json`,
    `${BASE}/_next/data/product/1083.json`,
  ];
  for (const url of nextDataPaths) {
    try {
      const r = await fetch(url, { headers: HEADERS });
      console.log(`${r.status} — ${url}`);
    } catch (e) {
      console.log(`ERR: ${e.message}`);
    }
  }

  // =============================================
  // STEP 8: Analyze category sitemap deeply
  // =============================================
  console.log('\n========== STEP 8: All 227 categories ==========');
  const catResp = await fetch(`${BASE}/sitemap-categories.xml`, { headers: HEADERS });
  const catXml = await catResp.text();
  const catEntries = [
    ...catXml.matchAll(
      /<loc>https:\/\/www\.myaeon2go\.com\/products\/category\/(\d+)\/([^<]+)<\/loc>/g,
    ),
  ];
  console.log(`Categories parsed: ${catEntries.length}`);
  catEntries.slice(0, 50).forEach((m) => console.log(`  ${m[1]} → ${decodeURIComponent(m[2])}`));
}

main().catch(console.error);
