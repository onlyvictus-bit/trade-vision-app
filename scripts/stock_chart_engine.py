"""Local, source-bound Stock App chart calculation adapter.

This adapter deliberately evaluates only pure calculation functions parsed from
the actual Stock App ``server.py`` source.  It does not import that server,
create its FastAPI application, start its scheduler, open a database, fetch
market data, or contact an external service.  The caller supplies every OHLCV
bar and chooses the indicator keys.

Provenance:
    D:/Projects/trading-platforms/stock-app/server.py
    D:/Projects/trading-platforms/stock-app/shared/indicators/*.py
"""
from __future__ import annotations

import ast
import hashlib
import copy
import importlib
import math
import os
import sys
from functools import lru_cache
from pathlib import Path
from typing import Any, Mapping, Sequence

import numpy as np
import pandas as pd


STOCK_APP_ROOT = Path(
    os.environ.get("STOCK_APP_HOME", r"D:\Projects\trading-platforms\stock-app")
).resolve()
STOCK_APP_SERVER = STOCK_APP_ROOT / "server.py"
TRADE_VISION_API_ROOT = Path(__file__).resolve().parents[1] / "apps" / "api"

# The menu has keys such as ``si_aflow`` while the Stock App API resolves to
# the complete registry key.  The original server has the authoritative map.
_FALLBACK_ALIASES = {
    "si_aflow": "si_adaptive_flow",
    "si_outside": "si_outside_rev",
    "si_3inside": "si_three_inside",
    "si_3inside_f": "si_three_inside_filtered",
    "si_darkcloud": "si_dark_cloud",
    "si_volexh": "si_vol_exh",
    "si_swing": "si_swing_str",
    "si_inout": "si_inside_out",
    "fmfm300": "si_fmfm300",
    "si_ichi_osc": "si_ichi_trend_osc",
    "si_inside_candle": "si_inside_candle_strategy",
    "si_sweep_inside": "si_sweep_inside_rr",
    "si_orr": "si_opening_range_rev",
    "si_hyb_orr": "si_hyb_opening_range_rev",
}

_BASE_ALIASES: dict[str, tuple[str, ...]] = {
    "ma": ("ma5", "ma20", "ma60"),
    "trf": ("trf1", "trf2", "trf_signals"),
}
# Only the local chart needs these moved source roots. No package installation
# or changes to the independent application's Python environment.
_CHART_LIBRARIES = {
    "si_kc_pyti": ("test in claud/pyti", "pyti.keltner_bands"),
    "si_sar_tapy": ("test in claud/ta-py", "ta_py"),
    "si_chandelier": ("opensource_indicators/finta", "finta"),
    "si_mp_va": ("opensource_indicators/py-market-profile/src", "market_profile"),
}
_NEEDS_PRIOR = {"si_cpr", "si_cpr_v4", "si_mp_va"}
_CONTEXT_MARKERS = {"pta_drawdown", "pta_entropy", "si_chandelier", "si_three_inside_filtered", "si_hybrid_ml", "si_fib", "si_zz_swing", "si_har_zz", "si_harmonic"}
_EXTERNAL_MENU_KEYS = {"hp", "curves", "trendlines", "horizontalsr", "elliottwave"}


class ChartEngineError(ValueError):
    """A caller-visible source or input error without a synthetic fallback."""


def _source_error() -> ChartEngineError:
    return ChartEngineError(f"Stock App source unavailable: {STOCK_APP_SERVER}")


@lru_cache(maxsize=1)
def _function_nodes() -> dict[str, ast.FunctionDef | ast.AsyncFunctionDef]:
    if not STOCK_APP_SERVER.is_file() or hashlib.sha256(STOCK_APP_SERVER.read_bytes()).hexdigest() != "9f10605771460531ff26fee5b3ec2834cd0a8754ffbcf75de5d3b261d45fa0d8":
        raise _source_error()
    tree = ast.parse(STOCK_APP_SERVER.read_text(encoding="utf-8"), str(STOCK_APP_SERVER))
    return {
        node.name: node
        for node in tree.body
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    }


def _called_names(node: ast.AST) -> set[str]:
    return {child.id for child in ast.walk(node) if isinstance(child, ast.Name) and isinstance(child.ctx, ast.Load)}


@lru_cache(maxsize=1)
def _server_functions() -> dict[str, Any]:
    """Compile a closure of Stock App pure helpers without importing server.py."""
    # _compute_pta_home_overlays imports shared.indicators.pta even
    # when no other Stock App route has run in this process yet.
    if str(STOCK_APP_ROOT) not in sys.path:
        sys.path.insert(0, str(STOCK_APP_ROOT))
    nodes = _function_nodes()
    wanted = {"_compute_base_indicators", "_compute_single_indicator", "_format_stock_bars", "_resolve_indicator_key"}
    queued = list(wanted)
    while queued:
        name = queued.pop()
        node = nodes.get(name)
        if node is None:
            continue
        for child in _called_names(node):
            if child in nodes and child not in wanted:
                wanted.add(child)
                queued.append(child)
    module = ast.Module(
        body=[
            ast.ImportFrom(module="__future__", names=[ast.alias(name="annotations")], level=0),
            *(copy.deepcopy(nodes[name]) for name in nodes if name in wanted),
        ],
        type_ignores=[],
    )
    ast.fix_missing_locations(module)
    namespace: dict[str, Any] = {
        "__file__": str(STOCK_APP_SERVER),
        "pd": pd,
        "np": np,
        "math": math,
        "Path": Path,
        "Dict": dict,
        "Any": Any,
        "Mapping": Mapping,
        "FRONTEND_INDICATOR_ALIASES": _original_aliases(),
    }
    exec(compile(module, str(STOCK_APP_SERVER), "exec"), namespace)
    return namespace


@lru_cache(maxsize=1)
def _original_aliases() -> dict[str, str]:
    """Read the original assignment without evaluating the server module."""
    tree = ast.parse(STOCK_APP_SERVER.read_text(encoding="utf-8"), str(STOCK_APP_SERVER))
    for node in tree.body:
        if not isinstance(node, ast.Assign):
            continue
        if any(isinstance(target, ast.Name) and target.id == "FRONTEND_INDICATOR_ALIASES" for target in node.targets):
            value = ast.literal_eval(node.value)
            if isinstance(value, dict):
                return {str(key): str(item) for key, item in value.items()}
    return dict(_FALLBACK_ALIASES)


def _vendor_module(prefix: str) -> Any:
    """Load the exact available registry for each Stock App chart family.

    The original chart's ``server.py`` expects a newer ``SELF_INDC_REGISTRY``
    than the co-located historical ``shared/indicators/self_indc.py`` supplies.
    Trade Vision already vendors that compatible registry.  PTA is compatible
    with the original Stock App source.  Keeping the two paths explicit avoids
    silently treating the historical wrapper as the current registry.
    """
    if prefix == "si_":
        if str(TRADE_VISION_API_ROOT) not in sys.path:
            sys.path.insert(0, str(TRADE_VISION_API_ROOT))
        return importlib.import_module("app.vendor.stock_app.shared.indicators.self_indc")
    if str(STOCK_APP_ROOT) not in sys.path:
        sys.path.insert(0, str(STOCK_APP_ROOT))
    return importlib.import_module("shared.indicators.pta_signal_markers")


def _vendor_registry(prefix: str) -> Mapping[str, Any]:
    module = _vendor_module(prefix)
    return getattr(module, "SELF_INDC_REGISTRY" if prefix == "si_" else "PTA_SIGNAL_REGISTRY")


def _calculate_vendor(key: str, hist: pd.DataFrame, params: Mapping[str, Any]) -> Any:
    module = _vendor_module("si_" if key.startswith("si_") else "pta_")
    registry = getattr(module, "SELF_INDC_REGISTRY" if key.startswith("si_") else "PTA_SIGNAL_REGISTRY")
    if key not in registry:
        raise KeyError(key)
    if key.startswith("si_"):
        return module.compute_selected(hist, [key], params=dict(params)).get(key, {})
    return module.compute_selected(hist, [key]).get(key, [])


def _clean_json(value: Any) -> Any:
    """Match Stock App's no-NaN response contract without manufacturing data."""
    if isinstance(value, Mapping):
        return {str(key): _clean_json(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_clean_json(item) for item in value]
    if isinstance(value, np.ndarray):
        return _clean_json(value.tolist())
    if isinstance(value, np.generic):
        value = value.item()
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if isinstance(value, pd.Timestamp):
        return value.isoformat()
    return value


def _contains_nonfinite(value: Any) -> bool:
    if isinstance(value, Mapping):
        return any(_contains_nonfinite(item) for item in value.values())
    if isinstance(value, (list, tuple, np.ndarray)):
        return any(_contains_nonfinite(item) for item in value)
    if isinstance(value, np.generic):
        value = value.item()
    return isinstance(value, float) and not math.isfinite(value)


def _payload_status(value: Any) -> str:
    if _contains_nonfinite(value):
        return "NONFINITE_OUTPUT"
    def populated(obj):
        if isinstance(obj, Mapping):
            return any(populated(v) for v in obj.values())
        if isinstance(obj, (list, tuple, np.ndarray)):
            return any(populated(v) for v in obj)
        return obj is not None and not isinstance(obj, str)
    if not populated(value):
        return "EMPTY_OUTPUT"
    return "AVAILABLE"


def _bars_to_frame(bars: Sequence[Mapping[str, Any]]) -> tuple[pd.DataFrame, list[dict[str, Any]], bool]:
    if not bars:
        raise ChartEngineError("At least one closed OHLCV bar is required.")
    rows: list[dict[str, Any]] = []
    timestamps: list[pd.Timestamp] = []
    for index, bar in enumerate(bars):
        missing = [field for field in ("date", "open", "high", "low", "close", "volume") if field not in bar]
        if missing:
            raise ChartEngineError(f"Bar {index} is missing: {', '.join(missing)}")
        try:
            timestamp = pd.Timestamp(str(bar["date"]))
            values = {name: float(bar[name]) for name in ("open", "high", "low", "close", "volume")}
        except (TypeError, ValueError) as error:
            raise ChartEngineError(f"Bar {index} is invalid: {error}") from error
        if not all(math.isfinite(value) for value in values.values()):
            raise ChartEngineError(f"Bar {index} contains a non-finite OHLCV value.")
        if values["high"] < max(values["open"], values["close"], values["low"]) or values["low"] > min(values["open"], values["close"], values["high"]):
            raise ChartEngineError(f"Bar {index} has inconsistent high or low values.")
        timestamps.append(timestamp)
        rows.append(values)
    if any(right <= left for left, right in zip(timestamps, timestamps[1:])):
        raise ChartEngineError("Bars must have strictly increasing timestamps.")
    frame = pd.DataFrame(rows, index=pd.DatetimeIndex(timestamps))
    frame.columns = ["Open", "High", "Low", "Close", "Volume"]
    intraday = any(timestamp.time() != pd.Timestamp(timestamp.date()).time() for timestamp in timestamps)
    formatted = [
        {
            "date": timestamp.strftime("%Y-%m-%d %H:%M" if intraday else "%Y-%m-%d"),
            "open": round(float(row["Open"]), 2),
            "high": round(float(row["High"]), 2),
            "low": round(float(row["Low"]), 2),
            "close": round(float(row["Close"]), 2),
            "volume": int(row["Volume"]),
        }
        for timestamp, row in frame.iterrows()
    ]
    return frame, formatted, intraday


def available_keys() -> dict[str, Any]:
    """Return discoverable original-source keys without executing calculations."""
    functions = _server_functions()
    source = _original_aliases()
    result: dict[str, Any] = {
        "base": sorted({"ma", "rsi", "macd", "trf", "bb", "ema", "vwap"}),
        "server": sorted({"supertrend", "psar", "stoch", "cci", "wr", "atr", "keltner", "smc", "vp", "obv", "adx", "fib", "pivot", "zigzag", "hma", "donchian", "mfi", "aroon", "fisher", "cdl"}),
        "aliases": source,
        "external_menu": sorted(_EXTERNAL_MENU_KEYS),
        "server_source": str(STOCK_APP_SERVER),
        "si_registry_source": str(TRADE_VISION_API_ROOT / "app/vendor/stock_app/shared/indicators/self_indc.py"),
        "pta_registry_source": str(STOCK_APP_ROOT / "shared/indicators/pta_signal_markers.py"),
        "compiled": bool(functions),
    }
    try:
        result["si"] = sorted(_vendor_registry("si_"))
    except Exception as error:
        result["si"] = []
        result["si_error"] = f"{type(error).__name__}: {error}"
    try:
        result["pta"] = sorted(_vendor_registry("pta_"))
    except Exception as error:
        result["pta"] = []
        result["pta_error"] = f"{type(error).__name__}: {error}"
    return result


def _chart_vendor(key, frame, options, bars, previous):
    if key in _CHART_LIBRARIES:
        relative, module = _CHART_LIBRARIES[key]
        lib = Path(r"D:\Projects\test1") / relative
        if lib.is_dir() and str(lib) not in sys.path:
            sys.path.append(str(lib))
        importlib.import_module(module)
    if previous and key in _CONTEXT_MARKERS:
        from stock_chart_empty import calculate_with_context
        return calculate_with_context(list(bars),list(previous),[key])[key]
    if key not in _NEEDS_PRIOR:
        return _calculate_vendor(key,frame,options)
    full = _bars_to_frame([*previous,*bars])[0]
    value = _calculate_vendor(key,full,options)
    if key == "si_mp_va":
        indices={b["date"]:i for i,b in enumerate(bars)}
        return [{**e,"index":indices[e["time"]]} for e in value if e.get("time") in indices]
    if key == "si_cpr" and value:
        value["series"]={k:v[-len(bars):] for k,v in value["series"].items()}
        value["days"]=value["days"][-len(bars):]
    return value


def calculate(
    bars: Sequence[Mapping[str, Any]],
    keys: Sequence[str],
    params: Mapping[str, Any] | None = None,
    *, previous: Sequence[Mapping[str, Any]] = (),
) -> dict[str, Any]:
    """Calculate requested Stock App chart payloads from caller-supplied bars.

    Every requested key receives one explicit status.  Values are never filled
    with sample numbers.  External menu tools need a separate source contract.
    """
    frame, formatted, intraday = _bars_to_frame(bars)
    functions = _server_functions()
    options = dict(params or {})
    base = functions["_compute_base_indicators"](frame, formatted, intraday)
    result: dict[str, Any] = {}
    statuses: dict[str, str] = {}
    aliases = _original_aliases()
    for requested in dict.fromkeys(str(key).strip() for key in keys if str(key).strip()):
        if requested == "si_flowscope":
            statuses[requested] = "BLOCKED_BY_POLICY"
            continue
        if requested == "si_pta_cdl":
            statuses[requested] = "DEPENDENCY_TALIB_REQUIRED"
            continue
        if requested in _NEEDS_PRIOR and not previous:
            statuses[requested] = "NEEDS_PREVIOUS_SESSION"
            continue
        if requested in _EXTERNAL_MENU_KEYS:
            from stock_chart_patterns import calculate as patterns
            if len(bars)<30:
                statuses[requested]="NEEDS_30_BARS"
                continue
            values, states = patterns(bars,[requested])
            result.update(values)
            statuses.update(states)
            continue
        resolved = aliases.get(requested, _FALLBACK_ALIASES.get(requested, requested))
        try:
            if requested in _BASE_ALIASES:
                # The original chart stores its drawing arrays as ma5, ma20,
                # ma60 and trf1, trf2, trf_signals.  Preserve those names so
                # its JavaScript renderer can receive the expected payload.
                for base_key in _BASE_ALIASES[requested]:
                    value = base.get(base_key)
                    result[base_key] = _clean_json(value)
                    statuses[base_key] = _payload_status(value)
                continue
            elif requested in base:
                result[requested] = base[requested]
            elif resolved.startswith(("si_", "pta_")):
                result[requested] = _chart_vendor(resolved, frame, options, bars, previous)
            else:
                result[requested] = functions["_compute_single_indicator"](frame, formatted, intraday, resolved, options)
            value = result[requested]
            result[requested] = _clean_json(value)
            statuses[requested] = _payload_status(value)
        except KeyError:
            statuses[requested] = "UNKNOWN_KEY"
        except Exception as error:
            statuses[requested] = f"UNAVAILABLE_{type(error).__name__.upper()}"
    return {
        "indicators": result,
        "statuses": statuses,
        "source": {
            "server": str(STOCK_APP_SERVER),
            "bars": len(formatted),
            "intraday": intraday,
            "calculation_input": "caller_supplied_ohlcv",
            "policy_authority": "display_only_no_orb_trade_authority",
        },
    }
