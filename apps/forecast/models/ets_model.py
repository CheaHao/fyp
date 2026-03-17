"""
ETS (Holt-Winters Exponential Smoothing) baseline model for price predictions.

This module provides a simpler, more robust forecasting model that complements
Prophet. It serves two purposes:

  1. **Primary model for sparse-tier products** (10-19 data points) where
     Prophet doesn't have enough data to fit reliably.
  2. **Baseline comparison for rich/moderate products** — every product that
     gets a Prophet forecast also gets an ETS forecast, allowing downstream
     consumers to compare model performance.

ETS decomposes the time series into three components:
  - Error  (E): additive noise
  - Trend  (T): additive linear trend (enabled when >= 5 data points)
  - Seasonality (S): additive weekly cycle (enabled when >= 14 data points,
    i.e. at least 2 full weekly cycles)

Unlike Prophet, ETS does not produce native confidence intervals, so we
approximate an 80% CI using residual standard deviation scaled by sqrt(horizon).

Pipeline position:  data.py  →  worker.py  →  [ets_model.py]  →  writer.py
"""

import logging
from typing import List

import numpy as np
import pandas as pd
from statsmodels.tsa.holtwinters import ExponentialSmoothing

from config import HORIZONS, MODEL_VERSION
from data import ProductData
from models.prophet_model import PredictionRow, _compute_pct

logger = logging.getLogger(__name__)


def train_ets(product: ProductData, predicted_at: str) -> List[PredictionRow]:
    """
    Train Holt-Winters ETS on a single product and generate predictions.

    Steps:
      1. Convert the product's DataFrame into a daily-frequency time series,
         forward-filling any gaps (ETS requires a regular, gap-free series).
      2. Choose model complexity based on data length:
         - >= 14 points: additive trend + additive weekly seasonality (7-day cycle)
         - >= 5 points:  additive trend only (not enough for weekly patterns)
         - < 5 points:   simple exponential smoothing (no trend, no seasonality)
      3. Fit the model with optimized smoothing parameters.
      4. Forecast out to max(HORIZONS) days.
      5. Approximate 80% confidence intervals using residual std × 1.28 × sqrt(h),
         where 1.28 is the z-score for a two-sided 80% interval and sqrt(h)
         accounts for growing uncertainty over longer horizons.

    If the full model fails to converge, falls back to a minimal ETS model
    (no trend, no seasonality) which is essentially a weighted moving average.

    Args:
        product:      ProductData from data.py with df, base_price, tier.
        predicted_at: ISO timestamp shared across all predictions in the batch.

    Returns:
        List of PredictionRow — one per horizon (typically 3: 7d, 14d, 30d).
        Empty list if base_price is 0 or insufficient data after resampling.
    """
    if product.base_price == 0:
        logger.warning("Product %s has base_price=0, skipping ETS", product.product_id)
        return []

    # Convert to a regular daily time series. ETS requires evenly-spaced
    # observations, so we fill any missing dates with the previous day's price.
    ts = product.df.set_index("ds")["y"].asfreq("D")
    ts = ts.ffill()  # forward-fill gaps for ETS

    if len(ts) < 2:
        logger.warning("Product %s has <2 points after resampling, skipping ETS", product.product_id)
        return []

    # ── Choose model complexity based on available data ──────────────────
    # Trend: need at least 5 points to estimate a meaningful linear trend.
    use_trend = "add" if len(ts) >= 5 else None

    # Seasonality: need at least 2 full weekly cycles (14 days) to estimate
    # a 7-day seasonal pattern. Using fewer points risks overfitting.
    use_seasonal = None
    seasonal_periods = None
    if len(ts) >= 14:
        use_seasonal = "add"
        seasonal_periods = 7

    # ── Fit the model ────────────────────────────────────────────────────
    # optimized=True lets statsmodels find the best smoothing parameters
    # (alpha, beta, gamma) via maximum likelihood estimation.
    try:
        model = ExponentialSmoothing(
            ts,
            trend=use_trend,
            seasonal=use_seasonal,
            seasonal_periods=seasonal_periods,
        ).fit(optimized=True)
    except Exception:
        # Fallback: if the model fails to converge (e.g. numeric instability),
        # use the simplest possible ETS — no trend, no seasonality.
        # This is essentially exponential smoothing = weighted moving average.
        logger.warning("ETS fit failed for product %s, falling back to simple model", product.product_id)
        model = ExponentialSmoothing(ts, trend=None, seasonal=None).fit(optimized=True)

    # Generate point forecasts for all days up to the max horizon
    max_horizon = max(HORIZONS)
    forecast = model.forecast(max_horizon)

    # ── Approximate confidence intervals ─────────────────────────────────
    # ETS doesn't produce native prediction intervals (unlike Prophet).
    # We approximate them using the residual standard deviation:
    #   margin = z_80% × σ_residual × √(horizon)
    # where z_80% = 1.28 (two-sided 80% CI, matching Prophet's interval_width=0.80)
    # and √(horizon) accounts for prediction uncertainty growing over time.
    residuals = model.resid.dropna()
    std = float(residuals.std()) if len(residuals) > 1 else 0.0

    results: List[PredictionRow] = []
    last_date = product.df["ds"].max()

    for horizon in HORIZONS:
        target_date = last_date + pd.Timedelta(days=horizon)

        # Look up the forecast value by date index
        if target_date in forecast.index:
            yhat = float(forecast.loc[target_date])
        else:
            # Fallback: if the date index doesn't match (timezone/freq issues),
            # use positional indexing (0-based, so horizon 7 → index 6).
            idx = horizon - 1
            if idx < len(forecast):
                yhat = float(forecast.iloc[idx])
            else:
                continue

        # Compute approximate 80% confidence interval bounds
        margin = 1.28 * std * np.sqrt(horizon)
        yhat_lower = yhat - margin
        yhat_upper = yhat + margin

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
            model_name="ets-baseline",
            model_version=MODEL_VERSION,
            dataset_version=f"ds-{predicted_at[:10]}",
        ))

    return results
