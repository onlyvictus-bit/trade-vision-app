"""Diagnose chart entries with no visible output on caller-supplied OHLCV.

This is a read-only diagnostic.  It distinguishes an empty signal from an
exception hidden by an existing indicator wrapper and checks the same group on
the current session and a longer saved history.
"""
from __future__ import annotations

import importlib
import json
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Callable

import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "apps" / "api"
STOCK = Path(r"D:\Projects\trading-platforms\stock-app")


@dataclass(frozen=True)
class Finding:
    key: str
    bars: int
    value_type: str
    value_count: int | None
    status: str
    reason: str


def frame(bars: list[dict[str, Any]]) -> pd.DataFrame:
    timestamps = pd.to_datetime([bar["date"] for bar in bars])
    result = pd.DataFrame(
        [{name: bar[name] for name in ("open", "high", "low", "close", "volume")} for bar in bars],
        index=timestamps,
    )
    result.columns = ["Open", "High", "Low", "Close", "Volume"]
    return result


def _normalise(value: Any) -> tuple[str, int | None]:
    if isinstance(value, (list, tuple)):
        return type(value).__name__, len(value)
    if isinstance(value, dict):
        return "dict", len(value)
    return type(value).__name__, None


def inspect(keys: list[str], bars: list[dict[str, Any]]) -> list[Finding]:
    """Run exact registered functions without the wrapper's broad catch."""
    if str(API) not in sys.path:
        sys.path.insert(0, str(API))
    if str(STOCK) not in sys.path:
        sys.path.insert(0, str(STOCK))
    si = importlib.import_module("app.vendor.stock_app.shared.indicators.self_indc")
    pta = importlib.import_module("shared.indicators.pta_signal_markers")
    history = frame(bars)
    output: list[Finding] = []
    for key in keys:
        resolved = {"si_3inside_f": "si_three_inside_filtered"}.get(key, key)
        registry = si.SELF_INDC_REGISTRY if resolved.startswith("si_") else pta.PTA_SIGNAL_REGISTRY
        func: Callable[..., Any] = registry[resolved].compute_fn if resolved.startswith("si_") else registry[resolved]
        try:
            # Chandelier's existing wrapper returns [] for every error.  Load
            # its exact dependency first so the diagnostic does not describe
            # an ImportError as a real no-signal result.
            if resolved == "si_chandelier":
                path = Path(r"D:\Projects\test1\opensource_indicators\finta")
                if str(path) not in sys.path:
                    sys.path.append(str(path))
                importlib.import_module("finta")
                si._load_module("finta_chandelier").calculate_indicators(si._norm(history))
            value = func(history)
            kind, count = _normalise(value)
            status = "VALUE" if count is None or count else "EMPTY"
            reason = "no visible event, verify underlying signal and warmup separately" if status == "EMPTY" else "returned data"
        except Exception as error:  # This reports what the existing broad wrapper hides.
            kind, count = type(error).__name__, None
            status = "ERROR"
            reason = f"{type(error).__name__}: {error}"
        output.append(Finding(key, len(bars), kind, count, status, reason))
    return output


def calculate_with_context(
    current_bars: list[dict[str, Any]],
    prior_complete_bars: list[dict[str, Any]],
    keys: list[str],
) -> dict[str, Any]:
    """Calculate on closed history and retain only current-chart marker times.

    ``current_bars`` must follow ``prior_complete_bars`` with no overlap.  The
    Result values are marker lists only.  They go through the original
    ``compute_selected`` sanitiser and use current-frame indexes, while their
    original timestamps remain intact for the existing renderer.
    """
    if not current_bars or not prior_complete_bars:
        raise ValueError("closed current and prior history are required")
    combined = prior_complete_bars + current_bars
    if combined != sorted(combined, key=lambda row: row["date"]):
        raise ValueError("history must be chronologically ordered")
    if {row["date"] for row in prior_complete_bars} & {row["date"] for row in current_bars}:
        raise ValueError("history bars must not overlap")
    if str(API) not in sys.path:
        sys.path.insert(0, str(API))
    if str(STOCK) not in sys.path:
        sys.path.insert(0, str(STOCK))
    si = importlib.import_module("app.vendor.stock_app.shared.indicators.self_indc")
    pta = importlib.import_module("shared.indicators.pta_signal_markers")
    current_times = {row["date"] for row in current_bars}
    history = frame(combined)
    results: dict[str, Any] = {}
    for requested in keys:
        key = {"si_3inside_f": "si_three_inside_filtered"}.get(requested, requested)
        if key.startswith("si_"):
            value = si.compute_selected(history, [key]).get(key, [])
        else:
            value = pta.compute_selected(history, [key]).get(key, [])
        if not isinstance(value, list):
            raise TypeError(f"{requested} is not a marker-list indicator")
        filtered = []
        for item in value:
            if not isinstance(item, dict) or str(item.get("time", "")) not in current_times:
                continue
            current_item = dict(item)
            if isinstance(current_item.get("index"), int):
                current_item["index"] -= len(prior_complete_bars)
                if not 0 <= current_item["index"] < len(current_bars):
                    continue
            filtered.append(current_item)
        results[requested] = filtered
    return results


if __name__ == "__main__":
    # Parent-owned focused runner supplies real closed bars as JSON on stdin.
    payload = json.load(sys.stdin)
    keys = payload["keys"]
    all_bars = payload["bars"]
    current = int(payload.get("current", len(all_bars)))
    report = {
        "current": [asdict(row) for row in inspect(keys, all_bars[-current:])],
        "longer": [asdict(row) for row in inspect(keys, all_bars)],
    }
    print(json.dumps(report, indent=2))
