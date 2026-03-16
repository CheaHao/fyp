require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
const { Client } = require('pg');
const c = new Client({ connectionString: process.env.DATABASE_URL });

(async () => {
  await c.connect();

  // Find category_hint values for products that ended up with null category_id
  const r = await c.query(`
    SELECT dp.category_hint, COUNT(DISTINCT p.product_id) as product_count
    FROM discovered_products dp
    JOIN product_listings pl
      ON pl.retailer_sku = dp.retailer_sku
     AND pl.supermarket_id = dp.supermarket_id
    JOIN products p ON p.product_id = pl.product_id
    WHERE p.category_id IS NULL
    GROUP BY dp.category_hint
    ORDER BY product_count DESC
    LIMIT 30
  `);
  console.log('\n=== Category hints that produced NULL category_id ===');
  console.table(r.rows);

  // Total uncategorized
  const total = await c.query(`SELECT COUNT(*) FROM products WHERE category_id IS NULL`);
  console.log('Total uncategorized products:', total.rows[0].count);

  // Sample some hints to understand format
  const samples = await c.query(`
    SELECT DISTINCT dp.category_hint, dp.supermarket_id
    FROM discovered_products dp
    JOIN product_listings pl
      ON pl.retailer_sku = dp.retailer_sku
     AND pl.supermarket_id = dp.supermarket_id
    JOIN products p ON p.product_id = pl.product_id
    WHERE p.category_id IS NULL
    ORDER BY dp.category_hint
    LIMIT 50
  `);
  console.log('\n=== Sample unmapped hints with supermarket ===');
  console.table(samples.rows);

  await c.end();
})();
