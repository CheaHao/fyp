// ─── Deduplicate products ────────────────────────────────────────────────────
//
// Many products were inserted multiple times (same name + brand + category_id)
// across different ingestion runs. This script merges duplicates by:
//
// 1. Picking a "keeper" per (name, brand, category_id) group:
//    - Prefer the row that has an image_url
//    - Then the earliest created_at
// 2. Reassigning all FK references from duplicates → keeper
// 3. Deleting the duplicate product rows
//
// Usage:  node scripts/deduplicate-products.js
//         node scripts/deduplicate-products.js --dry-run
// ─────────────────────────────────────────────────────────────────────────────

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const DRY_RUN = process.argv.includes('--dry-run');

async function main() {
  const client = await pool.connect();

  try {
    console.log(`Deduplicating products${DRY_RUN ? ' (DRY RUN)' : ''}...\n`);

    await client.query('BEGIN');

    // ── 1. Identify duplicate groups and pick keepers ──────────────────────
    // For each (name, brand, category_id) group with >1 row:
    //   keeper  = first element (has image preferred, then oldest)
    //   removes = remaining elements
    const { rows: stats } = await client.query(`
      WITH dupes AS (
        SELECT
          name, brand, category_id,
          array_agg(
            product_id
            ORDER BY (image_url IS NOT NULL) DESC, created_at ASC
          ) AS all_ids,
          COUNT(*) AS cnt
        FROM products
        GROUP BY name, brand, category_id
        HAVING COUNT(*) > 1
      )
      SELECT
        SUM(cnt - 1)    AS rows_to_remove,
        COUNT(*)         AS groups
      FROM dupes
    `);

    const groupCount = parseInt(stats[0].groups, 10);
    const removeCount = parseInt(stats[0].rows_to_remove, 10);
    console.log(`Found ${groupCount} duplicate groups, ${removeCount} rows to remove.\n`);

    if (removeCount === 0) {
      console.log('Nothing to do.');
      await client.query('ROLLBACK');
      return;
    }

    // ── 2. Build a mapping table: duplicate_id → keeper_id ────────────────
    await client.query(`
      CREATE TEMP TABLE _dedup_map AS
      WITH dupes AS (
        SELECT
          array_agg(
            product_id
            ORDER BY (image_url IS NOT NULL) DESC, created_at ASC
          ) AS all_ids
        FROM products
        GROUP BY name, brand, category_id
        HAVING COUNT(*) > 1
      )
      SELECT
        all_ids[1]           AS keeper_id,
        unnest(all_ids[2:])  AS dupe_id
      FROM dupes
    `);

    const {
      rows: [{ count: mapCount }],
    } = await client.query('SELECT COUNT(*) AS count FROM _dedup_map');
    console.log(`Dedup map built: ${mapCount} duplicate → keeper mappings.\n`);

    // ── 3. Reassign product_listings ──────────────────────────────────────
    const plResult = await client.query(`
      UPDATE product_listings pl
      SET product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE pl.product_id = dm.dupe_id
    `);
    console.log(`  product_listings reassigned: ${plResult.rowCount}`);

    // ── 4. Reassign price_predictions ────────────────────────────────────
    const ppResult = await client.query(`
      UPDATE price_predictions pp
      SET product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE pp.product_id = dm.dupe_id
    `);
    console.log(`  price_predictions reassigned: ${ppResult.rowCount}`);

    // ── 5. Reassign aid_product_eligibility ──────────────────────────────
    // Delete potential conflicts first (keeper already has eligibility row)
    await client.query(`
      DELETE FROM aid_product_eligibility ape
      USING _dedup_map dm
      WHERE ape.product_id = dm.dupe_id
        AND EXISTS (
          SELECT 1 FROM aid_product_eligibility k
          WHERE k.product_id = dm.keeper_id
            AND k.aid_program_id = ape.aid_program_id
        )
    `);
    const aidResult = await client.query(`
      UPDATE aid_product_eligibility ape
      SET product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE ape.product_id = dm.dupe_id
    `);
    console.log(`  aid_product_eligibility reassigned: ${aidResult.rowCount}`);

    // ── 6. Reassign discovered_products match_candidate ──────────────────
    const dpResult = await client.query(`
      UPDATE discovered_products dp
      SET match_candidate_product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE dp.match_candidate_product_id = dm.dupe_id
    `);
    console.log(`  discovered_products reassigned: ${dpResult.rowCount}`);

    // ── 7. Reassign alert_rules ─────────────────────────────────────────
    const arResult = await client.query(`
      UPDATE alert_rules ar
      SET product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE ar.product_id = dm.dupe_id
    `);
    console.log(`  alert_rules reassigned: ${arResult.rowCount}`);

    // ── 8. Reassign product_opendosm_mappings ───────────────────────────
    await client.query(`
      DELETE FROM product_opendosm_mappings pom
      USING _dedup_map dm
      WHERE pom.product_id = dm.dupe_id
        AND EXISTS (
          SELECT 1 FROM product_opendosm_mappings k
          WHERE k.product_id = dm.keeper_id
            AND k.item_code = pom.item_code
        )
    `);
    const pomResult = await client.query(`
      UPDATE product_opendosm_mappings pom
      SET product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE pom.product_id = dm.dupe_id
    `);
    console.log(`  product_opendosm_mappings reassigned: ${pomResult.rowCount}`);

    // ── 9. Reassign spending_items & cart_items (0 expected but safe) ────
    const siResult = await client.query(`
      UPDATE spending_items si
      SET product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE si.product_id = dm.dupe_id
    `);
    console.log(`  spending_items reassigned: ${siResult.rowCount}`);

    const ciResult = await client.query(`
      UPDATE cart_items ci
      SET product_id = dm.keeper_id
      FROM _dedup_map dm
      WHERE ci.product_id = dm.dupe_id
    `);
    console.log(`  cart_items reassigned: ${ciResult.rowCount}`);

    // ── 10. Delete duplicate product rows ────────────────────────────────
    const delResult = await client.query(`
      DELETE FROM products p
      USING _dedup_map dm
      WHERE p.product_id = dm.dupe_id
    `);
    console.log(`\n  Products deleted: ${delResult.rowCount}`);

    // ── 11. Update search vectors for keepers ────────────────────────────
    await client.query(`
      UPDATE products p
      SET search_vector = to_tsvector('english',
        coalesce(p.name, '') || ' ' ||
        coalesce(p.brand, '') || ' ' ||
        coalesce(p.unit_label, '')
      )
      WHERE p.product_id IN (SELECT DISTINCT keeper_id FROM _dedup_map)
    `);
    console.log('  Search vectors refreshed for keepers.');

    await client.query('DROP TABLE IF EXISTS _dedup_map');

    if (DRY_RUN) {
      await client.query('ROLLBACK');
      console.log('\n🔄 DRY RUN — rolled back all changes.');
    } else {
      await client.query('COMMIT');
      console.log('\n✅ Deduplication committed.');
    }

    // Final count
    const {
      rows: [{ total, unique_names }],
    } = await client.query(
      'SELECT COUNT(*) AS total, COUNT(DISTINCT name) AS unique_names FROM products',
    );
    console.log(`\nProducts remaining: ${total} (${unique_names} unique names)`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Deduplication failed:', err);
  process.exit(1);
});
