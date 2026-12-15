from __future__ import annotations

from pathlib import Path
import sys

import pytest


ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
from stock_chart_empty import calculate_with_context


def row(day: str, minute: int) -> dict[str, float | str]:
    return {
        "date": f"{day} {9 + (15 + minute) // 60:02d}:{(15 + minute) % 60:02d}",
        "open": 100.0,
        "high": 101.0,
        "low": 99.0,
        "close": 100.5,
        "volume": 1_000.0,
    }


def test_context_rejects_overlap_before_calculation() -> None:
    value = row("2026-03-20", 0)
    with pytest.raises(ValueError, match="must not overlap"):
        calculate_with_context([value], [value], ["si_fib"])


def test_context_rejects_empty_history_before_calculation() -> None:
    with pytest.raises(ValueError, match="required"):
        calculate_with_context([], [row("2026-03-19", 0)], ["si_fib"])
