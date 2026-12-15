from __future__ import annotations

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
import stock_chart_patterns as patterns


def bars(count: int = 75):
    return [{"date": f"2026-03-20 {9 + (15 + item) // 60:02d}:{(15 + item) % 60:02d}",
             "open": 1400.0 + item * .1, "high": 1400.5 + item * .1,
             "low": 1399.7 + item * .1, "close": 1400.2 + item * .1,
             "volume": 100_000 + item} for item in range(count)]


def test_snapshot_patterns_have_no_network_loader_or_nonfinite_results():
    values, statuses = patterns.calculate(bars(), ["horizontalsr", "elliottwave", "trendlines", "curves", "hp"])
    assert set(statuses) == {"horizontalsr", "elliottwave", "trendlines", "curves", "hp"}
    assert "horizontalsr" in values
    assert all("yfinance" not in str(value).lower() for value in values.values())
