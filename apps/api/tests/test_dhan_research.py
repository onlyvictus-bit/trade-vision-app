from __future__ import annotations

import json

import pytest

from app.dhan_research import catalog, load_session


STOCK = {"symbol": "RELIANCE", "security_id": "2885", "exchange_segment": "NSE_EQ", "tick_size": .1}
OPTION = {"symbol": "RELIANCE", "security_id": "144253", "exchange_segment": "NSE_FNO", "underlying_security_id": "2885", "expiry": "2026-12-29", "strike": 1240, "side": "CALL", "tick_size": .05}
DAY = 1_797_482_400  # 17 Dec 2026, IST


def append(root, day, instrument, kind, data, receipt=DAY):
    path = root / "dhan_market_research" / day / instrument["exchange_segment"] / instrument["security_id"] / (kind + ".jsonl")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf8") as output:
        output.write(json.dumps({"schema": 1, "received_at": receipt, "instrument": instrument, "data": data}) + "\n")


def tick(time=DAY):
    return {"time": time, "price": 1234, "quantity": 10, "volume": 50,
            "bids": [{"price": 1233.9, "quantity": 10, "orders": 1}],
            "asks": [{"price": 1234.1, "quantity": 12, "orders": 2}]}


def test_catalog_and_load_exact_private_session_with_history_and_backup(tmp_path):
    day = "2026-12-17"
    append(tmp_path, day, STOCK, "ticks", tick())
    append(tmp_path, day, STOCK, "books", {"observed_at": DAY, "level": 20, "bids": tick()["bids"], "asks": tick()["asks"]})
    append(tmp_path, day, STOCK, "history", {"bars": [{"time": DAY - 86400, "open": 1200, "high": 1240, "low": 1190, "close": 1234, "volume": 100}, {"time": DAY, "open": 1230, "high": 1240, "low": 1220, "close": 1234, "volume": 100}]})
    append(tmp_path, day, STOCK, "option_chain", {"expiry": "2026-12-29", "spot": 1234, "contracts": [{"strike": 1240, "side": "CALL", "security_id": "144253", "delta": .4, "theta": -.1, "vega": .2, "rho": .01, "volume": 10, "last_price": 20, "previous_oi": 4, "top_bid_price": 19, "top_ask_price": 20, "gex_estimate": 3}]})
    append(tmp_path, day, OPTION, "ticks", tick())
    (tmp_path / "dhan_depth_recordings.json").write_text(json.dumps({"2885": [tick()]}), encoding="utf8")
    (tmp_path / "before-live-stock.json").write_text(json.dumps({"2885": [tick(DAY - 60)]}), encoding="utf8")
    sessions = catalog(tmp_path)["sessions"]
    assert any(row["date"] == "2026-12-16" and row["instrument"]["security_id"] == "2885" for row in sessions)
    assert any(row["sources"] for row in sessions if row["instrument"]["security_id"] == "2885")
    stock = load_session(tmp_path, day, "NSE_EQ", "2885")
    assert len(stock["ticks"]) == 2 and len(stock["books"]) == 1 and stock["books"][0]["level"] == 20
    option = load_session(tmp_path, day, "NSE_FNO", "144253")
    assert option["instrument"]["underlying_security_id"] == "2885"
    assert option["chains"][0]["received"] == DAY
    contract = option["chains"][0]["contracts"][0]
    assert contract["theta"] == -.1 and contract["top_ask_price"] == 20


def test_rejects_unknown_traversal_and_invalid_crossed_book(tmp_path):
    append(tmp_path, "2026-12-17", STOCK, "books", {"observed_at": DAY, "level": 20,
           "bids": [{"price": 1235, "quantity": 1, "orders": 1}], "asks": [{"price": 1234, "quantity": 1, "orders": 1}]})
    with pytest.raises(ValueError, match="research date"):
        load_session(tmp_path, "../2026-12-17", "NSE_EQ", "2885")
    with pytest.raises(ValueError, match="Unknown"):
        load_session(tmp_path, "2026-12-17", "NSE_EQ", "9999")
    append(tmp_path, "2026-12-17", STOCK, "ticks", tick())
    result = load_session(tmp_path, "2026-12-17", "NSE_EQ", "2885")
    assert result["books"] == []
