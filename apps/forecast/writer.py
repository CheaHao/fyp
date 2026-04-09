"""
# ─── FORECAST PIPELINE — STAGE 3: DB WRITE-BACK ──────────────────────────────
#
# writer.py is the final stage of the forecast pipeline. It takes the flat list
# of PredictionRow objects from prophet_model.py and writes them to the
# price_predictions table in a single PostgreSQL transaction.
#
# Pipeline position:  data.py  →  worker.py  →  models/  →  [writer.py]
#
# Write strategy: DELETE-then-INSERT (NOT upsert)
#
#   For each unique (product_id, model_name) pair in the predictions list:
#     1. DELETE FROM price_predictions WHERE product_id = X AND model_name = Y
#     2. Batch INSERT all new rows via psycopg2.execute_values() (single multi-row INSERT)
#     3. COMMIT on success / ROLLBACK on exception
#
#   Why DELETE-then-INSERT instead of upsert?
#     - HORIZONS may change between runs (e.g. adding a 60-day horizon).
#       An upsert would leave old horizon rows that no longer exist in the config.
#     - price_predictions always reflects the latest run ONLY — no historical
#       predictions accumulate. This simplifies read queries (no need to filter by
#       predicted_at to get the most recent forecast).
#
#   Why execute_values() instead of executemany()?
#     - execute_values() sends a single multi-row INSERT statement to PostgreSQL
#       rather than N individual INSERT statements. Significantly faster for
#       batches of ~200+ rows (typical output: ~72 products × 3 horizons).
#
#   Atomicity: The entire DELETE+INSERT block runs in one transaction. If any
#   INSERT fails (constraint violation, type error, etc.), all changes are rolled
#   back. The price_predictions table never ends up in a partial state.
#
#   Connection: A fresh psycopg2 connection is opened per write_predictions() call
#   and closed in the finally block. Avoids holding a connection during the long
#   model-training phase (Stage 2).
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
# combination before inserting the new ones.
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
        predictions: Flat list of PredictionRow from Prophet.
                     Typically 216 rows for ~72 products × 3 horizons.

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
