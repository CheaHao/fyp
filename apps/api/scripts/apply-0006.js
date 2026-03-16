const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  try {
    // Check if match_candidate_product_id column already exists
    const colCheck = await pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'discovered_products' AND column_name = 'match_candidate_product_id'",
    );

    if (colCheck.rows.length > 0) {
      console.log('Column match_candidate_product_id already exists, skipping ALTER');
    } else {
      await pool.query(
        'ALTER TABLE "discovered_products" ADD COLUMN "match_candidate_product_id" uuid',
      );
      await pool.query(
        'ALTER TABLE "discovered_products" ADD CONSTRAINT "discovered_products_match_candidate_product_id_products_product_id_fk" FOREIGN KEY ("match_candidate_product_id") REFERENCES "products"("product_id") ON DELETE SET NULL ON UPDATE NO ACTION',
      );
      console.log('Added match_candidate_product_id column + FK');
    }

    // Seed categories (only if empty)
    const catCount = await pool.query('SELECT COUNT(*) FROM categories');
    if (parseInt(catCount.rows[0].count) === 0) {
      const cats = [
        'Fresh Foods',
        'Grocery',
        'Beverages',
        'Snacks & Confectionery',
        'Household',
        'Personal Care',
        'Baby & Kids',
        'Pet Care',
        'Bakery',
        'Chilled & Frozen',
        'Ready to Eat',
      ];
      for (const c of cats) {
        await pool.query(
          'INSERT INTO categories (category_id, category_name, parent_name) VALUES (gen_random_uuid(), $1, NULL)',
          [c],
        );
      }
      console.log('Seeded ' + cats.length + ' categories');
    } else {
      console.log('Categories already seeded (' + catCount.rows[0].count + ' rows)');
    }

    // Enable pg_trgm extension for fuzzy matching
    await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    console.log('pg_trgm extension enabled');

    // Verify
    const cats = await pool.query(
      'SELECT category_id, category_name FROM categories ORDER BY category_name',
    );
    console.log('\nCategories in DB:');
    cats.rows.forEach((r) => console.log('  ' + r.category_name + ' -> ' + r.category_id));

    // Show table counts
    const tables = [
      'products',
      'product_listings',
      'current_prices',
      'price_histories',
      'discovered_products',
      'categories',
      'supermarkets',
    ];
    console.log('\nTable row counts:');
    for (const t of tables) {
      const res = await pool.query('SELECT COUNT(*) FROM ' + t);
      console.log('  ' + t + ': ' + res.rows[0].count);
    }
  } catch (e) {
    console.error('Error:', e.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
