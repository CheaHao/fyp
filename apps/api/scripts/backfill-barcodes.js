#!/usr/bin/env node
/**
 * backfill-barcodes.js
 *
 * One-time script to propagate barcodes through the data chain:
 *
 *   Step 1: discovered_products → products
 *           (via match_candidate_product_id)
 *
 *   Step 2: product_listings (re-scrape will fill these, but for any
 *           product_listing whose linked product now has a barcode,
 *           copy it down)
 *           products → product_listings (via product_id)
 *
 * Run inside the postgres container:
 *   docker exec -i valuetrack-postgres psql -U valuetrack -d valuetrack < scripts/backfill-barcodes.sql
 *
 * Or run this JS wrapper which executes via docker exec:
 *   node apps/api/scripts/backfill-barcodes.js
 */

const { execSync } = require('child_process');

const SQL = `
BEGIN;

-- ═══════════════════════════════════════════════════════════════════
-- STEP 1: discovered_products → products
-- Copy barcode from discovered_products to the canonical products table
-- using the match_candidate_product_id FK.
-- Only fills products that currently have no barcode.
-- ═══════════════════════════════════════════════════════════════════
UPDATE products p
SET barcode = dp.barcode,
    updated_at = NOW()
FROM discovered_products dp
WHERE dp.match_candidate_product_id = p.product_id
  AND dp.barcode IS NOT NULL
  AND (p.barcode IS NULL OR p.barcode = '');

-- ═══════════════════════════════════════════════════════════════════
-- STEP 2: products → product_listings
-- For any product_listing linked to a product that now has a barcode,
-- copy the barcode down to the listing.
-- ═══════════════════════════════════════════════════════════════════
UPDATE product_listings pl
SET barcode = p.barcode,
    updated_at = NOW()
FROM products p
WHERE pl.product_id = p.product_id
  AND p.barcode IS NOT NULL
  AND (pl.barcode IS NULL OR pl.barcode = '');

-- ═══════════════════════════════════════════════════════════════════
-- STEP 3: product_listings → products (reverse direction)
-- If any product_listing has a barcode but its parent product doesn't,
-- propagate upward. Uses DISTINCT ON to pick one barcode per product.
-- ═══════════════════════════════════════════════════════════════════
UPDATE products p
SET barcode = sub.barcode,
    updated_at = NOW()
FROM (
  SELECT DISTINCT ON (product_id) product_id, barcode
  FROM product_listings
  WHERE barcode IS NOT NULL AND barcode != ''
  ORDER BY product_id, updated_at DESC
) sub
WHERE sub.product_id = p.product_id
  AND (p.barcode IS NULL OR p.barcode = '');

COMMIT;

-- ═══════════════════════════════════════════════════════════════════
-- VERIFICATION: Show counts after backfill
-- ═══════════════════════════════════════════════════════════════════
SELECT 'products' AS table_name,
       COUNT(*) AS total,
       COUNT(barcode) AS with_barcode
FROM products
UNION ALL
SELECT 'product_listings',
       COUNT(*),
       COUNT(barcode)
FROM product_listings
UNION ALL
SELECT 'discovered_products',
       COUNT(*),
       COUNT(barcode)
FROM discovered_products;
`;

console.log('╔══════════════════════════════════════════════╗');
console.log('║  Barcode Backfill: discovered → products →  ║');
console.log('║  product_listings (bidirectional)            ║');
console.log('╚══════════════════════════════════════════════╝');
console.log();

try {
  const result = execSync(`docker exec -i valuetrack-postgres psql -U valuetrack -d valuetrack`, {
    input: SQL,
    encoding: 'utf-8',
    timeout: 60000,
  });
  console.log(result);
  console.log('✓ Backfill complete.');
} catch (err) {
  console.error('✗ Backfill failed:', err.message);
  if (err.stdout) console.log('STDOUT:', err.stdout);
  if (err.stderr) console.error('STDERR:', err.stderr);
  process.exit(1);
}
