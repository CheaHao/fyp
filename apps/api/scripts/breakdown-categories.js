require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  const client = await pool.connect();

  // Fresh Foods breakdown
  const fresh = await client.query(`
    SELECT dp.category_hint, COUNT(DISTINCT p.product_id) as cnt
    FROM products p
    JOIN categories c ON c.category_id = p.category_id
    JOIN product_listings pl ON pl.product_id = p.product_id
    JOIN discovered_products dp ON dp.retailer_sku = pl.retailer_sku AND dp.supermarket_id = pl.supermarket_id
    WHERE c.category_name = 'Fresh Foods'
    GROUP BY dp.category_hint
    ORDER BY cnt DESC
  `);
  console.log(
    '\n=== Fresh Foods hints (' +
      fresh.rows.reduce((s, r) => s + parseInt(r.cnt), 0) +
      ' products) ===',
  );
  console.table(fresh.rows);

  // Grocery breakdown
  const grocery = await client.query(`
    SELECT dp.category_hint, COUNT(DISTINCT p.product_id) as cnt
    FROM products p
    JOIN categories c ON c.category_id = p.category_id
    JOIN product_listings pl ON pl.product_id = p.product_id
    JOIN discovered_products dp ON dp.retailer_sku = pl.retailer_sku AND dp.supermarket_id = pl.supermarket_id
    WHERE c.category_name = 'Grocery'
    GROUP BY dp.category_hint
    ORDER BY cnt DESC
  `);
  console.log(
    '\n=== Grocery hints (' +
      grocery.rows.reduce((s, r) => s + parseInt(r.cnt), 0) +
      ' products) ===',
  );
  console.table(grocery.rows);

  // Sample some product names in each hint bucket for Fresh Foods
  const freshSamples = await client.query(`
    SELECT dp.category_hint, p.name, p.brand
    FROM products p
    JOIN categories c ON c.category_id = p.category_id
    JOIN product_listings pl ON pl.product_id = p.product_id
    JOIN discovered_products dp ON dp.retailer_sku = pl.retailer_sku AND dp.supermarket_id = pl.supermarket_id
    WHERE c.category_name = 'Fresh Foods'
    ORDER BY dp.category_hint, random()
    LIMIT 30
  `);
  console.log('\n=== Fresh Foods samples ===');
  console.table(freshSamples.rows);

  // Sample some product names in each hint bucket for Grocery
  const grocerySamples = await client.query(`
    SELECT dp.category_hint, p.name, p.brand
    FROM products p
    JOIN categories c ON c.category_id = p.category_id
    JOIN product_listings pl ON pl.product_id = p.product_id
    JOIN discovered_products dp ON dp.retailer_sku = pl.retailer_sku AND dp.supermarket_id = pl.supermarket_id
    WHERE c.category_name = 'Grocery'
    ORDER BY dp.category_hint, random()
    LIMIT 40
  `);
  console.log('\n=== Grocery samples ===');
  console.table(grocerySamples.rows);

  client.release();
  await pool.end();
})();
