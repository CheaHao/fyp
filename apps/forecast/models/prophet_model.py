"""
# ─── FORECAST PIPELINE — STAGE 2: PROPHET MODEL ──────────────────────────────
#
# prophet_model.py is the model training stage. train_prophet() receives a
# ProductData (from data.py) and trains a Facebook Prophet model to generate
# price forecasts for the next 7, 14, and 30 days.
#
# Pipeline position:  data.py  →  worker.py  →  [prophet_model.py]  →  writer.py
#
# Prophet is a Bayesian additive regression model (trend + seasonality + holidays).
# Under the hood it compiles a Stan model and runs MCMC sampling via CmdStanPy.
# Each product's model is trained independently in a subprocess (ProcessPoolExecutor).
#
# Key configuration choices (in train_prophet()):
#
#   yearly_seasonality:   Only enabled for 'rich' tier (>= 90 days). Annual patterns
#                         require at least a full year of data to estimate reliably.
#                         Enabling it on sparse data causes overfitting.
#
#   weekly_seasonality:   Disabled — grocery prices in Malaysia don't have meaningful
#                         day-of-week patterns (unlike retail foot traffic).
#
#   daily_seasonality:    Disabled — price observations are one-per-day aggregates.
#
#   add_country_holidays: 'MY' — Malaysian holidays (Hari Raya, CNY, Deepavali, etc.)
#                         significantly impact grocery shopping and prices.
#
#   interval_width=0.80:  80% confidence interval. 95% CI tends to be too wide to be
#                         actionable for price forecasting.
#
#   uncertainty_samples=200: Reduced from default 1000 — ~80% faster CI estimation
#                         with <5% quality loss for 80% CI.
#
#   n_changepoints=15:    Reduced from default 25 — grocery prices have few genuine
#                         structural breakpoints; overfitting is a bigger risk.
#
# Output: List[PredictionRow] — 3 rows per product (one per horizon: 7, 14, 30 days).
#         Empty list if base_price == 0 (cannot compute meaningful % changes).
"""

import logging
from dataclasses import dataclass
from typing import List

import pandas as pd
from prophet import Prophet

from config import HORIZONS, MODEL_VERSION
from data import ProductData, TIER_RICH_LABEL

logger = logging.getLogger(__name__)


@dataclass
class PredictionRow:
    """
    A single prediction row ready for DB insertion into price_predictions.

    This dataclass is the shared contract between the model layer and writer.py.

    Attributes:
        product_id:       UUID of the product being predicted.
        horizon_days:     How many days into the future (7, 14, or 30).
        predicted_at:     ISO timestamp of when the forecast was generated.
        target_date:      The specific future date being predicted (YYYY-MM-DD).
        yhat:             Point forecast - predicted price in MYR.
        yhat_lower:       Lower bound of the 80% confidence interval.
        yhat_upper:       Upper bound of the 80% confidence interval.
        base_price:       Most recent observed price (denominator for % change).
        pct_change:       Predicted % change from base_price to yhat.
        pct_change_lower: % change for yhat_lower (None if base_price is 0).
        pct_change_upper: % change for yhat_upper (None if base_price is 0).
        model_name:       "prophet".
        model_version:    Semantic version from config.MODEL_VERSION.
        dataset_version:  Tag identifying the data snapshot (e.g. "ds-2026-03-17").
    """
    product_id: str
    horizon_days: int
    predicted_at: str       # ISO timestamp
    target_date: str        # YYYY-MM-DD
    yhat: float
    yhat_lower: float
    yhat_upper: float
    base_price: float
    pct_change: float
    pct_change_lower: float | None
    pct_change_upper: float | None
    model_name: str
    model_version: str
    dataset_version: str


def _compute_pct(value: float, base: float) -> float | None:
    """
    Compute percentage change from base price.

    Formula: ((value - base) / base) * 100

    Returns None if base is zero to avoid division-by-zero errors.
    Used by Prophet to populate pct_change fields.
    Clamped to +/-999.9999 to fit the NUMERIC(7,4) column constraint.
    """
    if base == 0:
        return None
    pct = ((value - base) / base) * 100.0
    return max(-999.9999, min(999.9999, pct))


def train_prophet(product: ProductData, predicted_at: str) -> List[PredictionRow]:
    """
    Train Prophet on a single product and generate predictions for all horizons.

    Steps:
      1. Configure Prophet based on product tier:
         - Rich (>= 90 pts): yearly seasonality ON (enough data for annual patterns)
         - Moderate / Sparse (>= 5): yearly seasonality OFF (not enough for a full year)
         - Weekly/daily seasonality always OFF (grocery prices don't have strong
           day-of-week or hour-of-day patterns in our data)
      2. Add Malaysian public holidays as regressors (holidays affect grocery prices).
      3. Fit the model on the product's time series (ds, y).
      4. Generate a future DataFrame extending from the last observation to
         max(HORIZONS) days ahead.
      5. Extract the point forecast and 80% CI for each target horizon.
      6. Compute percentage changes relative to base_price.

    Args:
        product:      ProductData from data.py with df, base_price, tier.
        predicted_at: ISO timestamp shared across all predictions in the batch.

    Returns:
        List of PredictionRow - one per horizon (typically 3: 7d, 14d, 30d).
        Empty list if base_price is 0 (can't compute meaningful % changes).
    """
    if product.base_price == 0:
        logger.warning("Product %s has base_price=0, skipping Prophet", product.product_id)
        return []

    # Configure Prophet based on tier - only rich-tier products get yearly
    # seasonality because they have enough history to estimate annual patterns.
    is_rich = product.tier == TIER_RICH_LABEL
    model = Prophet(
        yearly_seasonality=is_rich,       # Only for >= 90 data points
        weekly_seasonality=False,         # Grocery prices don't vary by weekday
        daily_seasonality=False,          # No intra-day data
        interval_width=0.80,              # 80% confidence interval (industry standard)
        uncertainty_samples=200,          # Reduced from default 1000 — 80% faster CI estimation
        n_changepoints=15,                # Reduced from default 25 — fewer is sufficient for grocery prices
    )

    # Malaysian holidays (Hari Raya, Chinese New Year, etc.) significantly
    # impact grocery prices and shopping patterns.
    model.add_country_holidays(country_name="MY")

    # Fit the model - this triggers CmdStanPy MCMC sampling behind the scenes.
    # Each chain takes ~0.5-1s per product.
    model.fit(product.df)

    # Generate future dates up to the maximum horizon (30 days by default).
    # make_future_dataframe includes historical dates + future dates, so
    # predict() returns both in-sample fit and out-of-sample forecasts.
    max_horizon = max(HORIZONS)
    future = model.make_future_dataframe(periods=max_horizon, freq="D")
    forecast = model.predict(future)

    # Extract prediction rows for each horizon (7, 14, 30 days)
    results: List[PredictionRow] = []
    last_date = product.df["ds"].max()

    for horizon in HORIZONS:
        target_date = last_date + pd.Timedelta(days=horizon)

        # Look up the forecast row matching this target date
        row = forecast[forecast["ds"] == target_date]
        if row.empty:
            logger.warning(
                "No forecast row for product %s horizon %d (target %s)",
                product.product_id, horizon, target_date,
            )
            continue

        # Extract point forecast and confidence interval bounds
        yhat = float(row["yhat"].iloc[0])
        yhat_lower = float(row["yhat_lower"].iloc[0])
        yhat_upper = float(row["yhat_upper"].iloc[0])

        results.append(PredictionRow(
            product_id=product.product_id,
            horizon_days=horizon,
            predicted_at=predicted_at,
            target_date=target_date.strftime("%Y-%m-%d"),
            yhat=yhat,
            yhat_lower=yhat_lower,
            yhat_upper=yhat_upper,
            base_price=product.base_price,
            pct_change=_compute_pct(yhat, product.base_price) or 0.0,
            pct_change_lower=_compute_pct(yhat_lower, product.base_price),
            pct_change_upper=_compute_pct(yhat_upper, product.base_price),
            model_name="prophet",
            model_version=MODEL_VERSION,
            dataset_version=f"ds-{predicted_at[:10]}",
        ))

    return results
