// ─── Deduplicate product_listings ────────────────────────────────────────────
//
// After the product dedup script reassigned product_listings FKs, some
// (product_id, supermarket_id) pairs now have multiple listing rows.
//
// This script:
//   1. Picks a keeper per (product_id, supermarket_id) (prefer is_active=true, then oldest)
//   2. Reassigns current_prices and price_histories to the keeper listing
//   3. Deletes duplicate listing rows
//
// Usage:  node scripts/deduplicate-listings.js
//         node scripts/deduplicate-listings.js --dry-run
// ─────────────────────────────────────────────────────────────────────────────

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const DRY_RUN = process.argv.includes('--dry-run');

async function main() {
  const client = await pool.connect();

  try {
    console.log(`Deduplicating product_listings${DRY_RUN ? ' (DRY RUN)' : ''}...\n`);

    await client.query('BEGIN');

    // Count duplicates
    const {
      rows: [stats],
    } = await client.query(`
      SELECT
        COUNT(*) FILTER (WHERE cnt > 1) AS dup_groups,
        SUM(cnt - 1) FILTER (WHERE cnt > 1) AS rows_to_remove
      FROM (
        SELECT product_id, supermarket_id, COUNT(*) AS cnt
        FROM product_listings
        GROUP BY product_id, supermarket_id
      ) sub
    `);

    const dupGroups = parseInt(stats.dup_groups || '0', 10);
    const removeCount = parseInt(stats.rows_to_remove || '0', 10);
    console.log(
      `Found ${dupGroups} duplicate (product, supermarket) groups, ${removeCount} listings to remove.\n`,
    );

    if (removeCount === 0) {
      console.log('Nothing to do.');
      await client.query('ROLLBACK');
      return;
    }

    // Build mapping: dupe_listing_id → keeper_listing_id
    // Keeper = is_active=true preferred, then oldest created_at
    // Uses ROW_NUMBER() window function — single table scan
    await client.query(`
      CREATE TEMP TABLE _listing_map AS
      WITH ranked AS (
        SELECT
          product_listing_id,
          product_id,
          supermarket_id,
          ROW_NUMBER() OVER (
            PARTITION BY product_id, supermarket_id
            ORDER BY is_active DESC, created_at ASC
          ) AS rn
        FROM product_listings
      ),
      keepers AS (
        SELECT product_id, supermarket_id, product_listing_id AS keeper_id
        FROM ranked WHERE rn = 1
      )
      SELECT
        r.product_listing_id AS dupe_id,
        k.keeper_id
      FROM ranked r
      JOIN keepers k
        ON k.product_id = r.product_id
       AND k.supermarket_id = r.supermarket_id
      WHERE r.rn > 1
    `);

    const {
      rows: [{ count: mapCount }],
    } = await client.query('SELECT COUNT(*) AS count FROM _listing_map');
    console.log(`Listing dedup map built: ${mapCount} duplicate → keeper mappings.\n`);

    // Reassign current_prices (skip if keeper already has one — keep the most recent)
    await client.query(`
      DELETE FROM current_prices cp
      USING _listing_map lm
      WHERE cp.product_listing_id = lm.dupe_id
        AND EXISTS (
          SELECT 1 FROM current_prices k
          WHERE k.product_listing_id = lm.keeper_id
        )
    `);
    const cpResult = await client.query(`
      UPDATE current_prices cp
      SET product_listing_id = lm.keeper_id
      FROM _listing_map lm
      WHERE cp.product_listing_id = lm.dupe_id
    `);
    console.log(`  current_prices reassigned: ${cpResult.rowCount}`);

    // Reassign price_histories
    const phResult = await client.query(`
      UPDATE price_histories ph
      SET product_listing_id = lm.keeper_id
      FROM _listing_map lm
      WHERE ph.product_listing_id = lm.dupe_id
    `);
    console.log(`  price_histories reassigned: ${phResult.rowCount}`);

    // Delete duplicate listings
    const delResult = await client.query(`
      DELETE FROM product_listings pl
      USING _listing_map lm
      WHERE pl.product_listing_id = lm.dupe_id
    `);
    console.log(`\n  Listings deleted: ${delResult.rowCount}`);

    await client.query('DROP TABLE IF EXISTS _listing_map');

    if (DRY_RUN) {
      await client.query('ROLLBACK');
      console.log('\n🔄 DRY RUN — rolled back all changes.');
    } else {
      await client.query('COMMIT');
      console.log('\n✅ Listing deduplication committed.');
    }

    const {
      rows: [{ total }],
    } = await client.query('SELECT COUNT(*) AS total FROM product_listings');
    console.log(`\nProduct listings remaining: ${total}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Listing deduplication failed:', err);
  process.exit(1);
});
