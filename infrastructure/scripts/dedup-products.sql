-- ═══════════════════════════════════════════════════════════════════════════
-- ValueTrack Product Deduplication Script
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Problem Summary (run date: 2026-04-05):
--   products:            0 duplicates (clean)
--   product_listings:    5,239 groups with same (product_id, supermarket_id)
--                        but different retailer_skus → 12,025 excess rows
--                        All have current_prices; 11,791 have price_histories
--   discovered_products: 31,365 approved/linked rows already in product_listings
--                        2,818 name-duplicate groups (3,571 excess)
--                        279 junk "LAST FEW" entries
--
-- Strategy:
--   1. product_listings — merge price data into keeper, delete extras
--   2. discovered_products — clean junk, stale approved rows, name dupes
--
-- IMPORTANT: Run inside a transaction. Review DRY-RUN counts first.
-- ═══════════════════════════════════════════════════════════════════════════

BEGIN;

-- ─── DRY-RUN COUNTS (review before proceeding) ─────────────────────────────

DO $$
DECLARE
  v_pl_dup_groups   INT;
  v_pl_excess       INT;
  v_dp_junk         INT;
  v_dp_stale        INT;
  v_dp_name_dupes   INT;
BEGIN
  -- product_listings duplicates
  SELECT COUNT(*), COALESCE(SUM(cnt) - COUNT(*), 0)
  INTO v_pl_dup_groups, v_pl_excess
  FROM (
    SELECT product_id, supermarket_id, COUNT(*) AS cnt
    FROM product_listings
    GROUP BY product_id, supermarket_id
    HAVING COUNT(*) > 1
  ) sub;

  -- discovered_products junk
  SELECT COUNT(*) INTO v_dp_junk
  FROM discovered_products
  WHERE name ~* '^(LAST FEW|OUT OF STOCK|SOLD OUT|UNAVAILABLE)';

  -- discovered_products already linked (approved + has matching product_listing)
  SELECT COUNT(*) INTO v_dp_stale
  FROM discovered_products dp
  WHERE dp.status = 'approved'
    AND EXISTS (
      SELECT 1 FROM product_listings pl
      WHERE pl.retailer_sku = dp.retailer_sku
        AND pl.supermarket_id = dp.supermarket_id
    );

  -- discovered_products pending name dupes
  SELECT COALESCE(SUM(cnt) - COUNT(*), 0) INTO v_dp_name_dupes
  FROM (
    SELECT name, supermarket_id, COUNT(*) AS cnt
    FROM discovered_products
    WHERE status = 'pending'
    GROUP BY name, supermarket_id
    HAVING COUNT(*) > 1
  ) sub;

  RAISE NOTICE '══════════════════════════════════════════════════════';
  RAISE NOTICE 'DRY-RUN SUMMARY';
  RAISE NOTICE '══════════════════════════════════════════════════════';
  RAISE NOTICE 'product_listings dup groups:   %', v_pl_dup_groups;
  RAISE NOTICE 'product_listings excess rows:  %', v_pl_excess;
  RAISE NOTICE 'discovered_products junk:      %', v_dp_junk;
  RAISE NOTICE 'discovered_products stale:     %', v_dp_stale;
  RAISE NOTICE 'discovered_products name dupes:%', v_dp_name_dupes;
  RAISE NOTICE '══════════════════════════════════════════════════════';
END $$;

-- ─── PHASE 1: product_listings dedup ────────────────────────────────────────
-- For each (product_id, supermarket_id) group, keep the listing with the most
-- price_histories. Merge price data from extras into the keeper, then delete.

-- 1a. Identify keepers vs extras
CREATE TEMP TABLE _pl_dedup AS
WITH ranked AS (
  SELECT
    pl.product_listing_id,
    pl.product_id,
    pl.supermarket_id,
    pl.created_at,
    COALESCE(ph_count.cnt, 0) AS ph_count,
    ROW_NUMBER() OVER (
      PARTITION BY pl.product_id, pl.supermarket_id
      ORDER BY COALESCE(ph_count.cnt, 0) DESC, pl.created_at ASC
    ) AS rn
  FROM product_listings pl
  LEFT JOIN (
    SELECT product_listing_id, COUNT(*) AS cnt
    FROM price_histories
    GROUP BY product_listing_id
  ) ph_count ON ph_count.product_listing_id = pl.product_listing_id
  WHERE (pl.product_id, pl.supermarket_id) IN (
    SELECT product_id, supermarket_id
    FROM product_listings
    GROUP BY product_id, supermarket_id
    HAVING COUNT(*) > 1
  )
)
SELECT
  product_listing_id,
  product_id,
  supermarket_id,
  rn,
  FIRST_VALUE(product_listing_id) OVER (
    PARTITION BY product_id, supermarket_id ORDER BY rn
  ) AS keeper_id
FROM ranked;

CREATE INDEX ON _pl_dedup (product_listing_id);
CREATE INDEX ON _pl_dedup (keeper_id);

-- 1b. Reassign price_histories from extras → keeper (skip conflicts)
-- The unique constraint is (product_listing_id, date(observed_at AT TIME ZONE 'UTC'), source).
-- Two conflict types:
--   A) extra vs keeper         — keeper already has that (date, source)
--   B) extra vs extra          — two extras going to same keeper have the same (date, source)
-- We rank all extras' histories per (keeper_id, date, source) and drop anything after rank 1
-- and also drop rank-1 extras that conflict with the keeper.
WITH extras_map AS (
  SELECT product_listing_id AS extra_id, keeper_id
  FROM _pl_dedup WHERE rn > 1
),
extra_histories AS (
  SELECT
    ph.price_history_id,
    em.keeper_id,
    DATE(ph.observed_at AT TIME ZONE 'UTC') AS obs_date,
    ph.source,
    ROW_NUMBER() OVER (
      PARTITION BY em.keeper_id, DATE(ph.observed_at AT TIME ZONE 'UTC'), ph.source
      ORDER BY ph.observed_at DESC
    ) AS rn_within_extras
  FROM price_histories ph
  JOIN extras_map em ON em.extra_id = ph.product_listing_id
),
to_delete AS (
  -- Type B: extra-vs-extra duplicates (keep only rn_within_extras = 1)
  SELECT price_history_id FROM extra_histories WHERE rn_within_extras > 1
  UNION
  -- Type A: extra-vs-keeper conflicts (rn_within_extras = 1 but keeper already has it)
  SELECT eh.price_history_id
  FROM extra_histories eh
  WHERE eh.rn_within_extras = 1
    AND EXISTS (
      SELECT 1 FROM price_histories ph_k
      WHERE ph_k.product_listing_id = eh.keeper_id
        AND DATE(ph_k.observed_at AT TIME ZONE 'UTC') = eh.obs_date
        AND ph_k.source = eh.source
    )
)
DELETE FROM price_histories
WHERE price_history_id IN (SELECT price_history_id FROM to_delete);

-- Now safely reassign remaining extras' price_histories to keeper
UPDATE price_histories ph
SET product_listing_id = d.keeper_id
FROM _pl_dedup d
WHERE ph.product_listing_id = d.product_listing_id
  AND d.rn > 1;

-- 1c. Delete current_prices for extras (before deleting listings)
DELETE FROM current_prices
WHERE product_listing_id IN (
  SELECT product_listing_id FROM _pl_dedup WHERE rn > 1
);

-- 1d. Delete extra product_listings
DELETE FROM product_listings
WHERE product_listing_id IN (
  SELECT product_listing_id FROM _pl_dedup WHERE rn > 1
);

-- 1e. Refresh current_prices for keepers from latest price_history
-- First remove stale current_prices for keepers
DELETE FROM current_prices
WHERE product_listing_id IN (
  SELECT DISTINCT keeper_id FROM _pl_dedup
);

-- Re-insert from latest price_history per keeper
INSERT INTO current_prices (product_listing_id, price, unit_price, unit_price_unit, currency, observed_at, updated_at)
SELECT DISTINCT ON (ph.product_listing_id)
  ph.product_listing_id,
  ph.price,
  ph.unit_price,
  ph.unit_price_unit,
  ph.currency,
  ph.observed_at,
  NOW()
FROM price_histories ph
WHERE ph.product_listing_id IN (SELECT DISTINCT keeper_id FROM _pl_dedup)
ORDER BY ph.product_listing_id, ph.observed_at DESC;

DROP TABLE _pl_dedup;

-- ─── PHASE 2: discovered_products cleanup ───────────────────────────────────

-- 2a. Delete junk entries (e.g., "LAST FEW LAST FEW")
DELETE FROM discovered_products
WHERE name ~* '^(LAST FEW|OUT OF STOCK|SOLD OUT|UNAVAILABLE)';

-- 2b. Delete stale approved discovered_products that already have a product_listing
DELETE FROM discovered_products
WHERE status = 'approved'
  AND EXISTS (
    SELECT 1 FROM product_listings pl
    WHERE pl.retailer_sku = discovered_products.retailer_sku
      AND pl.supermarket_id = discovered_products.supermarket_id
  );

-- 2c. Deduplicate pending discovered_products by (name, supermarket_id)
-- Keep the newest entry (latest discovered_at), delete the rest
DELETE FROM discovered_products
WHERE discovered_product_id IN (
  SELECT discovered_product_id
  FROM (
    SELECT
      discovered_product_id,
      ROW_NUMBER() OVER (
        PARTITION BY name, supermarket_id
        ORDER BY discovered_at DESC, created_at DESC
      ) AS rn
    FROM discovered_products
    WHERE status = 'pending'
  ) ranked
  WHERE rn > 1
);

-- ─── FINAL VERIFICATION ─────────────────────────────────────────────────────

DO $$
DECLARE
  v_pl_remaining INT;
  v_dp_remaining INT;
  v_products     INT;
BEGIN
  SELECT COUNT(*) INTO v_pl_remaining
  FROM (
    SELECT product_id, supermarket_id
    FROM product_listings
    GROUP BY product_id, supermarket_id
    HAVING COUNT(*) > 1
  ) sub;

  SELECT COUNT(*) INTO v_dp_remaining
  FROM discovered_products
  WHERE name ~* '^(LAST FEW|OUT OF STOCK|SOLD OUT|UNAVAILABLE)';

  SELECT COUNT(*) INTO v_products FROM products;

  RAISE NOTICE '══════════════════════════════════════════════════════';
  RAISE NOTICE 'POST-DEDUP VERIFICATION';
  RAISE NOTICE '══════════════════════════════════════════════════════';
  RAISE NOTICE 'product_listings dup groups remaining: %', v_pl_remaining;
  RAISE NOTICE 'discovered_products junk remaining:    %', v_dp_remaining;
  RAISE NOTICE 'products total (unchanged):            %', v_products;
  RAISE NOTICE '══════════════════════════════════════════════════════';
END $$;

-- Review the output above. If everything looks correct:
COMMIT;
-- If something is wrong, run: ROLLBACK;
