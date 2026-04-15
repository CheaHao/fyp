-- Fix uq_product_listings_sku_supermarket: replace non-partial unique index with
-- a partial one (WHERE retailer_sku IS NOT NULL).
--
-- Root cause: migration 0018_redundant_shinobi_shaw.sql (Drizzle-generated) created
-- a full index without the WHERE clause, overwriting the correct partial index that
-- was created by the hand-written 0018_add_unique_listing_sku_supermarket.sql.
-- Without the partial filter, NULL-SKU listings (manually created stubs) would be
-- excluded from the constraint, which is the intended behaviour.
--
-- The DROP + CONCURRENTLY recreate is split into two statements because
-- CREATE INDEX CONCURRENTLY cannot run inside a transaction block.
-- drizzle-kit migrate wraps each file in a transaction, so the CONCURRENTLY
-- keyword is omitted here — acceptable for this small table.

DROP INDEX IF EXISTS "uq_product_listings_sku_supermarket";
CREATE UNIQUE INDEX "uq_product_listings_sku_supermarket"
  ON "product_listings" ("retailer_sku", "supermarket_id")
  WHERE "retailer_sku" IS NOT NULL;
