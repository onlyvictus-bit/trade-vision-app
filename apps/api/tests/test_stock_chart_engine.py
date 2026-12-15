from __future__ import annotations

import math
from pathlib import Path
import sys

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
import stock_chart_engine as engine


def bars(count: int = 80):
    return [
        {
            "date": f"2026-03-20 {9 + (15 + item) // 60:02d}:{(15 + item) % 60:02d}",
            "open": 1400.0 + item * 0.1,
            "high": 1400.5 + item * 0.1,
            "low": 1399.7 + item * 0.1,
            "close": 1400.2 + item * 0.1,
            "volume": 100_000 + item,
        }
        for item in range(count)
    ]


def test_stock_chart_engine_uses_caller_bars_for_base_and_server_indicators():
    result = engine.calculate(bars(), ["ma", "rsi", "macd", "bb", "atr", "ema", "vwap"])
    assert set(result["indicators"]) == {"ma5", "ma20", "ma60", "rsi", "macd", "bb", "atr", "ema", "vwap"}
    assert set(result["statuses"].values()) == {"AVAILABLE"}
    assert result["source"]["bars"] == 80
    assert result["source"]["policy_authority"] == "display_only_no_orb_trade_authority"
    assert len(result["indicators"]["rsi"]) == 80
    assert result["indicators"]["ma5"][-1] is not None


def test_stock_chart_engine_flattens_original_twin_range_payload_keys():
    result = engine.calculate(bars(), ["trf"])
    assert set(result["indicators"]) == {"trf1", "trf2", "trf_signals"}
    assert set(result["statuses"]) == {"trf1", "trf2", "trf_signals"}


def test_stock_chart_engine_rejects_invalid_source_and_never_creates_nan():
    invalid = bars(3)
    invalid[1]["high"] = math.nan
    with pytest.raises(engine.ChartEngineError):
        engine.calculate(invalid, ["rsi"])
    result = engine.calculate(bars(), ["not-a-real-indicator", "si_pta_cdl"])
    assert result["statuses"] == {
        "not-a-real-indicator": "UNKNOWN_KEY",
        "si_pta_cdl": "DEPENDENCY_TALIB_REQUIRED",
    }


def test_stock_chart_engine_discovers_the_stock_app_source_inventory():
    inventory = engine.available_keys()
    assert inventory["compiled"] is True
    assert Path(inventory["server_source"]).name == "server.py"
    assert {"ma", "rsi", "macd", "bb", "ema", "vwap"}.issubset(inventory["base"])
    assert "SELF_INDC_REGISTRY" in Path(inventory["si_registry_source"]).read_text(encoding="utf-8")
    assert "PTA_SIGNAL_REGISTRY" in Path(inventory["pta_registry_source"]).read_text(encoding="utf-8")


def test_stock_chart_engine_handles_available_and_unavailable_vendor_groups():
    result = engine.calculate(bars(), ["si_cpr", "pta_amat", "si_fmfm300"])
    assert set(result["statuses"]) == {"si_cpr", "pta_amat", "si_fmfm300"}
    assert result["statuses"]["si_cpr"] == "NEEDS_PREVIOUS_SESSION"
    assert result["statuses"]["pta_amat"] in {"AVAILABLE", "EMPTY_OUTPUT", "UNAVAILABLE_TYPEERROR", "UNAVAILABLE_IMPORTERROR"}


def test_chart_restriction_and_warmup():
    assert engine.calculate(bars(), ["si_flowscope"])["statuses"] == {"si_flowscope": "BLOCKED_BY_POLICY"}
    assert engine._payload_status({"series": [None, None]}) == "EMPTY_OUTPUT"
    assert engine._payload_status({"series": [None, 0]}) == "AVAILABLE"


def test_prior_history_is_required_and_current_only_series_is_returned():
    today=bars(70)
    previous=[dict(row,date=row["date"].replace("03-20","03-19")) for row in bars(375)]
    keys=["si_cpr","si_cpr_v4","si_mp_va"]
    assert set(engine.calculate(today, keys)["statuses"].values()) == {"NEEDS_PREVIOUS_SESSION"}
    result=engine.calculate(today,["si_cpr","ma"],previous=previous)
    assert result["statuses"]["si_cpr"]=="AVAILABLE"
    assert len(result["indicators"]["si_cpr"]["series"]["p"])==len(today)
    assert result["indicators"]["ma5"]==engine.calculate(today,["ma"])["indicators"]["ma5"]
