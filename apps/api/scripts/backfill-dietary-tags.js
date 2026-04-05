#!/usr/bin/env node
/**
 * backfill-dietary-tags.js
 *
 * One-time script to infer and populate dietary_tags on the products table
 * based on product name keywords and category membership.
 *
 * Tags inferred:
 *   - halal        — everything except categories / names associated with pork or alcohol
 *   - no_pork      — everything except products whose name contains pork-related keywords
 *   - no_beef      — everything except products whose name contains beef-related keywords
 *   - vegetarian   — plant-based categories (Fruits, Vegetables, Eggs & Tofu, etc.)
 *                     AND products in ambiguous categories whose name has no meat/fish keywords
 *   - pescatarian  — vegetarian items PLUS Fish & Seafood category
 *
 * Run:
 *   node apps/api/scripts/backfill-dietary-tags.js
 *
 * The script runs inside docker via `docker exec`.
 */

const { execSync } = require('child_process');

const SQL = `
BEGIN;

-- ═══════════════════════════════════════════════════════════════════
-- STEP 0: Snapshot before backfill
-- ═══════════════════════════════════════════════════════════════════
SELECT 'BEFORE' AS phase,
       COUNT(*) AS total_products,
       COUNT(*) FILTER (WHERE dietary_tags != '{}') AS with_tags,
       COUNT(*) FILTER (WHERE dietary_tags = '{}' OR dietary_tags IS NULL) AS without_tags
FROM products;

-- ═══════════════════════════════════════════════════════════════════
-- STEP 1: HALAL tag
-- All products are halal EXCEPT those in alcohol category or whose
-- name contains pork / non-halal / lard / bacon / ham keywords.
-- ═══════════════════════════════════════════════════════════════════
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'halal'),
    updated_at   = NOW()
FROM categories c
WHERE p.category_id = c.category_id
  AND p.is_active = true
  AND NOT ('halal' = ANY(p.dietary_tags))
  AND LOWER(c.category_name) NOT IN ('alcohol')
  AND p.name !~* '\\m(pork|non[- ]?halal|lard|bacon|ham|salami|pepperoni|prosciutto|chorizo|bratwurst|sausage.*pork|wine|beer|liquor|spirits|whisky|whiskey|vodka|rum|gin|brandy|champagne|sake|cider|shandy|stout|ale|mead)\\M';

-- ═══════════════════════════════════════════════════════════════════
-- STEP 2: NO_PORK tag
-- All products whose name does NOT contain pork-related keywords
-- and are not in alcohol category (which is irrelevant here).
-- ═══════════════════════════════════════════════════════════════════
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'no_pork'),
    updated_at   = NOW()
WHERE p.is_active = true
  AND NOT ('no_pork' = ANY(p.dietary_tags))
  AND p.name !~* '\\m(pork|lard|bacon|ham|salami|pepperoni|prosciutto|chorizo|bratwurst)\\M';

-- ═══════════════════════════════════════════════════════════════════
-- STEP 3: NO_BEEF tag
-- All products whose name does NOT contain beef-related keywords.
-- ═══════════════════════════════════════════════════════════════════
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'no_beef'),
    updated_at   = NOW()
WHERE p.is_active = true
  AND NOT ('no_beef' = ANY(p.dietary_tags))
  AND p.name !~* '\\m(beef|wagyu|angus|sirloin|ribeye|tenderloin|brisket|oxtail|rendang.*beef|steak)\\M';

-- ═══════════════════════════════════════════════════════════════════
-- STEP 4: VEGETARIAN tag
-- Products in inherently vegetarian categories:
--   Fruits, Vegetables, Eggs & Tofu, Cooking & Baking Essentials,
--   Breakfast & Cereals, Snacks & Confectionery, Bakery, Beverages,
--   Rice Noodles & Pasta, Sauces Spices & Condiments
-- that do NOT have meat/fish keywords in the name.
-- Also non-food categories (Household, Personal Care, Baby & Kids,
-- Pet Care, General Merchandise) which are dietary-neutral.
-- ═══════════════════════════════════════════════════════════════════
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'vegetarian'),
    updated_at   = NOW()
FROM categories c
WHERE p.category_id = c.category_id
  AND p.is_active = true
  AND NOT ('vegetarian' = ANY(p.dietary_tags))
  AND LOWER(c.category_name) IN (
    'fruits', 'vegetables', 'eggs & tofu',
    'cooking & baking essentials', 'breakfast & cereals',
    'snacks & confectionery', 'bakery', 'beverages',
    'rice, noodles & pasta', 'sauces, spices & condiments',
    'household', 'personal care', 'baby & kids',
    'pet care', 'general merchandise'
  )
  AND p.name !~* '\\m(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|fish|salmon|tuna|prawn|shrimp|crab|squid|lobster|oyster|clam|mussel|sardine|mackerel|anchov|meat|ham|bacon|sausage|lard|gelatin|luncheon)\\M';

-- ═══════════════════════════════════════════════════════════════════
-- STEP 5: PESCATARIAN tag
-- All vegetarian products PLUS Fish & Seafood category products.
-- ═══════════════════════════════════════════════════════════════════

-- 5a. Copy vegetarian → pescatarian (all vegetarians are pescatarian)
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'pescatarian'),
    updated_at   = NOW()
WHERE p.is_active = true
  AND 'vegetarian' = ANY(p.dietary_tags)
  AND NOT ('pescatarian' = ANY(p.dietary_tags));

-- 5b. Add pescatarian to Fish & Seafood products (they are NOT vegetarian but are pescatarian)
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'pescatarian'),
    updated_at   = NOW()
FROM categories c
WHERE p.category_id = c.category_id
  AND p.is_active = true
  AND NOT ('pescatarian' = ANY(p.dietary_tags))
  AND LOWER(c.category_name) IN ('fish & seafood')
  AND p.name !~* '\\m(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|meat|ham|bacon|sausage|lard)\\M';

-- ═══════════════════════════════════════════════════════════════════
-- STEP 6: Handle Chilled & Frozen / Canned & Preserved / Ready to Eat
-- These mixed categories need name-based inference.
-- ═══════════════════════════════════════════════════════════════════

-- 6a. Vegetarian items in mixed categories (no meat/fish keywords)
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'vegetarian'),
    updated_at   = NOW()
FROM categories c
WHERE p.category_id = c.category_id
  AND p.is_active = true
  AND NOT ('vegetarian' = ANY(p.dietary_tags))
  AND LOWER(c.category_name) IN ('chilled & frozen', 'canned & preserved food', 'ready to eat')
  AND p.name !~* '\\m(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|fish|salmon|tuna|prawn|shrimp|crab|squid|lobster|oyster|clam|mussel|sardine|mackerel|anchov|meat|ham|bacon|sausage|lard|gelatin|luncheon|nugget|patty|ball|finger|drumstick|wing|thigh|breast|fillet|steak|rendang|curry.*chicken|curry.*meat|satay|otak)\\M';

-- 6b. Pescatarian items in mixed categories (may contain fish but no meat)
UPDATE products p
SET dietary_tags = array_append(dietary_tags, 'pescatarian'),
    updated_at   = NOW()
FROM categories c
WHERE p.category_id = c.category_id
  AND p.is_active = true
  AND NOT ('pescatarian' = ANY(p.dietary_tags))
  AND LOWER(c.category_name) IN ('chilled & frozen', 'canned & preserved food', 'ready to eat')
  AND p.name !~* '\\m(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|meat|ham|bacon|sausage|lard|nugget|patty|drumstick|wing|thigh|breast|rendang|satay)\\M';

COMMIT;

-- ═══════════════════════════════════════════════════════════════════
-- VERIFICATION
-- ═══════════════════════════════════════════════════════════════════
SELECT 'AFTER' AS phase,
       COUNT(*) AS total_products,
       COUNT(*) FILTER (WHERE dietary_tags != '{}') AS with_tags,
       COUNT(*) FILTER (WHERE dietary_tags = '{}' OR dietary_tags IS NULL) AS without_tags
FROM products;

-- Tag distribution
SELECT unnest(dietary_tags) AS tag, COUNT(*) AS product_count
FROM products
WHERE is_active = true
GROUP BY tag
ORDER BY product_count DESC;

-- Sample: products with all 5 tags
SELECT product_id, name, dietary_tags
FROM products
WHERE is_active = true AND array_length(dietary_tags, 1) >= 4
LIMIT 10;

-- Sample: products in Meat & Poultry with their tags
SELECT p.name, p.dietary_tags, c.category_name
FROM products p
JOIN categories c ON p.category_id = c.category_id
WHERE c.category_name = 'Meat & Poultry' AND p.is_active = true
LIMIT 15;
`;

console.log('╔══════════════════════════════════════════════════╗');
console.log('║  Dietary Tags Backfill                           ║');
console.log('║  Infers: halal, no_pork, no_beef,               ║');
console.log('║          vegetarian, pescatarian                 ║');
console.log('╚══════════════════════════════════════════════════╝');
console.log();

try {
  const result = execSync(`docker exec -i valuetrack-postgres psql -U valuetrack -d valuetrack`, {
    input: SQL,
    encoding: 'utf-8',
    maxBuffer: 10 * 1024 * 1024,
  });
  console.log(result);
  console.log('\n✅ Dietary tags backfill complete.');
} catch (err) {
  console.error('❌ Backfill failed:\n', err.stderr || err.message);
  process.exit(1);
}
