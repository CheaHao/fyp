/**
 * AEON — Check Spresso/Boxed platform API
 *
 * myaeon2go.com runs on Spresso (formerly Boxed) e-commerce platform.
 * Images are hosted at: catalog-assets-asia-southeast1.aeon-my-prod.e.spresso.com
 * Let's check if the API is accessible on that domain.
 */

async function main() {
  console.log('========== Spresso API exploration ==========');

  // Known Spresso domains
  const domains = [
    'https://aeon-my-prod.e.spresso.com',
    'https://api.aeon-my-prod.e.spresso.com',
    'https://graphql.aeon-my-prod.e.spresso.com',
    'https://gw.aeon-my-prod.e.spresso.com',
    'https://catalog.aeon-my-prod.e.spresso.com',
    'https://catalog-assets-asia-southeast1.aeon-my-prod.e.spresso.com',
  ];

  for (const domain of domains) {
    try {
      const r = await fetch(domain, {
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });
      console.log(`${r.status} — ${domain} (Location: ${r.headers.get('location') || 'none'})`);
    } catch (e) {
      console.log(`ERR — ${domain}: ${e.cause?.code || e.message}`);
    }
  }

  // Try the GraphQL endpoint on the Spresso API if available
  console.log('\n========== Try GraphQL on Spresso ==========');
  const gqlDomains = [
    'https://aeon-my-prod.e.spresso.com/api/graphql',
    'https://aeon-my-prod.e.spresso.com/graphql',
  ];

  for (const url of gqlDomains) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'Mozilla/5.0',
        },
        body: JSON.stringify({ query: '{ __typename }' }),
        signal: AbortSignal.timeout(10000),
      });
      console.log(`${r.status} — POST ${url}`);
      if (r.status < 500) {
        const t = await r.text();
        console.log('  Response:', t.slice(0, 500));
      }
    } catch (e) {
      console.log(`ERR — POST ${url}: ${e.cause?.code || e.message}`);
    }
  }

  // Try to decode the image URL base64 to understand bucket structure
  console.log('\n========== Decode image URL ==========');
  const parts = [
    'c3RvcmFnZS5nb29nbGVhcGlzLmNvbQ==',
    'YWVvbm1hbGF5c2lhLWJveGVkLXB1YmxpYw==',
    'U3VwZXJtYXJrZXQ=',
    'MTA0ODA2OF9uZXcx',
  ];
  console.log('Image URL parts (base64 decoded):');
  parts.forEach((p, i) => {
    const decoded = Buffer.from(p, 'base64').toString('utf-8');
    console.log(`  ${i}: ${p} → ${decoded}`);
  });

  // The direct GCS URL
  console.log('\n========== Try direct GCS URL ==========');
  const bucket = 'aeonmalaysia-boxed-public';
  const gcsUrl = `https://storage.googleapis.com/${bucket}/Supermarket/`;
  try {
    const r = await fetch(`${gcsUrl}?prefix=Supermarket&delimiter=/`, {
      signal: AbortSignal.timeout(10000),
    });
    console.log(`GCS: ${r.status}`);
    if (r.ok) {
      const t = await r.text();
      console.log('Content:', t.slice(0, 500));
    }
  } catch (e) {
    console.log(`GCS Error: ${e.message}`);
  }

  // Check Wayback for more API patterns
  console.log('\n========== CDX: Spresso/Boxed patterns ==========');
  try {
    const r = await fetch(
      'https://web.archive.org/cdx/search/cdx?url=*.aeon-my-prod.e.spresso.com/*&output=json&limit=20',
      {
        signal: AbortSignal.timeout(15000),
      },
    );
    if (r.ok) {
      const data = await r.json();
      const urls = [...new Set(data.slice(1).map((row) => row[2]))];
      console.log('Spresso URLs:', urls.slice(0, 20));
    }
  } catch (e) {
    console.log('CDX Error:', e.message);
  }
}

main().catch(console.error);
