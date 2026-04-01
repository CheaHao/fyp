-- Add UNIQUE constraint on product_listings(retailer_sku, supermarket_id)
-- to prevent duplicate listings for the same product SKU at the same retailer.
--
-- IMPORTANT: Run the dedup script BEFORE applying this migration:
--   cd apps/api && node scripts/deduplicate-all.js
--
-- This constraint allows NULL retailer_sku values (partial unique index)
-- since some listings (e.g. manually created) may not have a SKU.

CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS "uq_product_listings_sku_supermarket"
  ON "product_listings" ("retailer_sku", "supermarket_id")
  WHERE "retailer_sku" IS NOT NULL;
