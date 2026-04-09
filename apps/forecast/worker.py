"""
# ─── FORECAST PIPELINE — ORCHESTRATOR ────────────────────────────────────────
#
# worker.py is the Python BullMQ job handler and pipeline orchestrator. It is
# the SOLE consumer of the 'forecast' BullMQ queue — the NestJS ForecastEventsListener
# only observes queue events via pub/sub and does NOT consume jobs.
#
# Pipeline position (Python side):
#   data.py → [worker.py] → models/prophet_model.py → writer.py
#
# Full pipeline position (cross-language):
#   NestJS API (POST /forecast/trigger)
#     → forecastQueue.add('forecast-manual', { jobRunId, productIds })
#       → HERE: process_forecast_job()                      ← Python consumes
#           Stage 1: data.py.extract_all_products()         ← psycopg2 SQL
#           Stage 2: prophet_model.train_prophet() per product ← Prophet MCMC
#           Stage 3: writer.write_predictions()             ← psycopg2 batch INSERT
#       → ForecastEventsListener.onCompleted()              ← NestJS observes
#           → jobsService.completeRun(jobRunId)             ← job_runs updated
#
# Concurrency: 1 (set in start_worker()). Prophet is CPU + memory intensive;
# running two jobs concurrently risks OOM inside the container.
#
# Lock duration: 2 hours. A full run over all products takes 40+ minutes;
# BullMQ's default 30s lock would cause the job to be marked stalled.
#
# Stop mechanism: Admin sets Redis key "jobs:stop-request:forecast:{jobId}".
# ensure_job_not_stopped() checks this key at three checkpoints and raises
# StopRequestedError if found, causing the job to fail with a stop reason.
#
# Progress reporting: job.updateProgress(0-100) at milestones so the admin
# dashboard can show a real-time progress bar.
# ─────────────────────────────────────────────────────────────────────────────
"""

import asyncio
import logging
import os
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timezone
from typing import List, Optional

import redis.asyncio as redis
from bullmq import Worker

from config import REDIS_HOST, REDIS_PORT
from data import (
    extract_all_products,
    TIER_INSUFFICIENT_LABEL,
)
from models.prophet_model import PredictionRow, train_prophet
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
        modelName?: string      - "prophet" (default: "prophet")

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
        failed = 0
        total = len(products)

        # Split products into eligible and skipped tiers
        eligible = [(pid, p) for pid, p in products.items() if p.tier != TIER_INSUFFICIENT_LABEL]
        skipped_items = [(pid, p) for pid, p in products.items() if p.tier == TIER_INSUFFICIENT_LABEL]
        skipped = len(skipped_items)

        for pid, product in skipped_items:
            message = f"Not enough data for prediction for product {pid} ({product.data_points} points)"
            logger.info(message)
            log_to_job(job_run_id, "warn", message)

        await ensure_job_not_stopped(job.id)

        # Train Prophet in parallel, processing in batches so we can report
        # progress and honour stop requests between batches.
        max_workers = min(os.cpu_count() or 4, max(len(eligible), 1), 8)
        batch_size = max_workers * 4  # ~4 rounds per batch keeps workers busy
        log_to_job(job_run_id, "info", f"Training {len(eligible)} products (workers={max_workers}, batch={batch_size})")

        processed = 0
        loop = asyncio.get_running_loop()
        with ProcessPoolExecutor(max_workers=max_workers) as executor:
            for batch_start in range(0, len(eligible), batch_size):
                await ensure_job_not_stopped(job.id)

                batch = eligible[batch_start : batch_start + batch_size]
                futures = [
                    loop.run_in_executor(executor, train_prophet, product, predicted_at)
                    for _pid, product in batch
                ]
                results = await asyncio.gather(*futures, return_exceptions=True)

                for (pid, product), result in zip(batch, results):
                    if isinstance(result, BaseException):
                        failed += 1
                        logger.error("Prophet failed for product %s (tier=%s): %s", pid, product.tier, result)
                    else:
                        all_predictions.extend(result)
                        if not result:
                            failed += 1

                processed += len(batch)
                progress = 5 + int(processed / len(eligible) * 90)
                await job.updateProgress(progress)
                log_to_job(job_run_id, "info", f"Trained {processed}/{len(eligible)} products")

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
            "lockDuration": 7200000,      # 2 hours — forecast jobs can run 40min+
            "stalledInterval": 7200000,   # Match lock duration
        },
    )

    return worker
