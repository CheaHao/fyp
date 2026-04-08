-- Migration: Dedup opendosm_prices and add unique constraint
-- Removes duplicate (item_code, date, price) rows keeping the earliest insertion,
-- then replaces the non-unique index with a unique index to prevent future duplicates.

-- Step 1: Remove duplicates (keep the row with the smallest UUID)
DELETE FROM opendosm_prices a
USING opendosm_prices b
WHERE a.opendosm_price_id > b.opendosm_price_id
  AND a.item_code = b.item_code
  AND a.date = b.date
  AND a.price = b.price;

-- Step 2: Drop old non-unique index and create unique index
DROP INDEX IF EXISTS idx_opendosm_prices_item_date;
CREATE UNIQUE INDEX idx_opendosm_prices_item_date_price
  ON opendosm_prices (item_code, date, price);
