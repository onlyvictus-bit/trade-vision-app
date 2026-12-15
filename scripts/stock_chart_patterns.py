"""Snapshot-only implementations for Stock App's five external chart tools.

The original endpoints fetch their own data, use caches, and in a few cases
persist ML metrics.  This module keeps the original detector libraries and
their calculations, but accepts the ORB chart's closed OHLCV rows only.
It never imports ``server.py`` and never requests a provider.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path
from typing import Any, Mapping, Sequence

import numpy as np
import pandas as pd

STOCK_ROOT = Path(r"D:\Projects\trading-platforms\stock-app")
INDICATORS = STOCK_ROOT / "indicators"
PYHARMONICS = Path(r"D:\Projects\test1\opensource_indicators\pyharmonics\src")


def _imports() -> None:
    for path in (INDICATORS, PYHARMONICS):
        if str(path) not in sys.path:
            sys.path.insert(0, str(path))


def _frame(bars: Sequence[Mapping[str, Any]]) -> tuple[pd.DataFrame, list[str]]:
    rows: list[dict[str, float]] = []
    dates: list[str] = []
    for item in bars:
        date = str(item["date"])
        values = {name: float(item[name]) for name in ("open", "high", "low", "close", "volume")}
        if not all(math.isfinite(value) for value in values.values()):
            raise ValueError("nonfinite OHLCV")
        rows.append(values)
        dates.append(date)
    if len(rows) < 30:
        raise ValueError("at least 30 closed candles are required")
    index = pd.to_datetime(dates, format="%Y-%m-%d %H:%M", errors="raise")
    return pd.DataFrame(rows, index=index).rename(columns={
        "open": "Open", "high": "High", "low": "Low", "close": "Close", "volume": "Volume"
    }), dates


def _safe(value: Any) -> Any:
    if isinstance(value, Mapping):
        return {str(key): _safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, np.ndarray)):
        return [_safe(item) for item in value]
    if isinstance(value, np.generic):
        return _safe(value.item())
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    return value


def horizontal_sr(bars: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Original horizontal_sr detector, on supplied highs and lows."""
    _imports()
    from horizontal_sr import get_horizontal_sr_levels
    df, _ = _frame(bars)
    highs, lows = df["High"].to_numpy(float), df["Low"].to_numpy(float)
    prices = np.concatenate((highs, lows))
    levels = get_horizontal_sr_levels(prices, eps=0.015, min_samples=3)
    current = float(df["Close"].iloc[-1])
    output = []
    for level in levels[:20]:
        level = float(level)
        touches = int(np.sum(np.abs(prices - level) / level < 0.008))
        kind = "support" if level < current else "resistance"
        output.append({"price": round(level, 2), "type": kind,
                       "color": "#22c55e" if kind == "support" else "#ef4444",
                       "touches": touches, "strength": round(min(1.0, touches / 10), 3)})
    return {"levels": sorted(output, key=lambda item: item["price"], reverse=True)}


def elliott_wave(bars: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Original elliott_wave detector, retaining only same-snapshot points."""
    _imports()
    from elliott_wave import detect_elliott_waves
    df, dates = _frame(bars)
    high, low = df["High"].to_numpy(float), df["Low"].to_numpy(float)
    candidates: list[dict[str, Any]] = []
    for sensitivity in (2, 3, 5):
        candidates.extend(detect_elliott_waves(high, low, left=sensitivity, right=sensitivity, max_patterns=3))
    seen, patterns = set(), []
    for candidate in sorted(candidates, key=lambda item: item.get("end_bar", -1), reverse=True):
        end = int(candidate.get("end_bar", -1))
        if end in seen or not 0 <= end < len(dates):
            continue
        seen.add(end)
        points = [{**point, "ts": dates[int(point["bar"])]}
                  for point in candidate.get("points", []) if 0 <= int(point.get("bar", -1)) < len(dates)]
        if points:
            patterns.append(_safe({**candidate, "points": points, "timeframe": "snapshot"}))
        if len(patterns) == 6:
            break
    return {"patterns": patterns}


def trendlines(bars: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Original optimized trendline detector without trendln, clustering or ML."""
    _imports()
    from adv_trend_detector import detect_optimized_trendlines
    df, dates = _frame(bars)
    low, high, close = (df[name].to_numpy(float) for name in ("Low", "High", "Close"))
    support, resistance = detect_optimized_trendlines(low, high, close, len(close), min_touches=3)
    output = []
    for kind, candidates in (("support", support), ("resistance", resistance)):
        for candidate in candidates[:8]:
            # The Stock App keeps both the trendln and its dependency-free
            # optimized detector on this compatible shape.
            indexes, details = candidate
            slope, intercept = details[:2]
            start, end = max(0, int(indexes[0])), min(len(dates) - 1, int(indexes[-1]))
            output.append({"type": kind, "color": "#22c55e" if kind == "support" else "#ef4444",
                           "start": {"index": start, "date": dates[start], "price": round(float(slope * start + intercept), 2)},
                           "end": {"index": end, "date": dates[end], "price": round(float(slope * end + intercept), 2)},
                           "touches": len(indexes), "confidence": None})
    return {"lines": _safe(output), "events": [], "mode": "optimized-no-ml"}


def curves(bars: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Original curve_detector traces. ML training and persistence stay disabled."""
    _imports()
    from curve_detector import detect_curves_multiscale
    df, dates = _frame(bars)
    lower = df.rename(columns=str.lower)
    _, traces = detect_curves_multiscale(lower, return_traces=True)
    patterns = []
    for trace in (traces or [])[:30]:
        points = [{"index": int(round(x)), "date": dates[int(round(x))], "price": round(float(y), 2)}
                  for x, y in zip(trace.get("x", []), trace.get("y", []))
                  if 0 <= int(round(x)) < len(dates) and math.isfinite(float(y))]
        if points:
            patterns.append({"name": str(trace.get("kind", "curve")), "direction": trace.get("direction"),
                             "start_index": int(trace.get("start_bar", points[0]["index"])),
                             "end_index": int(trace.get("end_bar", points[-1]["index"])), "points": points})
    return {"patterns": patterns, "mode": "detector-no-ml"}


def harmonics(bars: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Original pyharmonics search, limited to the supplied snapshot."""
    _imports()
    from pyharmonics.technicals import OHLCTechnicals
    from pyharmonics.search import HarmonicSearch
    from pyharmonics import constants
    df, dates = _frame(bars)
    # pyharmonics uses lowercase constants while the original Stock App keeps
    # normalised Open/High/Low/Close frames for its own calculation helpers.
    technicals = OHLCTechnicals(df.rename(columns=str.lower), "ORB", "snapshot", peak_spacing=max(3, len(df) // 40))
    search = HarmonicSearch(technicals, fib_tolerance=0.05, check_anchor=False)
    search.search()
    try:
        search.forming(percent_c_to_d=0.7)
    except Exception:
        pass
    patterns, seen = [], set()
    position = {pd.Timestamp(timestamp): index for index, timestamp in enumerate(df.index)}
    for family in (constants.XABCD, constants.ABCD):
        for formed in (True, False):
            groups = search.get_patterns(family=family, formed=formed) or {}
            for pattern in [item for group in groups.values() for item in (group or [])]:
                indices = [position.get(pd.Timestamp(item), -1) for item in pattern.x]
                if not indices or any(item < 0 or item >= len(dates) for item in indices):
                    continue
                signature = tuple(indices)
                if signature in seen:
                    continue
                seen.add(signature)
                patterns.append({"name": str(pattern.name).title(), "formed": formed,
                                 "bull": bool(pattern.bullish),
                                 "points": [{"index": index, "date": dates[index], "price": round(float(price), 2)}
                                            for index, price in zip(indices, pattern.y)]})
    return {"patterns": patterns[:30]}


CALCULATORS = {"hp": harmonics, "curves": curves, "trendlines": trendlines,
               "horizontalsr": horizontal_sr, "elliottwave": elliott_wave}


def calculate(bars: Sequence[Mapping[str, Any]], keys: Sequence[str]) -> tuple[dict[str, Any], dict[str, str]]:
    values: dict[str, Any] = {}
    statuses: dict[str, str] = {}
    for key in dict.fromkeys(keys):
        try:
            value = CALCULATORS[key](bars)
            values[key] = _safe(value)
            primary = "levels" if key == "horizontalsr" else "lines" if key == "trendlines" else "patterns"
            statuses[key] = "AVAILABLE" if values[key].get(primary) else "EMPTY_OUTPUT"
        except ImportError as error:
            statuses[key] = f"UNAVAILABLE_IMPORTERROR_{type(error).__name__}"
        except Exception as error:
            statuses[key] = f"UNAVAILABLE_{type(error).__name__.upper()}"
    return values, statuses
