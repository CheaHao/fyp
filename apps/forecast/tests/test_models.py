"""Tests for Prophet and ETS model pipelines."""

import pandas as pd
import pytest

from data import ProductData, TIER_RICH_LABEL, TIER_MODERATE_LABEL, TIER_SPARSE_LABEL
from models.prophet_model import _compute_pct, PredictionRow


class TestComputePct:
    def test_positive_change(self):
        result = _compute_pct(13.5, 12.0)
        assert result == pytest.approx(12.5)

    def test_negative_change(self):
        result = _compute_pct(10.0, 12.0)
        assert result == pytest.approx(-16.6667, rel=1e-3)

    def test_zero_change(self):
        result = _compute_pct(12.0, 12.0)
        assert result == pytest.approx(0.0)

    def test_zero_base_returns_none(self):
        result = _compute_pct(13.5, 0.0)
        assert result is None

    def test_large_increase(self):
        result = _compute_pct(24.0, 12.0)
        assert result == pytest.approx(100.0)

    def test_small_values(self):
        result = _compute_pct(0.55, 0.50)
        assert result == pytest.approx(10.0)


class TestPredictionRowFields:
    """Verify PredictionRow dataclass has all required fields."""

    def test_all_fields_present(self):
        row = PredictionRow(
            product_id="test-uuid",
            horizon_days=7,
            predicted_at="2026-03-01T00:00:00+00:00",
            target_date="2026-03-08",
            yhat=13.5,
            yhat_lower=12.0,
            yhat_upper=15.0,
            base_price=12.0,
            pct_change=12.5,
            pct_change_lower=0.0,
            pct_change_upper=25.0,
            model_name="prophet",
            model_version="1.0.0",
            dataset_version="ds-2026-03-01",
        )
        assert row.product_id == "test-uuid"
        assert row.horizon_days == 7
        assert row.base_price == 12.0
        assert row.pct_change == 12.5
        assert row.pct_change_lower == 0.0
        assert row.pct_change_upper == 25.0

    def test_nullable_confidence_fields(self):
        row = PredictionRow(
            product_id="test-uuid",
            horizon_days=7,
            predicted_at="2026-03-01T00:00:00+00:00",
            target_date="2026-03-08",
            yhat=13.5,
            yhat_lower=12.0,
            yhat_upper=15.0,
            base_price=0.0,
            pct_change=0.0,
            pct_change_lower=None,
            pct_change_upper=None,
            model_name="ets-baseline",
            model_version="1.0.0",
            dataset_version="ds-2026-03-01",
        )
        assert row.pct_change_lower is None
        assert row.pct_change_upper is None
