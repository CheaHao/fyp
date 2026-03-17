"""
Batch writer for prediction results into the price_predictions table.

This is the final stage of the forecast pipeline. It takes the flat list of
PredictionRow objects produced by Prophet and ETS, and writes them to PostgreSQL
in a single transaction.

Pipeline position:  data.py  →  worker.py  →  models/  →  [writer.py]

Write strategy: DELETE-then-INSERT (not upsert)
  - For each unique (product_id, model_name) pair, all existing rows are
    deleted before the new rows are inserted.
  - This means each forecast run fully replaces the previous predictions
    for that product/model combination. No historical predictions are kept.
  - The entire operation runs in a single transaction, so either all rows
    are written or none are (atomicity via conn.commit / conn.rollback).

Why delete-then-insert instead of upsert?
  - Horizons may change between runs (e.g. adding a 60-day horizon), so
    old rows with horizons that no longer exist would become stale.
  - A clean delete ensures the table always reflects the latest run exactly.
"""

import logging
import uuid
from typing import List

import psycopg2
import psycopg2.extras

from config import DATABASE_URL
from models.prophet_model import PredictionRow

logger = logging.getLogger(__name__)

# ─── SQL Queries ─────────────────────────────────────────────────────────────
# INSERT_QUERY uses psycopg2's execute_values() for efficient batch insertion.
# The %s placeholder is expanded into multiple (val, val, ...) tuples by the driver.
INSERT_QUERY = """
INSERT INTO price_predictions (
    price_prediction_id, product_id, horizon_days, predicted_at, target_date,
    yhat, yhat_lower, yhat_upper,
    model_name, model_version, dataset_version,
    base_price, pct_change, pct_change_lower, pct_change_upper
) VALUES %s
"""

# DELETE_OLD_QUERY removes all previous predictions for a given product+model
# combination before inserting the new ones. The WHERE clause uses both columns
# to avoid deleting ETS rows when writing Prophet and vice versa.
DELETE_OLD_QUERY = """
DELETE FROM price_predictions
WHERE product_id = %s AND model_name = %s
"""


def write_predictions(predictions: List[PredictionRow]) -> int:
    """
    Write prediction rows to the database.

    Deletes previous predictions for the same product+model before inserting.
    The entire operation runs in a single PostgreSQL transaction.

    Steps:
      1. Iterate through the predictions to find unique (product_id, model_name)
         pairs. For each unique pair, execute a DELETE to remove stale rows.
      2. Batch-insert all new rows using psycopg2's execute_values() (fast
         multi-row INSERT via a single round-trip).
      3. COMMIT on success, ROLLBACK on any exception.

    Args:
        predictions: Flat list of PredictionRow from both Prophet and ETS.
                     Typically 432 rows for ~72 products × 3 horizons × 2 models.

    Returns:
        Number of rows inserted (len(predictions)).
    """
    if not predictions:
        return 0

    conn = psycopg2.connect(DATABASE_URL)
    try:
        with conn.cursor() as cur:
            # Phase 1: Delete old predictions for each (product_id, model_name) pair.
            # Using a `seen` set ensures we only execute one DELETE per pair,
            # even though many prediction rows share the same pair.
            seen: set[tuple[str, str]] = set()
            for row in predictions:
                key = (row.product_id, row.model_name)
                if key not in seen:
                    cur.execute(DELETE_OLD_QUERY, (row.product_id, row.model_name))
                    seen.add(key)

            # Phase 2: Batch-insert all new prediction rows.
            # Each row gets a fresh UUID as its primary key (price_prediction_id).
            values = [
                (
                    str(uuid.uuid4()),       # price_prediction_id — new UUID per row
                    row.product_id,
                    row.horizon_days,
                    row.predicted_at,
                    row.target_date,
                    row.yhat,
                    row.yhat_lower,
                    row.yhat_upper,
                    row.model_name,
                    row.model_version,
                    row.dataset_version,
                    row.base_price,
                    row.pct_change,
                    row.pct_change_lower,
                    row.pct_change_upper,
                )
                for row in predictions
            ]

            # execute_values is significantly faster than executemany for
            # large batch inserts — it sends a single multi-row INSERT.
            psycopg2.extras.execute_values(cur, INSERT_QUERY, values)
            conn.commit()

        logger.info("Wrote %d prediction rows", len(predictions))
        return len(predictions)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
