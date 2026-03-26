"""
BullMQ consumer for the forecast queue - orchestrates the full pipeline.

This module is the core orchestrator of the forecast worker. It connects to
Redis via the BullMQ Python SDK, listens on the "forecast" queue, and when a
job arrives it coordinates the three-stage pipeline:

    1. DATA EXTRACTION  (data.py)     - pull price histories from PostgreSQL
    2. MODEL TRAINING   (models/)     - run Prophet and/or ETS per product
    3. DB WRITE-BACK    (writer.py)   - batch-insert predictions into price_predictions

Pipeline position:  data.py  ->  [worker.py]  ->  models/  ->  writer.py

The job is enqueued by the NestJS API at:
    POST /api/v1/price-predictions/forecast/trigger

or by the NestJS cron scheduler (FORECAST_CRON env var, default: weekly Sunday 2 AM).

Model selection strategy per tier:
    rich     (>= 90 pts)  -> Prophet (primary) + ETS (baseline)  = 6 rows/product
    moderate (>= 20 pts)  -> Prophet (primary) + ETS (baseline)  = 6 rows/product
    sparse   (>= 10 pts)  -> ETS only                            = 3 rows/product
    insufficient (< 10)   -> skipped

If Prophet fails for a product, ETS still runs as a fallback. A product is
only counted as "failed" if both models error out and zero rows are produced.
"""

import logging
from datetime import datetime, timezone
from typing import List, Optional

import redis.asyncio as redis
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
from job_logger import log_to_job

logger = logging.getLogger(__name__)
STOP_REQUEST_PREFIX = "jobs:stop-request"
stop_request_client = redis.Redis(host=REDIS_HOST, port=REDIS_PORT, decode_responses=True)


class StopRequestedError(Exception):
    """Raised when an admin requested a running forecast job to stop."""


def build_stop_request_key(job_id) -> str:
    return f"{STOP_REQUEST_PREFIX}:forecast:{job_id}"


async def ensure_job_not_stopped(job_id) -> None:
    if not job_id:
        return

    key = build_stop_request_key(job_id)
    if await stop_request_client.exists(key):
        await stop_request_client.delete(key)
        raise StopRequestedError(f"Forecast job {job_id} stopped by admin request")


async def process_forecast_job(job, token):
    """
    Process a single forecast job from the BullMQ queue.

    This async function is the BullMQ job handler - it receives a job object
    and processes it through the full pipeline. Progress is reported back via
    job.updateProgress() so the NestJS API can relay it to the frontend.

    Job data schema (all fields optional):
        productIds?: string[]   - subset of products to forecast (empty = all active)
        horizonDays?: number[]  - override horizons (default: config.HORIZONS = [7, 14, 30])
        modelName?: string      - "prophet" | "ets-baseline" | "all" (default: "all")

    Returns:
        Summary dict with total_products, predicted, skipped, failed, rows_written.
    """
    try:
        data = job.data or {}
        product_ids: Optional[List[str]] = data.get("productIds")
        job_run_id: Optional[str] = data.get("jobRunId")

        # Timestamp shared by all predictions in this batch, so downstream
        # consumers can identify which rows were generated together.
        predicted_at = datetime.now(timezone.utc).isoformat()

        logger.info(
            "Starting forecast job %s - products: %s",
            job.id,
            f"{len(product_ids)} specified" if product_ids else "ALL",
        )
        log_to_job(job_run_id, "info", f"Starting forecast job {job.id}")

        await ensure_job_not_stopped(job.id)

        # Stage 1: Data extraction
        await job.updateProgress(5)
        log_to_job(job_run_id, "info", "Stage 1: Extracting price data...")
        products = extract_all_products(product_ids)

        if not products:
            logger.warning("No products with price history found")
            log_to_job(job_run_id, "warn", "No products with price history found")
            return {"predicted": 0, "skipped": 0, "failed": 0}

        log_to_job(job_run_id, "info", f"Found {len(products)} products for forecasting")

        # Stage 2: Model training and prediction
        all_predictions: List[PredictionRow] = []
        skipped = 0
        failed = 0
        total = len(products)

        for i, (pid, product) in enumerate(products.items()):
            await ensure_job_not_stopped(job.id)

            if product.tier == TIER_INSUFFICIENT_LABEL:
                skipped += 1
                logger.debug("Skipping %s - insufficient data (%d points)", pid, product.data_points)
                continue

            before_count = len(all_predictions)
            had_model_error = False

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

            try:
                ets_preds = train_ets(product, predicted_at)
                all_predictions.extend(ets_preds)
            except Exception:
                had_model_error = True
                logger.exception("ETS failed for product %s", pid)

            if had_model_error and len(all_predictions) == before_count:
                failed += 1
                logger.error("No forecast rows produced for product %s due to model errors", pid)

            progress = 5 + int((i + 1) / total * 90)
            await job.updateProgress(progress)

        await ensure_job_not_stopped(job.id)

        # Stage 3: Database write-back
        await job.updateProgress(95)
        log_to_job(job_run_id, "info", f"Stage 3: Writing {len(all_predictions)} prediction rows to DB...")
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
        log_to_job(job_run_id, "info", f"Forecast complete: {predicted} predicted, {skipped} skipped, {failed} failed, {rows_written} rows written")
        return summary
    except StopRequestedError:
        logger.warning("Forecast job %s stopped by admin request", job.id)
        log_to_job(job_run_id, "warn", "Forecast stopped by admin request")
        raise
    finally:
        if job.id:
            await stop_request_client.delete(build_stop_request_key(job.id))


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
