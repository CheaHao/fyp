"""
Configuration loaded from environment variables.

Central configuration module for the forecast worker. All tuneable settings
(database credentials, Redis address, model hyper-parameters) are read from
environment variables at import time so every other module can simply do:

    from config import DATABASE_URL, HORIZONS, ...

A `.env` file in the project root is loaded automatically via python-dotenv
for local development; in Docker the environment block in docker-compose.yml
takes precedence.
"""

import os
from dotenv import load_dotenv

load_dotenv()

# ─── PostgreSQL ───────────────────────────────────────────────────────────────
# Connection details for the ValueTrack PostgreSQL database.
# Individual components are exposed so they can be re-used if needed, but
# DATABASE_URL is what most modules actually import.
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_USER = os.getenv("DB_USER", "valuetrack")
DB_PASSWORD = os.getenv("DB_PASSWORD", "valuetrack")
DB_NAME = os.getenv("DB_NAME", "valuetrack")

# Full connection string used by psycopg2 in data.py and writer.py.
# Prefer the explicit DATABASE_URL env var if set (Docker sets it);
# otherwise fall back to constructing one from the individual components.
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}",
)

# ─── Redis ────────────────────────────────────────────────────────────────────
# Redis is used by BullMQ as the message broker for the "forecast" job queue.
# The Python worker (worker.py) connects here to consume jobs enqueued by the
# NestJS API (POST /price-predictions/forecast/trigger).
REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))

# ─── Forecast settings ───────────────────────────────────────────────────────
# HORIZONS: the number of days into the future to predict.
# For each product, both Prophet and ETS generate one prediction row per
# horizon value, so 3 horizons × 2 models = 6 rows per product.
HORIZONS = [7, 14, 30]

# Semantic version stamped onto every prediction row so downstream consumers
# can filter or compare outputs from different model iterations.
MODEL_VERSION = "1.0.0"

# ─── Data sufficiency tiers ──────────────────────────────────────────────────
# Products are classified into tiers based on how many daily price data points
# they have. This determines which forecasting model(s) are applied:
#
#   rich     (>= 90 days)  → Prophet + ETS (both models)
#   moderate (>= 20 days)  → Prophet + ETS (both models)
#   sparse   (>= 10 days)  → ETS only (Prophet needs more data to be reliable)
#   insufficient (< 10)    → skipped entirely (not enough data)
TIER_RICH = 90
TIER_MODERATE = 20
TIER_SPARSE = 10
