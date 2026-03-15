/**
 * AEON / myaeon2go.com — Exploration v4
 *
 * DataDome blocks all direct HTTP. Let's try:
 * 1. Google Cache / webcache
 * 2. Wayback Machine API (to see the real page structure)
 * 3. Specific headers that DataDome might allow
 * 4. Check if there's an HappyFresh / Storehub / other platform API
 */

const BASE = 'https://www.myaeon2go.com';

async function fetchSafe(url, opts = {}) {
  try {
    const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(10000) });
    return r;
  } catch (e) {
    return {
      status: 'ERR',
      statusText: e.cause?.code || e.message,
      text: async () => '',
      ok: false,
      headers: new Map(),
    };
  }
}

async function main() {
  // =============================================
  // STEP 1: Try Wayback Machine CDX API to find API calls
  // =============================================
  console.log('========== STEP 1: Wayback Machine CDX — find API calls ==========');
  try {
    const cdxUrl =
      'https://web.archive.org/cdx/search/cdx?url=myaeon2go.com/api/*&output=json&limit=30';
    const r = await fetch(cdxUrl, { signal: AbortSignal.timeout(15000) });
    console.log(`CDX: ${r.status}`);
    if (r.ok) {
      const data = await r.json();
      console.log('API paths captured:');
      data.slice(0, 20).forEach((row) => console.log(`  ${row[2]} — ${row[1]}`));
    }
  } catch (e) {
    console.log('CDX Error:', e.message);
  }

  // Also check for any XHR/fetch API patterns
  try {
    const cdxUrl2 =
      'https://web.archive.org/cdx/search/cdx?url=myaeon2go.com/*api*&output=json&limit=30&matchType=domain';
    const r = await fetch(cdxUrl2, { signal: AbortSignal.timeout(15000) });
    console.log(`CDX domain: ${r.status}`);
    if (r.ok) {
      const data = await r.json();
      const uniqueUrls = [...new Set(data.slice(1).map((row) => row[2]))];
      console.log('Unique API URLs:');
      uniqueUrls.slice(0, 30).forEach((u) => console.log(`  ${u}`));
    }
  } catch (e) {
    console.log('CDX Error:', e.message);
  }

  // =============================================
  // STEP 2: Check Wayback for cached pages to see the tech stack
  // =============================================
  console.log('\n========== STEP 2: Wayback Machine — cached page ==========');
  try {
    const wbUrl =
      'https://web.archive.org/web/2024/https://www.myaeon2go.com/products/category/6528959/grocery';
    const r = await fetch(wbUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15000),
    });
    console.log(`Wayback: ${r.status} — ${r.url}`);
    if (r.ok) {
      const html = await r.text();
      console.log('HTML length:', html.length);

      // Look for Next.js
      if (html.includes('__NEXT_DATA__')) {
        console.log('IS NEXT.JS APP!');
        const nd = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
        if (nd) {
          const data = JSON.parse(nd[1]);
          console.log('Build ID:', data.buildId);
          console.log('Page:', data.page);
          const pp = data.props?.pageProps;
          if (pp) {
            console.log('PageProps keys:', Object.keys(pp));
            console.log(
              'PageProps (first 3000 chars):',
              JSON.stringify(pp, null, 2).slice(0, 3000),
            );
          }
        }
      }

      // Look for any API URLs
      const apiHits = html.match(/https?:\/\/[^\s"'<>]+api[^\s"'<>]*/gi) || [];
      console.log('API URLs in cached page:', [...new Set(apiHits)].slice(0, 15));

      // Look for script sources to identify platform
      const scripts = html.match(/src="([^"]+\.js)"/g) || [];
      console.log('Script sources:', scripts.slice(0, 10));

      // Look for meta tags / platform hints
      const generators = html.match(/<meta[^>]+generator[^>]+>/gi) || [];
      console.log('Generator meta:', generators);

      // Data attributes
      const dataAttrs = html.match(/data-[\w-]+="[^"]*"/g) || [];
      console.log('Data attributes:', [...new Set(dataAttrs)].slice(0, 20));
    }
  } catch (e) {
    console.log('Wayback Error:', e.message);
  }

  // =============================================
  // STEP 3: Check for specific platform patterns
  // =============================================
  console.log('\n========== STEP 3: Platform detection via CDX ==========');
  const platformChecks = [
    'myaeon2go.com/graphql',
    'myaeon2go.com/_next/*',
    'myaeon2go.com/static/*',
    'myaeon2go.com/pub/*',
  ];
  for (const pattern of platformChecks) {
    try {
      const r = await fetch(
        `https://web.archive.org/cdx/search/cdx?url=${pattern}&output=json&limit=5`,
        {
          signal: AbortSignal.timeout(10000),
        },
      );
      if (r.ok) {
        const data = await r.json();
        if (data.length > 1) {
          console.log(`${pattern}: ${data.length - 1} results`);
          data.slice(1, 4).forEach((row) => console.log(`  ${row[1]} — ${row[3]} — ${row[4]}`));
        }
      }
    } catch (e) {
      console.log(`CDX ${pattern}: ${e.message}`);
    }
  }

  // =============================================
  // STEP 4: Try different approaches to bypass DataDome
  // =============================================
  console.log('\n========== STEP 4: Alternative request approaches ==========');

  // Try with Sec-CH-UA headers (looks more like a real browser)
  try {
    const r = await fetch(`${BASE}/product/1083/cheese-slices-original`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,ms;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Sec-CH-UA': '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
        'Sec-CH-UA-Mobile': '?0',
        'Sec-CH-UA-Platform': '"Windows"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
      },
    });
    console.log(`Full browser headers: ${r.status}`);
    if (r.ok) {
      const html = await r.text();
      console.log('HTML length:', html.length);
      console.log('Preview:', html.slice(0, 500));
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  // =============================================
  // STEP 5: Check other sitemaps for data-rich entries
  // =============================================
  console.log('\n========== STEP 5: Sitemap product data analysis ==========');
  // Check if sitemaps have extra data like lastmod, images, etc.
  const sResp = await fetch(`${BASE}/sitemap-products.xml`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const sXml = await sResp.text();

  // Check for image:loc (sitemaps can include images)
  const images = sXml.match(/<image:loc>(.*?)<\/image:loc>/g) || [];
  console.log('Image URLs in sitemap:', images.length);
  images.slice(0, 5).forEach((i) => console.log('  ', i));

  // Check full XML structure of first few entries
  const firstEntry = sXml.match(/<url>[\s\S]*?<\/url>/)?.[0];
  console.log('\nFirst sitemap entry structure:');
  console.log(firstEntry?.slice(0, 500));

  // Check for price/data extensions
  const hasPrice = sXml.includes('price');
  const hasDataExt = sXml.includes('xmlns:product') || sXml.includes('xmlns:data');
  console.log('\nHas price data:', hasPrice);
  console.log('Has data extensions:', hasDataExt);
}

main().catch(console.error);
