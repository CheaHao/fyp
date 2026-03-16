const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  console.log('=== Table Row Counts ===');
  const tables = ['products', 'product_listings', 'current_prices', 'price_histories'];
  for (const t of tables) {
    const r = await pool.query('SELECT COUNT(*) FROM ' + t);
    console.log('  ' + t + ': ' + r.rows[0].count);
  }

  console.log('\n=== Discovered Products by Status ===');
  const statuses = await pool.query(
    'SELECT status, COUNT(*) FROM discovered_products GROUP BY status ORDER BY status',
  );
  statuses.rows.forEach((r) => console.log('  ' + r.status + ': ' + r.count));

  console.log('\n=== Products per Category ===');
  const cats = await pool.query(
    'SELECT c.category_name, COUNT(p.*) FROM categories c LEFT JOIN products p ON p.category_id = c.category_id GROUP BY c.category_name ORDER BY COUNT(p.*) DESC',
  );
  cats.rows.forEach((r) => console.log('  ' + (r.category_name || 'NULL') + ': ' + r.count));

  const uncategorized = await pool.query('SELECT COUNT(*) FROM products WHERE category_id IS NULL');
  console.log('  Uncategorized: ' + uncategorized.rows[0].count);

  console.log('\n=== Listings per Supermarket ===');
  const listings = await pool.query(
    'SELECT s.name, COUNT(pl.*) FROM supermarkets s LEFT JOIN product_listings pl ON pl.supermarket_id = s.supermarket_id GROUP BY s.name ORDER BY s.name',
  );
  listings.rows.forEach((r) => console.log('  ' + r.name + ': ' + r.count));

  console.log('\n=== Sample Products with Listings ===');
  const sample = await pool.query(
    `SELECT p.name, p.brand, p.unit_size, c.category_name,
            s.name as supermarket, pl.retailer_sku, cp.price
     FROM products p
     LEFT JOIN categories c ON c.category_id = p.category_id
     JOIN product_listings pl ON pl.product_id = p.product_id
     JOIN supermarkets s ON s.supermarket_id = pl.supermarket_id
     LEFT JOIN current_prices cp ON cp.product_listing_id = pl.product_listing_id
     LIMIT 5`,
  );
  sample.rows.forEach((r) => console.log('  ' + JSON.stringify(r)));

  await pool.end();
})();
