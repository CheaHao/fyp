// Explore the Lotus BFF API - check totals and pagination
const headers = { 'Accept-Language': 'en', Accept: 'application/json' };

(async () => {
  // Get categories list (level 2)
  const catResp = await fetch(
    'https://api-o2o.lotuss.com.my/lotuss-mobile-bff/product/v1/categories/4?websiteCode=malaysia_hy',
    { headers },
  );
  const catData = await catResp.json();
  const cats = catData.data.children.filter((c) => !c.hleCategory && !c.b2bCategory);
  console.log('All categories:');
  for (const c of cats) {
    console.log(` - ${c.name} (id=${c.id}, urlKey=${c.urlKey})`);
  }

  // Check product count per main category
  const mainCats = [
    'grocery',
    'fresh-produce',
    'beverages',
    'household',
    'chilled-frozen',
    'health-beauty',
    'baby',
    'bakery',
    'meat-poultry',
    'pets',
    'snacks',
  ];
  for (const cat of mainCats.slice(0, 5)) {
    const q = JSON.stringify({
      offset: 0,
      limit: 1,
      filter: { categoryUrlKey: cat },
      websiteCode: 'malaysia_hy',
    });
    const resp = await fetch(
      `https://api-o2o.lotuss.com.my/lotuss-mobile-bff/product/v2/products?q=${encodeURIComponent(q)}`,
      { headers },
    );
    const data = await resp.json();
    console.log(
      `${cat}: total=${data.meta?.total || data.data?.total || 'unknown'}, meta=${JSON.stringify(data.meta)}`,
    );
  }

  // Test large limit (can we get 100 at a time?)
  const q = JSON.stringify({
    offset: 0,
    limit: 100,
    filter: { categoryUrlKey: 'grocery' },
    websiteCode: 'malaysia_hy',
  });
  const resp = await fetch(
    `https://api-o2o.lotuss.com.my/lotuss-mobile-bff/product/v2/products?q=${encodeURIComponent(q)}`,
    { headers },
  );
  const data = await resp.json();
  console.log(
    '\n100 limit test: returned',
    data.data?.length,
    'products, meta:',
    JSON.stringify(data.meta),
  );
})();
