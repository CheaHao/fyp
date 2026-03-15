// Explore Mydin website — Vue Storefront 2 + Magento GraphQL backend
// Discovered endpoints:
//   middlewareBase: https://myapi.mydin.my/
//   graphqlBaseUrl: https://mymgtbe.mydin.my/graphql
//   apiBase:        https://mymgtbe.mydin.my
//   CMS:            https://mycms.mydin.my/
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function fetchPage(url) {
  console.log(`\n=== Fetching: ${url} ===`);
  const r = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  const t = await r.text();
  console.log('STATUS:', r.status, 'FINAL URL:', r.url, 'LEN:', t.length);

  const title = t.match(/<title>(.*?)<\/title>/i);
  console.log('TITLE:', title?.[1]?.trim());

  // Detect frameworks
  const fws = [
    '__NEXT',
    '__NUXT',
    'react',
    'vue',
    'angular',
    'shopify',
    'magento',
    'woocommerce',
    'wordpress',
    'prestashop',
    'opencart',
    'vtex',
    'bigcommerce',
    'saleor',
    'medusa',
  ];
  fws.forEach((fw) => {
    if (t.toLowerCase().includes(fw.toLowerCase())) console.log('FW:', fw);
  });

  // Detect generator
  const gen = t.match(/meta[^>]*generator[^>]*content=["']([^"']*)/i);
  if (gen) console.log('GENERATOR:', gen[1]);

  // Find URLs/APIs in page source
  const urls = t.match(/https?:\/\/[a-z0-9._-]+\.[a-z]{2,}[a-z0-9/._?&=-]*/gi);
  if (urls) {
    const unique = [...new Set(urls)].filter(
      (u) =>
        !u.includes('google') &&
        !u.includes('facebook') &&
        !u.includes('fonts.') &&
        !u.includes('gstatic') &&
        !u.includes('cloudflare'),
    );
    console.log('\nAPI/URLs found (' + unique.length + '):');
    unique.slice(0, 40).forEach((u) => console.log(' ', u));
  }

  // Check for script tags with data
  const dataScripts = [...t.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const ds of dataScripts) {
    if (ds[1].includes('__NEXT_DATA__') || ds[1].includes('window.__')) {
      console.log('\n--- Data script found (first 2000 chars): ---');
      console.log(ds[1].slice(0, 2000));
    }
  }

  return t;
}

async function fetchJson(url) {
  console.log(`\n=== Fetching JSON: ${url} ===`);
  const r = await fetch(url, {
    headers: { ...headers, Accept: 'application/json' },
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
  });
  const t = await r.text();
  console.log('STATUS:', r.status, 'LEN:', t.length);
  try {
    const j = JSON.parse(t);
    console.log(JSON.stringify(j, null, 2).slice(0, 5000));
    return j;
  } catch {
    console.log('NOT JSON:', t.slice(0, 2000));
    return null;
  }
}

(async () => {
  // === DISCOVERY: Mydin uses Vue Storefront 2 + Magento 2 ===
  // Middleware: https://myapi.mydin.my/magento/products (POST, JSON body)
  // GraphQL:   https://mymgtbe.mydin.my/graphql (Magento 2 GraphQL)
  // All Products category uid = 54, ~8000+ products

  // Step 1: Get categories with uid via GraphQL
  console.log('\n========== STEP 1: Categories via GraphQL ==========');
  try {
    const catQuery = {
      query: `{
        categories(filters: { parent_id: { eq: "2" } }) {
          items {
            uid
            id
            name
            url_key
            url_path
            product_count
            children {
              uid
              id
              name
              url_key
              url_path
              product_count
              children {
                uid
                id
                name
                url_key
                url_path
                product_count
              }
            }
          }
        }
      }`,
    };
    const r = await fetch('https://mymgtbe.mydin.my/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Store: 'default' },
      body: JSON.stringify(catQuery),
      signal: AbortSignal.timeout(20000),
    });
    const j = await r.json();
    // Print the Menu category (id=103) children in detail
    const menu = j.data?.categories?.items?.find((i) => i.name === 'Menu');
    if (menu) {
      console.log('Menu children:');
      for (const child of menu.children || []) {
        console.log(
          `  ${child.name} (uid=${child.uid}, id=${child.id}, url_key=${child.url_key}, count=${child.product_count})`,
        );
        for (const sub of child.children || []) {
          console.log(
            `    └─ ${sub.name} (uid=${sub.uid}, id=${sub.id}, url_key=${sub.url_key}, count=${sub.product_count})`,
          );
        }
      }
    }
  } catch (e) {
    console.log('ERR:', e.message);
  }

  // Step 2: Get products via GraphQL with category_uid filter
  console.log('\n========== STEP 2: Products via GraphQL ==========');
  try {
    const prodQuery = {
      query: `{
        products(
          filter: { category_uid: { eq: "NTQ=" } }
          pageSize: 3
          currentPage: 1
          sort: { position: ASC }
        ) {
          total_count
          items {
            uid
            sku
            name
            url_key
            stock_status
            price_range {
              minimum_price {
                regular_price { value currency }
                final_price { value currency }
                discount { amount_off percent_off }
              }
            }
            categories {
              uid
              name
              url_path
            }
            small_image { url label }
            thumbnail { url label }
          }
          page_info {
            current_page
            page_size
            total_pages
          }
        }
      }`,
    };
    const r = await fetch('https://mymgtbe.mydin.my/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Store: 'default' },
      body: JSON.stringify(prodQuery),
      signal: AbortSignal.timeout(20000),
    });
    const j = await r.json();
    console.log('Total:', j.data?.products?.total_count);
    console.log('Page info:', JSON.stringify(j.data?.products?.page_info));
    console.log('Sample items:', JSON.stringify(j.data?.products?.items, null, 2).slice(0, 3000));
  } catch (e) {
    console.log('GraphQL Products ERR:', e.message);
  }

  // Step 3: Verify VSF middleware /magento/products with params
  console.log('\n========== STEP 3: VSF Middleware /magento/products ==========');
  try {
    const r = await fetch('https://myapi.mydin.my/magento/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        filter: { category_uid: { eq: 'NTQ=' } },
        pageSize: 3,
        currentPage: 1,
        sort: { position: 'ASC' },
      }),
      signal: AbortSignal.timeout(20000),
    });
    const j = await r.json();
    console.log('Total:', j.data?.products?.total_count);
    console.log('Page info:', JSON.stringify(j.data?.products?.page_info));
    console.log('Items[0]:', JSON.stringify(j.data?.products?.items?.[0], null, 2)?.slice(0, 2000));
  } catch (e) {
    console.log('VSF ERR:', e.message);
  }

  // Step 4: Test pagination limits
  console.log('\n========== STEP 4: Pagination limit test (pageSize=50) ==========');
  try {
    const prodQuery = {
      query: `{
        products(
          filter: { category_uid: { eq: "NTQ=" } }
          pageSize: 50
          currentPage: 1
        ) {
          total_count
          items { sku name }
          page_info { current_page page_size total_pages }
        }
      }`,
    };
    const r = await fetch('https://mymgtbe.mydin.my/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Store: 'default' },
      body: JSON.stringify(prodQuery),
      signal: AbortSignal.timeout(20000),
    });
    const j = await r.json();
    console.log('Total:', j.data?.products?.total_count);
    console.log('Returned items:', j.data?.products?.items?.length);
    console.log('Page info:', JSON.stringify(j.data?.products?.page_info));
  } catch (e) {
    console.log('ERR:', e.message);
  }
})();
