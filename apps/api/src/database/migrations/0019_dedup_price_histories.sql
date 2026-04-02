-- Deduplicate price_histories: keep one row per (product_listing_id, date, source).
--
-- Root cause: the scraping pipeline had no DB-level constraint preventing
-- duplicate price observations for the same listing on the same day.
-- Adapters like Lotus/Mydin returned the same SKU from multiple categories,
-- and concurrent/repeated scrape runs inserted multiple rows.
--
-- Step A: Delete duplicate rows, keeping the one with the lowest price_history_id.
-- Step B: Create a UNIQUE index to prevent future duplicates.

-- Step A: Remove duplicates (keep first row per group)
DELETE FROM price_histories
WHERE price_history_id IN (
  SELECT price_history_id
  FROM (
    SELECT
      price_history_id,
      ROW_NUMBER() OVER (
        PARTITION BY product_listing_id, DATE(observed_at AT TIME ZONE 'UTC'), source
        ORDER BY price_history_id
      ) AS rn
    FROM price_histories
  ) ranked
  WHERE rn > 1
);

-- Step B: Create unique index to prevent future duplicates.
-- Allows one row per (listing, date, source) — e.g. one 'scrape' + one 'opendosm' per day.
CREATE UNIQUE INDEX IF NOT EXISTS "uq_price_histories_listing_date_source"
  ON "price_histories" (product_listing_id, (DATE(observed_at AT TIME ZONE 'UTC')), source);
