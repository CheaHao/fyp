"""
Data extraction for ALL active products via products → product_listings → price_histories.

This module is responsible for the first stage of the forecast pipeline:
pulling raw price observations out of PostgreSQL and shaping them into
per-product time-series DataFrames that the model layer can consume.

Pipeline position:  [data.py]  →  worker.py  →  models/  →  writer.py

Key concepts:
  - A *product* can have multiple *listings* across different retailers.
  - Each listing accumulates *price_histories* rows over time.
  - We aggregate across all retailers by taking the **daily median** price
    (PERCENTILE_CONT 0.5) so each product has one canonical price per day.
  - Products are classified into data-sufficiency **tiers** (rich / moderate /
    sparse / insufficient) which determine which forecasting model(s) to apply.
"""

import logging
from dataclasses import dataclass
from typing import Dict, Optional

import pandas as pd
import psycopg2
import psycopg2.extras

from config import DATABASE_URL, TIER_RICH, TIER_MODERATE, TIER_SPARSE

logger = logging.getLogger(__name__)

# ─── Tier labels ─────────────────────────────────────────────────────────────
# Human-readable tier names used throughout the codebase. Stored alongside
# predictions so consumers know how much data backed each forecast.
TIER_RICH_LABEL = "rich"
TIER_MODERATE_LABEL = "moderate"
TIER_SPARSE_LABEL = "sparse"
TIER_INSUFFICIENT_LABEL = "insufficient"

# ─── SQL ─────────────────────────────────────────────────────────────────────
# Extracts one row per (product, date) with the median price across all
# retailer listings for that day.
#
# Join path:  products → product_listings → price_histories
#
# - Only active products (is_active = true) are included.
# - DATE(ph.observed_at) collapses intra-day scrapes into a single day.
# - PERCENTILE_CONT(0.5) gives the median price if a product was scraped
#   from multiple retailers on the same day.
# - Results are ordered by (product_id, ds) so the downstream groupby
#   iterates products in a stable order.
EXTRACTION_QUERY = """
SELECT
    p.product_id,
    DATE(ph.observed_at) AS ds,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ph.price::float) AS y
FROM products p
JOIN product_listings pl ON pl.product_id = p.product_id
JOIN price_histories ph ON ph.product_listing_id = pl.product_listing_id
WHERE p.is_active = true
GROUP BY p.product_id, DATE(ph.observed_at)
ORDER BY p.product_id, ds
"""


@dataclass
class ProductData:
    """
    Extracted time-series data for a single product.

    Attributes:
        product_id: UUID of the product (from the products table).
        df:         DataFrame with two columns:
                      - ds: datetime — observation date
                      - y:  float    — median daily price (MYR)
        base_price: The most recent day's median price. Used as the
                    reference point to compute percentage-change forecasts.
        tier:       Data sufficiency tier (rich / moderate / sparse / insufficient).
                    Controls which models are applied in worker.py.
        data_points: Number of unique daily observations (len(df)).
    """
    product_id: str
    df: pd.DataFrame          # columns: ds (date), y (float)
    base_price: float         # most recent median daily price
    tier: str                 # rich | moderate | sparse | insufficient
    data_points: int


def classify_tier(n: int) -> str:
    """
    Classify a product into a data sufficiency tier based on how many
    unique daily price observations it has.

    Mapping (thresholds defined in config.py):
        >= 90 days  → "rich"         (Prophet + ETS)
        >= 20 days  → "moderate"     (Prophet + ETS)
        >= 2 days   → "sparse"       (ETS only)
        <  2 days   → "insufficient" (skipped)
    """
    if n >= TIER_RICH:
        return TIER_RICH_LABEL
    elif n >= TIER_MODERATE:
        return TIER_MODERATE_LABEL
    elif n >= TIER_SPARSE:
        return TIER_SPARSE_LABEL
    else:
        return TIER_INSUFFICIENT_LABEL


def extract_all_products(
    product_ids: Optional[list[str]] = None,
) -> Dict[str, ProductData]:
    """
    Extract price history for ALL active products (or a subset if product_ids given).

    This is the entry point called by worker.py at the start of every forecast job.

    Steps:
      1. Open a psycopg2 connection and run EXTRACTION_QUERY to fetch every
         (product_id, date, median_price) row in one round-trip.
      2. Convert the result into a pandas DataFrame.
      3. Optionally filter to the requested product_ids (for targeted forecasts).
      4. Group by product_id and build a ProductData for each group, including
         the tier classification and base_price.

    Args:
        product_ids: If provided, only these products are included in the output.
                     Used when the API triggers a forecast for specific products
                     rather than the full catalog.

    Returns:
        Dict mapping product_id → ProductData. Products with zero rows after
        filtering are silently excluded.
    """
    logger.info("Connecting to database for data extraction...")

    conn = psycopg2.connect(DATABASE_URL)
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(EXTRACTION_QUERY)
            rows = cur.fetchall()
    finally:
        conn.close()

    if not rows:
        logger.warning("No price history data found")
        return {}

    # Build a single DataFrame from the full result set, then split per product.
    # This is more efficient than querying per-product.
    all_df = pd.DataFrame(rows)
    all_df["ds"] = pd.to_datetime(all_df["ds"])
    all_df["y"] = all_df["y"].astype(float)

    # Filter to requested product_ids if specified
    if product_ids:
        id_set = set(product_ids)
        all_df = all_df[all_df["product_id"].isin(id_set)]

    # Group by product and assemble ProductData objects
    result: Dict[str, ProductData] = {}
    for product_id, group in all_df.groupby("product_id"):
        product_df = group[["ds", "y"]].sort_values("ds").reset_index(drop=True)
        n = len(product_df)
        tier = classify_tier(n)

        # Base price = most recent day's median price.
        # This is the denominator for pct_change calculations in the models.
        base_price = float(product_df.iloc[-1]["y"])

        result[str(product_id)] = ProductData(
            product_id=str(product_id),
            df=product_df,
            base_price=base_price,
            tier=tier,
            data_points=n,
        )

    # Log tier distribution for observability
    tier_counts = {}
    for pd_item in result.values():
        tier_counts[pd_item.tier] = tier_counts.get(pd_item.tier, 0) + 1
    logger.info(
        "Extracted %d products — %s",
        len(result),
        ", ".join(f"{t}: {c}" for t, c in sorted(tier_counts.items())),
    )

    return result
