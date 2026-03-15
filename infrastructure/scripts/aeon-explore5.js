/**
 * AEON / myaeon2go.com — GraphQL API investigation
 *
 * Discovery: /api/graphql endpoint exists (captured in Wayback).
 * Now: fetch cached responses to understand schema, and try direct access.
 */

async function main() {
  // =============================================
  // STEP 1: Fetch cached GraphQL response from Wayback
  // =============================================
  console.log('========== STEP 1: Wayback cached GraphQL ==========');
  const timestamps = ['20250105054908', '20240831133036', '20240729015236', '20240707124844'];

  for (const ts of timestamps) {
    try {
      const url = `https://web.archive.org/web/${ts}if_/https://myaeon2go.com/api/graphql`;
      const r = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(15000),
      });
      console.log(`\n${ts}: ${r.status}`);
      if (r.ok) {
        const text = await r.text();
        console.log('Response length:', text.length);
        console.log('Response preview:', text.slice(0, 3000));

        try {
          const json = JSON.parse(text);
          console.log('\nParsed JSON keys:', Object.keys(json));
          if (json.data) console.log('Data keys:', Object.keys(json.data));
          // Full dump for first successful one
          console.log('\nFull response:', JSON.stringify(json, null, 2).slice(0, 5000));
          break; // Got one, that's enough
        } catch {
          // Not JSON, check what it is
          if (text.includes('__NEXT_DATA__')) {
            console.log('Contains __NEXT_DATA__ - this is HTML');
          }
        }
      }
    } catch (e) {
      console.log(`${ts}: ${e.message}`);
    }
  }

  // =============================================
  // STEP 2: Fetch cached locale file for API hints
  // =============================================
  console.log('\n\n========== STEP 2: Wayback cached locale JSON ==========');
  try {
    const url =
      'https://web.archive.org/web/20250510060948if_/https://myaeon2go.com/api/locales/en/common.json';
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15000),
    });
    console.log(`Locale: ${r.status}`);
    if (r.ok) {
      const text = await r.text();
      console.log('Length:', text.length);
      // Look for API-related keys
      try {
        const json = JSON.parse(text);
        const keys = Object.keys(json);
        console.log('Top-level keys:', keys.slice(0, 30));
        // Look for product/category related keys
        const prodKeys = keys.filter((k) => k.match(/product|category|price|cart|search|api/i));
        console.log('Product/API keys:', prodKeys);
        // Print sample values
        prodKeys.slice(0, 10).forEach((k) => {
          const val = typeof json[k] === 'object' ? JSON.stringify(json[k]).slice(0, 200) : json[k];
          console.log(`  ${k}: ${val}`);
        });
      } catch {
        console.log('Preview:', text.slice(0, 2000));
      }
    }
  } catch (e) {
    console.log('Error:', e.message);
  }

  // =============================================
  // STEP 3: Try GraphQL directly with various approaches
  // =============================================
  console.log('\n\n========== STEP 3: Direct GraphQL attempts ==========');

  const BASE = 'https://www.myaeon2go.com';

  // Simple introspection
  const queries = [
    { name: '__typename', query: '{ __typename }' },
    { name: 'categories', query: '{ categories { id name } }' },
    { name: 'products', query: '{ products(first: 1) { id name } }' },
  ];

  // Try with different header combinations
  const headerSets = [
    {
      name: 'Standard',
      headers: {
        'Content-Type': 'application/json',
        Accept: '*/*',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Origin: 'https://www.myaeon2go.com',
        Referer: 'https://www.myaeon2go.com/',
      },
    },
    {
      name: 'XHR-like',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Origin: 'https://www.myaeon2go.com',
        Referer: 'https://www.myaeon2go.com/products/category/6528959/grocery',
        'X-Requested-With': 'XMLHttpRequest',
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'same-origin',
      },
    },
  ];

  for (const hs of headerSets) {
    console.log(`\n--- ${hs.name} headers ---`);
    for (const q of queries) {
      try {
        const r = await fetch(`${BASE}/api/graphql`, {
          method: 'POST',
          headers: hs.headers,
          body: JSON.stringify({ query: q.query }),
          signal: AbortSignal.timeout(10000),
        });
        console.log(`${q.name}: ${r.status}`);
        if (r.status !== 403) {
          const t = await r.text();
          console.log('  Response:', t.slice(0, 500));
        }
      } catch (e) {
        console.log(`${q.name}: ${e.message}`);
      }
    }
  }

  // =============================================
  // STEP 4: Search for more API patterns in Wayback
  // =============================================
  console.log('\n\n========== STEP 4: More Wayback CDX patterns ==========');
  const cdxPatterns = ['myaeon2go.com/api/*', 'myaeon2go.com/_next/data/*'];

  for (const pattern of cdxPatterns) {
    try {
      const r = await fetch(
        `https://web.archive.org/cdx/search/cdx?url=${pattern}&output=json&limit=50&matchType=prefix`,
        {
          signal: AbortSignal.timeout(15000),
        },
      );
      if (r.ok) {
        const data = await r.json();
        const urls = [...new Set(data.slice(1).map((row) => row[2]))];
        console.log(`\n${pattern} — ${urls.length} unique URLs:`);
        urls.forEach((u) => console.log(`  ${u}`));
      }
    } catch (e) {
      console.log(`${pattern}: ${e.message}`);
    }
  }

  // =============================================
  // STEP 5: Try getting cached _next/data pages
  // =============================================
  console.log('\n\n========== STEP 5: Wayback _next/data ==========');
  try {
    const cdx = await fetch(
      `https://web.archive.org/cdx/search/cdx?url=myaeon2go.com/_next/*&output=json&limit=20&filter=mimetype:application/json`,
      {
        signal: AbortSignal.timeout(15000),
      },
    );
    if (cdx.ok) {
      const data = await cdx.json();
      console.log('Next.js JSON routes:', data.length - 1);
      const entries = data.slice(1);
      for (const entry of entries.slice(0, 5)) {
        console.log(`\n  URL: ${entry[2]}`);
        console.log(`  Timestamp: ${entry[1]}`);
        try {
          const r = await fetch(`https://web.archive.org/web/${entry[1]}if_/${entry[2]}`, {
            signal: AbortSignal.timeout(10000),
          });
          if (r.ok) {
            const t = await r.text();
            console.log(`  Response: ${t.slice(0, 1000)}`);
          }
        } catch (e) {
          console.log(`  Fetch error: ${e.message}`);
        }
      }
    }
  } catch (e) {
    console.log('Error:', e.message);
  }
}

main().catch(console.error);
