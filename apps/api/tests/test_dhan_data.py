from __future__ import annotations

from datetime import datetime, timezone

import pytest

from app.dhan_data import (
    EXPIRY_LIST_PATH,
    INTRADAY_PATH,
    OPTION_CHAIN_PATH,
    DhanDataError,
    MarketData,
)


MASTER = [
    {
        "SEM_TRADING_SYMBOL": "RELIANCE",
        "SEM_SMST_SECURITY_ID": "2885",
        "SEM_EXM_EXCH_ID": "NSE_EQ",
        "SEM_INSTRUMENT_NAME": "EQUITY",
        "SEM_LOT_UNITS": "1",
    },
    {
        "SEM_TRADING_SYMBOL": "RELIANCE26MAR2500CE",
        "SEM_SMST_SECURITY_ID": "9000",
        "SEM_EXM_EXCH_ID": "NSE_FNO",
        "SEM_INSTRUMENT_NAME": "OPTSTK",
        "SEM_LOT_UNITS": "250",
        "SEM_UNDERLYING_SYMBOL": "RELIANCE",
        "UNDERLYING_SECURITY_ID": "2885",
        "SM_EXPIRY_DATE": "2026-04-02",
        "STRIKE_PRICE": "2500",
        "OPTION_TYPE": "CE",
        "TICK_SIZE": "5",
    },
    {
        "SEM_TRADING_SYMBOL": "RELIANCE26MAR2500PE",
        "SEM_SMST_SECURITY_ID": "9001",
        "SEM_EXM_EXCH_ID": "NSE_FNO",
        "SEM_INSTRUMENT_NAME": "OPTSTK",
        "SEM_LOT_UNITS": "250",
        "SEM_UNDERLYING_SYMBOL": "RELIANCE",
        "UNDERLYING_SECURITY_ID": "2885",
        "SM_EXPIRY_DATE": "2026-04-02",
        "STRIKE_PRICE": "2500",
        "OPTION_TYPE": "PE",
        "TICK_SIZE": "5",
    },
]


def candles(days: int = 1):
    return {
        "timestamp": [1711865700 + index * 60 for index in range(days)],
        "open": [100 + index for index in range(days)],
        "high": [101 + index for index in range(days)],
        "low": [99 + index for index in range(days)],
        "close": [100.5 + index for index in range(days)],
        "volume": [1000 + index for index in range(days)],
    }


class Transport:
    def __init__(self):
        self.calls = []

    def __call__(self, method, path, payload=None):
        self.calls.append((method, path, payload))
        if path == INTRADAY_PATH:
            return {"data": candles()}
        assert path in {OPTION_CHAIN_PATH, EXPIRY_LIST_PATH}
        if path == EXPIRY_LIST_PATH:
            return {"data": {"expiryList": ["2026-04-02", "2026-04-09"]}}
        return {
            "data": {
                "lastPrice": 2500,
                "oc": {
                    "2500": {
                        "strikePrice": 2500,
                        "ce": {"oi": 100, "iv": 22.5, "gamma": 0.002},
                        "pe": {"oi": 80, "iv": 24.5, "gamma": 0.003},
                    }
                },
            }
        }


def test_resolve_uses_only_verified_nse_equity_rows():
    data = MarketData(MASTER)
    assert data.resolve("reliance") == {
        "symbol": "RELIANCE",
        "security_id": "2885",
        "exchange_segment": "NSE_EQ",
        "instrument": "EQUITY",
        "lot_size": 1,
        "instrument_source": "dhan_instrument_master",
    }
    with pytest.raises(DhanDataError, match="No verified"):
        data.resolve("TCS")


def test_history_chunks_90_days_and_caches():
    data, request = MarketData(MASTER), Transport()
    rows = data.history(request, "RELIANCE", "2026-01-01", "2026-04-01")
    assert len(rows) == 1
    assert rows[0] == {
        "time": 1711865700,
        "symbol": "RELIANCE",
        "open": 100.0,
        "high": 101.0,
        "low": 99.0,
        "close": 100.5,
        "volume": 1000.0,
    }
    calls = [call for call in request.calls if call[1] == INTRADAY_PATH]
    assert len(calls) == 2
    assert calls[0][2]["interval"] == "1"
    assert calls[0][2]["toDate"] == "2026-03-31"
    assert calls[1][2]["fromDate"] == "2026-04-01"
    data.history(request, "RELIANCE", "2026-01-01", "2026-04-01")
    assert len(request.calls) == 2


def test_history_rejects_bad_range_and_bad_provider_candles():
    data = MarketData(MASTER)
    with pytest.raises(DhanDataError, match="precedes"):
        data.history(Transport(), "RELIANCE", "2026-01-02", "2026-01-01")
    with pytest.raises(DhanDataError, match="ISO"):
        data.history(Transport(), "RELIANCE", "01-01-2026", "2026-01-02")

    def malformed(*_):
        return {"data": {"timestamp": [1], "open": [1], "high": [1], "low": [2], "close": [1], "volume": [1]}}
    with pytest.raises(DhanDataError, match="Invalid OHLC"):
        data.history(malformed, "RELIANCE", "2026-01-01", "2026-01-01")


def test_option_expiries_and_gex_are_transparent():
    data, request = MarketData(MASTER), Transport()
    assert data.expiries(request, "RELIANCE") == ["2026-04-02", "2026-04-09"]
    assert request.calls[-1][1] == EXPIRY_LIST_PATH
    assert request.calls[-1][2]["UnderlyingScrip"] == 2885
    result = data.options(request, "RELIANCE", "2026-04-02")
    assert result["trade_allowed"] is False
    assert result["order_routing_enabled"] is False
    assert result["live_trading_blocked"] is True
    assert len(result["contracts"]) == 2
    assert {row["side"] for row in result["contracts"]} == {"CALL", "PUT"}
    assert result["contracts"][0]["gex_estimate"] != 0
    assert result["contracts"][0]["lot_size"] == 250
    assert {row["security_id"] for row in result["contracts"]} == {"9000", "9001"}
    assert all(row["contract_verified"] for row in result["contracts"])
    assert "dealer" in result["assumptions"][1].lower()


def test_resolve_exact_option_contract_and_fetch_its_history():
    data, request = MarketData(MASTER), Transport()
    contract = data.resolve_option("reliance", "2026-04-02", "2500.000000", "pe")
    assert contract == {
        "symbol": "RELIANCE",
        "security_id": "9001",
        "exchange_segment": "NSE_FNO",
        "instrument": "OPTSTK",
        "expiry": "2026-04-02",
        "strike": 2500.0,
        "side": "PUT",
        "lot_size": 250,
        "underlying_security_id": "2885",
        "instrument_source": "dhan_instrument_master",
        "tick_size": 0.05,
    }
    assert len(data.option_history(request, "RELIANCE", "2026-04-02", 2500, "PUT", "2026-01-01", "2026-01-01")) == 1
    _, path, payload = request.calls[-1]
    assert path == INTRADAY_PATH
    assert payload["securityId"] == "9001"
    assert payload["exchangeSegment"] == "NSE_FNO"
    assert payload["instrument"] == "OPTSTK"


def test_option_resolution_rejects_partial_or_unknown_contracts():
    data = MarketData(MASTER)
    with pytest.raises(DhanDataError, match="Option side"):
        data.resolve_option("RELIANCE", "2026-04-02", 2500, "BOTH")
    with pytest.raises(DhanDataError, match="No verified NSE F&O option"):
        data.resolve_option("RELIANCE", "2026-04-02", 2510, "CALL")
    with pytest.raises(DhanDataError, match="Option strike"):
        data.resolve_option("RELIANCE", "2026-04-02", "NaN", "CALL")


def test_option_master_rejects_mismatched_underlying_security_id():
    invalid = [dict(row) for row in MASTER]
    invalid[1]["UNDERLYING_SECURITY_ID"] = "9999"
    with pytest.raises(DhanDataError, match="underlying security ID"):
        MarketData(invalid)


def test_option_input_and_master_reject_without_leaking_transport_data():
    data = MarketData(MASTER)
    with pytest.raises(DhanDataError, match="Expiry"):
        data.options(Transport(), "RELIANCE", "bad")
    with pytest.raises(DhanDataError, match="No verified"):
        data.expiries(Transport(), "UNKNOWN")
    with pytest.raises(DhanDataError, match="ambiguous"):
        MarketData([MASTER[0], MASTER[0]])


def test_explicit_master_loader_and_current_minute_are_not_cached():
    calls = []
    now = datetime(2026, 12, 16, 9, 31, 30, tzinfo=timezone.utc)
    future = int(now.timestamp() // 60 * 60)

    def loader():
        calls.append("loaded")
        return MASTER

    def current(_, path, __):
        assert path == INTRADAY_PATH
        return {"data": {
            "timestamp": [future - 60, future, future + 60],
            "open": [100, 101, 102], "high": [101, 102, 103],
            "low": [99, 100, 101], "close": [100, 101, 102], "volume": [1, 2, 3],
        }}
    data = MarketData(instrument_loader=loader, now=lambda: now)
    # Explicit resolve triggers the caller-provided public-master loading path.
    assert data.resolve("RELIANCE")["security_id"] == "2885"
    assert calls == ["loaded"]
    rows = data.history(current, "RELIANCE", "2026-12-16", "2026-12-16")
    assert [row["time"] for row in rows] == [future - 60]
    data.history(current, "RELIANCE", "2026-12-16", "2026-12-16")
    # Same-day request stays uncached.
    assert calls == ["loaded"]


def test_options_require_verified_fno_lot_size():
    data = MarketData([MASTER[0]])
    with pytest.raises(DhanDataError, match="F&O lot"):
        data.options(Transport(), "RELIANCE", "2026-04-02")


def test_transport_error_is_redacted():
    def failed(*_):
        raise RuntimeError("https://api.dhan.co/?token=secret-value")
    with pytest.raises(DhanDataError) as error:
        MarketData(MASTER).history(failed, "RELIANCE", "2026-01-01", "2026-01-01")
    assert str(error.value) == "Dhan data request failed"
