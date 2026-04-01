// ─── Comprehensive Deduplication Script ──────────────────────────────────────
//
// Merges duplicate products and listings while preserving ALL price history.
//
// Four phases:
//   Phase 0: Clean up retailer-polluted brand names
//            - Brands like "Jaya Grocer | Online Store KL" are store names, not
//              product brands. Set these to NULL so Phase 1 can merge properly.
//
//   Phase 1: Deduplicate products by (LOWER(TRIM(name)), normalized_brand)
//            - Keeper: prefer row with real brand > image_url > most price_histories > oldest
//            - Reassign all FK references (product_listings, price_predictions,
//              aid_product_eligibility, discovered_products, alert_rules,
//              product_opendosm_mappings, spending_items, cart_items)
//            - Delete duplicate product rows
//
//   Phase 2: Deduplicate product_listings by (retailer_sku, supermarket_id)
//            - Keeper: prefer is_active=true, then most price_histories, then oldest
//            - Reassign current_prices and price_histories to keeper
//            - Delete duplicate listing rows
//
//   Phase 3: Deduplicate product_listings by (product_id, supermarket_id)
//            - Same logic as Phase 2 for any remaining duplicates after product merge
//
// IMPORTANT: ALL price_history rows are reassigned, never deleted.
//
// Usage:  cd apps/api && node scripts/deduplicate-all.js
//         cd apps/api && node scripts/deduplicate-all.js --dry-run
// ─────────────────────────────────────────────────────────────────────────────

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const DRY_RUN = process.argv.includes('--dry-run');

async function phase0_cleanRetailerBrands(client) {
  console.log('═══ PHASE 0: Clean Retailer-Polluted Brand Names ═══\n');

  // Brands containing " | " are store/seller identifiers from Shopify's vendor field,
  // not actual product brands. e.g. "Jaya Grocer | Online Store KL"
  const { rows: [{ count: pipeCount }] } = await client.query(`
    SELECT COUNT(*) AS count FROM products WHERE brand LIKE '% | %'
  `);
  console.log(`  Products with retailer brands (containing " | "): ${pipeCount}`);

  if (parseInt(pipeCount) > 0) {
    const result = await client.query(`
      UPDATE products
      SET brand = NULL, updated_at = NOW()
      WHERE brand LIKE '% | %'
    `);
    console.log(`  Nullified ${result.rowCount} retailer brand values.\n`);
  } else {
    console.log('  No retailer brands to clean.\n');
  }
}

async function phase1_deduplicateProducts(client) {
  console.log('═══ PHASE 1: Deduplicate Products ═══\n');

  // Group by name only (not brand) — since the same product often exists
  // with a real brand and with NULL brand from different scrapers.
  const { rows: [stats] } = await client.query(`
    SELECT
      COUNT(*) FILTER (WHERE cnt > 1) AS dup_groups,
      COALESCE(SUM(cnt - 1) FILTER (WHERE cnt > 1), 0) AS rows_to_remove
    FROM (
      SELECT LOWER(TRIM(name)) AS norm_name, COUNT(*) AS cnt
      FROM products
      GROUP BY norm_name
      HAVING COUNT(*) > 1
    ) sub
  `);

  const dupGroups = parseInt(stats.dup_groups || '0', 10);
  const removeCount = parseInt(stats.rows_to_remove || '0', 10);
  console.log(`  Found ${dupGroups} duplicate product groups, ${removeCount} rows to remove.`);

  if (removeCount === 0) {
    console.log('  No product duplicates. Skipping.\n');
    return;
  }

  // Build mapping: duplicate_id → keeper_id
  // Keeper selection: has real brand > has image_url > most price_histories > oldest
  await client.query(`
    CREATE TEMP TABLE _product_map AS
    WITH product_history_counts AS (
      SELECT p.product_id,
             COUNT(ph.price_history_id) AS ph_count
      FROM products p
      LEFT JOIN product_listings pl ON pl.product_id = p.product_id
      LEFT JOIN price_histories ph ON ph.product_listing_id = pl.product_listing_id
      GROUP BY p.product_id
    ),
    ranked AS (
      SELECT
        p.product_id,
        LOWER(TRIM(p.name)) AS norm_name,
        ROW_NUMBER() OVER (
          PARTITION BY LOWER(TRIM(p.name))
          ORDER BY
            (p.brand IS NOT NULL AND p.brand != '') DESC,
            (p.image_url IS NOT NULL) DESC,
            COALESCE(phc.ph_count, 0) DESC,
            p.created_at ASC
        ) AS rn
      FROM products p
      LEFT JOIN product_history_counts phc ON phc.product_id = p.product_id
    ),
    groups_with_dupes AS (
      SELECT norm_name
      FROM ranked
      GROUP BY norm_name
      HAVING COUNT(*) > 1
    ),
    keepers AS (
      SELECT r.norm_name, r.product_id AS keeper_id
      FROM ranked r
      JOIN groups_with_dupes g ON g.norm_name = r.norm_name
      WHERE r.rn = 1
    )
    SELECT
      r.product_id AS dupe_id,
      k.keeper_id
    FROM ranked r
    JOIN keepers k ON k.norm_name = r.norm_name
    WHERE r.rn > 1
  `);

  const { rows: [{ count: mapCount }] } = await client.query(
    'SELECT COUNT(*) AS count FROM _product_map'
  );
  console.log(`  Dedup map: ${mapCount} duplicate → keeper mappings.\n`);

  // Reassign product_listings
  const plResult = await client.query(`
    UPDATE product_listings pl
    SET product_id = dm.keeper_id
    FROM _product_map dm
    WHERE pl.product_id = dm.dupe_id
  `);
  console.log(`  product_listings reassigned: ${plResult.rowCount}`);

  // Reassign price_predictions
  const ppResult = await client.query(`
    UPDATE price_predictions pp
    SET product_id = dm.keeper_id
    FROM _product_map dm
    WHERE pp.product_id = dm.dupe_id
  `);
  console.log(`  price_predictions reassigned: ${ppResult.rowCount}`);

  // Reassign aid_product_eligibility (handle unique constraint conflicts)
  await client.query(`
    DELETE FROM aid_product_eligibility ape
    USING _product_map dm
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
    FROM _product_map dm
    WHERE ape.product_id = dm.dupe_id
  `);
  console.log(`  aid_product_eligibility reassigned: ${aidResult.rowCount}`);

  // Reassign discovered_products match_candidate
  const dpResult = await client.query(`
    UPDATE discovered_products dp
    SET match_candidate_product_id = dm.keeper_id
    FROM _product_map dm
    WHERE dp.match_candidate_product_id = dm.dupe_id
  `);
  console.log(`  discovered_products reassigned: ${dpResult.rowCount}`);

  // Reassign alert_rules
  const arResult = await client.query(`
    UPDATE alert_rules ar
    SET product_id = dm.keeper_id
    FROM _product_map dm
    WHERE ar.product_id = dm.dupe_id
  `);
  console.log(`  alert_rules reassigned: ${arResult.rowCount}`);

  // Reassign product_opendosm_mappings (handle unique constraint conflicts)
  await client.query(`
    DELETE FROM product_opendosm_mappings pom
    USING _product_map dm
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
    FROM _product_map dm
    WHERE pom.product_id = dm.dupe_id
  `);
  console.log(`  product_opendosm_mappings reassigned: ${pomResult.rowCount}`);

  // Reassign spending_items
  const siResult = await client.query(`
    UPDATE spending_items si
    SET product_id = dm.keeper_id
    FROM _product_map dm
    WHERE si.product_id = dm.dupe_id
  `);
  console.log(`  spending_items reassigned: ${siResult.rowCount}`);

  // Reassign cart_items (handle unique constraint on cart_id + product_id)
  await client.query(`
    DELETE FROM cart_items ci
    USING _product_map dm
    WHERE ci.product_id = dm.dupe_id
      AND EXISTS (
        SELECT 1 FROM cart_items k
        WHERE k.product_id = dm.keeper_id
          AND k.cart_id = ci.cart_id
      )
  `);
  const ciResult = await client.query(`
    UPDATE cart_items ci
    SET product_id = dm.keeper_id
    FROM _product_map dm
    WHERE ci.product_id = dm.dupe_id
  `);
  console.log(`  cart_items reassigned: ${ciResult.rowCount}`);

  // Delete duplicate product rows (CASCADE will not fire since all FKs are reassigned)
  const delResult = await client.query(`
    DELETE FROM products p
    USING _product_map dm
    WHERE p.product_id = dm.dupe_id
  `);
  console.log(`\n  Products deleted: ${delResult.rowCount}`);

  // Refresh search vectors for keepers
  await client.query(`
    UPDATE products p
    SET search_vector = to_tsvector('english',
      coalesce(p.name, '') || ' ' ||
      coalesce(p.brand, '') || ' ' ||
      coalesce(p.unit_label, '')
    )
    WHERE p.product_id IN (SELECT DISTINCT keeper_id FROM _product_map)
  `);
  console.log('  Search vectors refreshed for keepers.\n');

  await client.query('DROP TABLE IF EXISTS _product_map');
}

async function phase2_deduplicateListingsBySku(client) {
  console.log('═══ PHASE 2: Deduplicate Listings by (retailer_sku, supermarket_id) ═��═\n');

  const { rows: [stats] } = await client.query(`
    SELECT
      COUNT(*) FILTER (WHERE cnt > 1) AS dup_groups,
      COALESCE(SUM(cnt - 1) FILTER (WHERE cnt > 1), 0) AS rows_to_remove
    FROM (
      SELECT retailer_sku, supermarket_id, COUNT(*) AS cnt
      FROM product_listings
      WHERE retailer_sku IS NOT NULL
      GROUP BY retailer_sku, supermarket_id
      HAVING COUNT(*) > 1
    ) sub
  `);

  const dupGroups = parseInt(stats.dup_groups || '0', 10);
  const removeCount = parseInt(stats.rows_to_remove || '0', 10);
  console.log(`  Found ${dupGroups} duplicate (sku, supermarket) groups, ${removeCount} listings to remove.`);

  if (removeCount === 0) {
    console.log('  No SKU-level listing duplicates. Skipping.\n');
    return;
  }

  // Build mapping: keeper = is_active preferred, then most price_histories, then oldest
  await client.query(`
    CREATE TEMP TABLE _listing_sku_map AS
    WITH listing_ph_counts AS (
      SELECT pl.product_listing_id,
             COUNT(ph.price_history_id) AS ph_count
      FROM product_listings pl
      LEFT JOIN price_histories ph ON ph.product_listing_id = pl.product_listing_id
      WHERE pl.retailer_sku IS NOT NULL
      GROUP BY pl.product_listing_id
    ),
    ranked AS (
      SELECT
        pl.product_listing_id,
        pl.retailer_sku,
        pl.supermarket_id,
        ROW_NUMBER() OVER (
          PARTITION BY pl.retailer_sku, pl.supermarket_id
          ORDER BY
            pl.is_active DESC,
            COALESCE(lpc.ph_count, 0) DESC,
            pl.created_at ASC
        ) AS rn
      FROM product_listings pl
      LEFT JOIN listing_ph_counts lpc ON lpc.product_listing_id = pl.product_listing_id
      WHERE pl.retailer_sku IS NOT NULL
    ),
    keepers AS (
      SELECT retailer_sku, supermarket_id, product_listing_id AS keeper_id
      FROM ranked WHERE rn = 1
    )
    SELECT
      r.product_listing_id AS dupe_id,
      k.keeper_id
    FROM ranked r
    JOIN keepers k ON k.retailer_sku = r.retailer_sku AND k.supermarket_id = r.supermarket_id
    WHERE r.rn > 1
  `);

  const { rows: [{ count: mapCount }] } = await client.query(
    'SELECT COUNT(*) AS count FROM _listing_sku_map'
  );
  console.log(`  Listing SKU dedup map: ${mapCount} mappings.\n`);

  // Reassign price_histories (NEVER delete — just reparent)
  const phResult = await client.query(`
    UPDATE price_histories ph
    SET product_listing_id = lm.keeper_id
    FROM _listing_sku_map lm
    WHERE ph.product_listing_id = lm.dupe_id
  `);
  console.log(`  price_histories reassigned: ${phResult.rowCount}`);

  // Reassign current_prices (delete dupe if keeper already has one, keeping the more recent)
  // First: for dupes where keeper already has current_price, update keeper if dupe is newer
  await client.query(`
    UPDATE current_prices cp_keeper
    SET price = cp_dupe.price,
        observed_at = cp_dupe.observed_at,
        updated_at = NOW()
    FROM _listing_sku_map lm
    JOIN current_prices cp_dupe ON cp_dupe.product_listing_id = lm.dupe_id
    WHERE cp_keeper.product_listing_id = lm.keeper_id
      AND cp_dupe.observed_at > cp_keeper.observed_at
  `);
  // Then delete dupe current_prices
  await client.query(`
    DELETE FROM current_prices cp
    USING _listing_sku_map lm
    WHERE cp.product_listing_id = lm.dupe_id
  `);
  // Move orphaned current_prices (keeper has none)
  const cpResult = await client.query(`
    UPDATE current_prices cp
    SET product_listing_id = lm.keeper_id
    FROM _listing_sku_map lm
    WHERE cp.product_listing_id = lm.dupe_id
  `);
  console.log(`  current_prices reassigned: ${cpResult.rowCount}`);

  // Delete duplicate listings
  const delResult = await client.query(`
    DELETE FROM product_listings pl
    USING _listing_sku_map lm
    WHERE pl.product_listing_id = lm.dupe_id
  `);
  console.log(`  Listings deleted: ${delResult.rowCount}\n`);

  await client.query('DROP TABLE IF EXISTS _listing_sku_map');
}

async function phase3_deduplicateListingsByProductSupermarket(client) {
  console.log('══�� PHASE 3: Deduplicate Listings by (product_id, supermarket_id) ═══\n');

  const { rows: [stats] } = await client.query(`
    SELECT
      COUNT(*) FILTER (WHERE cnt > 1) AS dup_groups,
      COALESCE(SUM(cnt - 1) FILTER (WHERE cnt > 1), 0) AS rows_to_remove
    FROM (
      SELECT product_id, supermarket_id, COUNT(*) AS cnt
      FROM product_listings
      GROUP BY product_id, supermarket_id
      HAVING COUNT(*) > 1
    ) sub
  `);

  const dupGroups = parseInt(stats.dup_groups || '0', 10);
  const removeCount = parseInt(stats.rows_to_remove || '0', 10);
  console.log(`  Found ${dupGroups} duplicate (product, supermarket) groups, ${removeCount} listings to remove.`);

  if (removeCount === 0) {
    console.log('  No product-supermarket listing duplicates. Skipping.\n');
    return;
  }

  await client.query(`
    CREATE TEMP TABLE _listing_ps_map AS
    WITH listing_ph_counts AS (
      SELECT pl.product_listing_id,
             COUNT(ph.price_history_id) AS ph_count
      FROM product_listings pl
      LEFT JOIN price_histories ph ON ph.product_listing_id = pl.product_listing_id
      GROUP BY pl.product_listing_id
    ),
    ranked AS (
      SELECT
        pl.product_listing_id,
        pl.product_id,
        pl.supermarket_id,
        ROW_NUMBER() OVER (
          PARTITION BY pl.product_id, pl.supermarket_id
          ORDER BY
            pl.is_active DESC,
            COALESCE(lpc.ph_count, 0) DESC,
            pl.created_at ASC
        ) AS rn
      FROM product_listings pl
      LEFT JOIN listing_ph_counts lpc ON lpc.product_listing_id = pl.product_listing_id
    ),
    keepers AS (
      SELECT product_id, supermarket_id, product_listing_id AS keeper_id
      FROM ranked WHERE rn = 1
    )
    SELECT
      r.product_listing_id AS dupe_id,
      k.keeper_id
    FROM ranked r
    JOIN keepers k ON k.product_id = r.product_id AND k.supermarket_id = r.supermarket_id
    WHERE r.rn > 1
  `);

  const { rows: [{ count: mapCount }] } = await client.query(
    'SELECT COUNT(*) AS count FROM _listing_ps_map'
  );
  console.log(`  Listing product-supermarket dedup map: ${mapCount} mappings.\n`);

  // Reassign price_histories (NEVER delete)
  const phResult = await client.query(`
    UPDATE price_histories ph
    SET product_listing_id = lm.keeper_id
    FROM _listing_ps_map lm
    WHERE ph.product_listing_id = lm.dupe_id
  `);
  console.log(`  price_histories reassigned: ${phResult.rowCount}`);

  // Handle current_prices: keep the most recent observation
  await client.query(`
    UPDATE current_prices cp_keeper
    SET price = cp_dupe.price,
        observed_at = cp_dupe.observed_at,
        updated_at = NOW()
    FROM _listing_ps_map lm
    JOIN current_prices cp_dupe ON cp_dupe.product_listing_id = lm.dupe_id
    WHERE cp_keeper.product_listing_id = lm.keeper_id
      AND cp_dupe.observed_at > cp_keeper.observed_at
  `);
  await client.query(`
    DELETE FROM current_prices cp
    USING _listing_ps_map lm
    WHERE cp.product_listing_id = lm.dupe_id
  `);
  const cpResult = await client.query(`
    UPDATE current_prices cp
    SET product_listing_id = lm.keeper_id
    FROM _listing_ps_map lm
    WHERE cp.product_listing_id = lm.dupe_id
  `);
  console.log(`  current_prices reassigned: ${cpResult.rowCount}`);

  // Delete duplicate listings
  const delResult = await client.query(`
    DELETE FROM product_listings pl
    USING _listing_ps_map lm
    WHERE pl.product_listing_id = lm.dupe_id
  `);
  console.log(`  Listings deleted: ${delResult.rowCount}\n`);

  await client.query('DROP TABLE IF EXISTS _listing_ps_map');
}

async function main() {
  const client = await pool.connect();

  try {
    console.log(`\n╔══════════════════════════════════════════════════╗`);
    console.log(`║  ValueTrack Comprehensive Deduplication Script   ║`);
    console.log(`║  ${DRY_RUN ? 'MODE: DRY RUN (no changes committed)     ' : 'MODE: LIVE (changes will be committed)     '}║`);
    console.log(`╚══════════════════════════════════════════════════╝\n`);

    // Pre-flight counts
    const { rows: [before] } = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM products) AS products,
        (SELECT COUNT(*) FROM product_listings) AS listings,
        (SELECT COUNT(*) FROM price_histories) AS price_histories,
        (SELECT COUNT(*) FROM current_prices) AS current_prices
    `);
    console.log('Before:');
    console.log(`  Products: ${before.products}`);
    console.log(`  Listings: ${before.listings}`);
    console.log(`  Price histories: ${before.price_histories}`);
    console.log(`  Current prices: ${before.current_prices}\n`);

    await client.query('BEGIN');

    await phase0_cleanRetailerBrands(client);
    await phase1_deduplicateProducts(client);
    await phase2_deduplicateListingsBySku(client);
    await phase3_deduplicateListingsByProductSupermarket(client);

    // Post-flight counts (within transaction to see effect)
    const { rows: [after] } = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM products) AS products,
        (SELECT COUNT(*) FROM product_listings) AS listings,
        (SELECT COUNT(*) FROM price_histories) AS price_histories,
        (SELECT COUNT(*) FROM current_prices) AS current_prices
    `);

    console.log('After:');
    console.log(`  Products: ${after.products} (removed ${before.products - after.products})`);
    console.log(`  Listings: ${after.listings} (removed ${before.listings - after.listings})`);
    console.log(`  Price histories: ${after.price_histories} (removed ${before.price_histories - after.price_histories})`);
    console.log(`  Current prices: ${after.current_prices} (removed ${before.current_prices - after.current_prices})`);

    if (parseInt(before.price_histories) !== parseInt(after.price_histories)) {
      console.log('\n  WARNING: Price history count changed! This should not happen.');
      console.log('  Rolling back for safety...');
      await client.query('ROLLBACK');
      return;
    }

    console.log(`\n  Price history integrity: OK (${after.price_histories} rows preserved)`);

    if (DRY_RUN) {
      await client.query('ROLLBACK');
      console.log('\nDRY RUN — rolled back all changes.');
    } else {
      await client.query('COMMIT');
      console.log('\nDeduplication committed successfully.');
    }
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\nDeduplication failed, rolled back:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
