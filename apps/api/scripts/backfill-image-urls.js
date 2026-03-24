// ─── Backfill image_url from discovered_products → products ─────────────────
//
// discovered_products has image_url from scrapers, but the seed script never
// carried it over to the canonical products table. This script joins through
// product_listings (product_id + supermarket_id + retailer_sku) to find the
// best image_url for each product and backfill it.
//
// Usage:  node scripts/backfill-image-urls.js
// ─────────────────────────────────────────────────────────────────────────────

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  console.log('Backfilling image_url from discovered_products → products ...');

  // Update products that have NULL image_url by finding a matching
  // discovered_product via product_listings (same supermarket + retailer_sku).
  const result = await pool.query(`
    UPDATE products p
    SET image_url = sub.image_url,
        updated_at = NOW()
    FROM (
      SELECT DISTINCT ON (pl.product_id)
             pl.product_id,
             dp.image_url
      FROM product_listings pl
      JOIN discovered_products dp
        ON dp.supermarket_id = pl.supermarket_id
       AND dp.retailer_sku   = pl.retailer_sku
      WHERE dp.image_url IS NOT NULL
        AND dp.image_url <> ''
      ORDER BY pl.product_id, dp.updated_at DESC
    ) sub
    WHERE p.product_id = sub.product_id
      AND p.image_url IS NULL
  `);

  console.log(`Updated ${result.rowCount} products with image_url.`);

  // Report remaining products without images
  const remaining = await pool.query(
    `SELECT COUNT(*) AS cnt FROM products WHERE image_url IS NULL`,
  );
  console.log(`Products still without image_url: ${remaining.rows[0].cnt}`);

  await pool.end();
  console.log('Done.');
}

main().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
