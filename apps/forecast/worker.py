"""
BullMQ consumer for the forecast queue — orchestrates the full pipeline.

This module is the core orchestrator of the forecast worker. It connects to
Redis via the BullMQ Python SDK, listens on the "forecast" queue, and when a
job arrives it coordinates the three-stage pipeline:

    1. DATA EXTRACTION  (data.py)     — pull price histories from PostgreSQL
    2. MODEL TRAINING   (models/)     — run Prophet and/or ETS per product
    3. DB WRITE-BACK    (writer.py)   — batch-insert predictions into price_predictions

Pipeline position:  data.py  →  [worker.py]  →  models/  →  writer.py

The job is enqueued by the NestJS API at:
    POST /api/v1/price-predictions/forecast/trigger

or by the NestJS cron scheduler (FORECAST_CRON env var, default: weekly Sunday 2 AM).

Model selection strategy per tier:
    rich     (>= 90 pts)  → Prophet (primary) + ETS (baseline)  = 6 rows/product
    moderate (>= 20 pts)  → Prophet (primary) + ETS (baseline)  = 6 rows/product
    sparse   (>= 10 pts)  → ETS only                            = 3 rows/product
    insufficient (< 10)   → skipped

If Prophet fails for a product, ETS still runs as a fallback. A product is
only counted as "failed" if *both* models error out and zero rows are produced.
"""

import logging
from datetime import datetime, timezone
from typing import List, Optional

from bullmq import Worker

from config import REDIS_HOST, REDIS_PORT
from data import (
    extract_all_products,
    TIER_RICH_LABEL,
    TIER_MODERATE_LABEL,
    TIER_SPARSE_LABEL,
    TIER_INSUFFICIENT_LABEL,
)
from models.prophet_model import PredictionRow, train_prophet
from models.ets_model import train_ets
from writer import write_predictions

logger = logging.getLogger(__name__)


async def process_forecast_job(job, token):
    """
    Process a single forecast job from the BullMQ queue.

    This async function is the BullMQ job handler — it receives a job object
    and processes it through the full pipeline. Progress is reported back via
    job.updateProgress() so the NestJS API can relay it to the frontend.

    Job data schema (all fields optional):
        productIds?: string[]   — subset of products to forecast (empty = all active)
        horizonDays?: number[]  — override horizons (default: config.HORIZONS = [7, 14, 30])
        modelName?: string      — "prophet" | "ets-baseline" | "all" (default: "all")

    Returns:
        Summary dict with total_products, predicted, skipped, failed, rows_written.
    """
    data = job.data or {}
    product_ids: Optional[List[str]] = data.get("productIds")

    # Timestamp shared by all predictions in this batch, so downstream
    # consumers can identify which rows were generated together.
    predicted_at = datetime.now(timezone.utc).isoformat()

    logger.info(
        "Starting forecast job %s — products: %s",
        job.id,
        f"{len(product_ids)} specified" if product_ids else "ALL",
    )

    # ── Stage 1: Data Extraction ─────────────────────────────────────────
    # Pull daily median prices from PostgreSQL for all (or selected) products.
    # Returns a dict of { product_id: ProductData } with tier classifications.
    await job.updateProgress(5)
    products = extract_all_products(product_ids)

    if not products:
        logger.warning("No products with price history found")
        return {"predicted": 0, "skipped": 0, "failed": 0}

    # ── Stage 2: Model Training & Prediction ─────────────────────────────
    # Iterate over all products and run the appropriate model(s) based on tier.
    # Predictions are accumulated in a flat list for batch writing in Stage 3.
    all_predictions: List[PredictionRow] = []
    skipped = 0
    failed = 0
    total = len(products)

    for i, (pid, product) in enumerate(products.items()):
        # Skip products that don't have enough data for any model.
        if product.tier == TIER_INSUFFICIENT_LABEL:
            skipped += 1
            logger.debug("Skipping %s — insufficient data (%d points)", pid, product.data_points)
            continue

        # Track whether this product produced any predictions at all.
        # If a model error occurs but the other model succeeds, the product
        # is still counted as "predicted" (not "failed").
        before_count = len(all_predictions)
        had_model_error = False

        # Prophet for Rich and Moderate tiers (best-effort, non-blocking).
        # If Prophet throws, we log the error and fall through to ETS.
        if product.tier in (TIER_RICH_LABEL, TIER_MODERATE_LABEL):
            try:
                prophet_preds = train_prophet(product, predicted_at)
                all_predictions.extend(prophet_preds)
            except Exception:
                had_model_error = True
                logger.exception(
                    "Prophet failed for product %s (tier=%s). Continuing with ETS fallback.",
                    pid,
                    product.tier,
                )

        # ETS runs for ALL eligible tiers (sparse, moderate, rich).
        # For rich/moderate products this serves as a baseline comparison;
        # for sparse products it's the only model available.
        try:
            ets_preds = train_ets(product, predicted_at)
            all_predictions.extend(ets_preds)
        except Exception:
            had_model_error = True
            logger.exception("ETS failed for product %s", pid)

        # A product is only counted as "failed" if ALL models errored AND
        # zero prediction rows were produced. If at least one model succeeded,
        # the product is counted as "predicted".
        if had_model_error and len(all_predictions) == before_count:
            failed += 1
            logger.error("No forecast rows produced for product %s due to model errors", pid)

        # Report progress to BullMQ. The progress bar is divided:
        #   0-5%:   data extraction (Stage 1)
        #   5-95%:  model training (Stage 2, this loop)
        #   95-100%: database write (Stage 3)
        progress = 5 + int((i + 1) / total * 90)
        await job.updateProgress(progress)

    # ── Stage 3: Batch Write to Database ─────────────────────────────────
    # Uses a delete-then-insert strategy: for each (product_id, model_name)
    # pair, old predictions are deleted before new ones are inserted.
    # This ensures only the latest predictions exist per product/model.
    await job.updateProgress(95)
    rows_written = write_predictions(all_predictions)
    await job.updateProgress(100)

    predicted = total - skipped - failed
    summary = {
        "total_products": total,
        "predicted": predicted,
        "skipped": skipped,
        "failed": failed,
        "rows_written": rows_written,
    }
    logger.info("Forecast job %s complete: %s", job.id, summary)
    return summary


def start_worker():
    """
    Start the BullMQ worker listening on the "forecast" Redis queue.

    Concurrency is set to 1 because the forecast job is CPU-intensive
    (Prophet runs Stan MCMC sampling) and memory-heavy (all product
    DataFrames are held in memory). Running multiple jobs concurrently
    would risk OOM in the container.

    Called by main.py at startup.
    """
    logger.info("Starting forecast worker (Redis: %s:%d)", REDIS_HOST, REDIS_PORT)

    worker = Worker(
        "forecast",
        process_forecast_job,
        {
            "connection": f"redis://{REDIS_HOST}:{REDIS_PORT}",
            "concurrency": 1,
        },
    )

    return worker
