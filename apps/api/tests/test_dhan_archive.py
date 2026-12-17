from __future__ import annotations

import json

from app.dhan_archive import MarketArchive


INSTRUMENT = {"symbol": "RELIANCE", "security_id": "2885", "exchange_segment": "NSE_EQ"}


def rows(path):
    return [json.loads(line) for line in path.read_text(encoding="utf8").splitlines()]


def test_private_archive_separates_day_segment_id_and_removes_no_rows(tmp_path):
    archive = MarketArchive(tmp_path)
    receipt = 1_700_000_000
    archive.tick(receipt, INSTRUMENT, {
        "time": receipt - 1, "price": 100.5, "quantity": 4, "volume": 20,
        "bids": [{"price": 100, "quantity": 2, "orders": 1}],
        "asks": [{"price": 101, "quantity": 3, "orders": 2}],
    })
    archive.book(receipt, INSTRUMENT, {
        "observed_at": receipt, "level": 20,
        "bids": [{"price": 100, "quantity": 2, "orders": 1}],
        "asks": [{"price": 101, "quantity": 3, "orders": 2}],
    })
    archive.history(receipt, INSTRUMENT, [{"time": receipt - 60, "open": 99, "high": 101, "low": 98, "close": 100, "volume": 8}])
    archive.option_chain(receipt, INSTRUMENT, {"expiry": "2026-12-29", "spot": 100,
        "contracts": [{"strike": 100, "side": "CALL", "security_id": "123", "contract_verified": True,
                       "open_interest": 5, "implied_volatility": 20, "gamma": .1, "lot_size": 1, "gex_estimate": 4}]})
    archive._queue.join()
    archive.close()
    folder = tmp_path / "dhan_market_research" / "2023-11-15" / "NSE_EQ" / "2885"
    assert {file.name for file in folder.iterdir()} == {"ticks.jsonl", "books.jsonl", "history.jsonl", "option_chain.jsonl"}
    tick = rows(folder / "ticks.jsonl")[0]
    assert tick["received_at"] == receipt and tick["instrument"] == INSTRUMENT
    assert "token" not in (folder / "option_chain.jsonl").read_text(encoding="utf8").lower()


def test_archive_rejects_invalid_identity_without_blocking_or_exposing_secret(tmp_path):
    archive = MarketArchive(tmp_path)
    archive.tick(1_700_000_000, {"symbol": "REL/IANCE", "security_id": "2885", "exchange_segment": "NSE_EQ"}, {
        "time": 1, "price": 1, "quantity": 1, "volume": 1, "bids": [], "asks": [],
    })
    status = archive.status()
    archive.close()
    assert status["archive_dropped"] == 1
    assert status["archive_error"] == "Archive unavailable: ValueError"
