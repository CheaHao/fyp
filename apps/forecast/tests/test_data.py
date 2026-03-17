"""Tests for data extraction and tier classification."""

import pandas as pd
import pytest

from data import classify_tier, ProductData, TIER_RICH_LABEL, TIER_MODERATE_LABEL, TIER_SPARSE_LABEL, TIER_INSUFFICIENT_LABEL


class TestClassifyTier:
    def test_rich_tier(self):
        assert classify_tier(90) == TIER_RICH_LABEL
        assert classify_tier(200) == TIER_RICH_LABEL

    def test_moderate_tier(self):
        assert classify_tier(20) == TIER_MODERATE_LABEL
        assert classify_tier(89) == TIER_MODERATE_LABEL

    def test_sparse_tier(self):
        assert classify_tier(10) == TIER_SPARSE_LABEL
        assert classify_tier(19) == TIER_SPARSE_LABEL

    def test_insufficient_tier(self):
        assert classify_tier(0) == TIER_INSUFFICIENT_LABEL
        assert classify_tier(9) == TIER_INSUFFICIENT_LABEL

    def test_boundary_values(self):
        """Test exact boundary values between tiers."""
        assert classify_tier(9) == TIER_INSUFFICIENT_LABEL
        assert classify_tier(10) == TIER_SPARSE_LABEL
        assert classify_tier(19) == TIER_SPARSE_LABEL
        assert classify_tier(20) == TIER_MODERATE_LABEL
        assert classify_tier(89) == TIER_MODERATE_LABEL
        assert classify_tier(90) == TIER_RICH_LABEL
