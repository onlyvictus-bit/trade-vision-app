from __future__ import annotations

import struct
import time

import pytest

from app.dhan_feed import DEPTH_PACKET, FULL_PACKET, Feed, decode_full_packet


def packet(*, epoch: int, price: float, quantity: int, volume: int, security_id: int = 1333) -> dict:
    return {
        "security_id": str(security_id), "time": epoch, "price": price, "quantity": quantity,
        "volume": volume,
        "bids": [{"price": price - .05 * (index + 1), "quantity": 10 + index, "orders": 1} for index in range(5)],
        "asks": [{"price": price + .05 * (index + 1), "quantity": 20 + index, "orders": 2} for index in range(5)],
    }


def test_full_packet_decoder_returns_the_official_five_depth_levels():
    depth = b"".join(DEPTH_PACKET.pack(10+i, 20+i, 1+i, 2+i, 99.5-i, 100.5+i) for i in range(5))
    raw = FULL_PACKET.pack(8, 162, 1, 1333, 100.0, 7, 1_700_000_000, 100.0, 99, 0, 0, 0, 0, 0, 99.0, 100.0, 101.0, 98.0, depth)
    decoded = decode_full_packet(raw)
    assert decoded["security_id"] == "1333"
    assert decoded["quantity"] == 7 and decoded["volume"] == 99
    assert len(decoded["bids"]) == len(decoded["asks"]) == 5
    assert decoded["bids"][0] == {"price": 99.5, "quantity": 10, "orders": 1}


def test_aggregates_completed_candles_and_preserves_a_gap(tmp_path):
    feed = Feed(tmp_path)
    feed._state.security_id = "1333"
    feed._ingest(packet(epoch=120, price=100, quantity=4, volume=10))
    feed._ingest(packet(epoch=130, price=102, quantity=3, volume=16))
    feed._ingest(packet(epoch=240, price=99, quantity=2, volume=20))
    state = feed.snapshot()
    assert state["bars"] == [{"time": 120, "open": 100.0, "high": 102.0, "low": 100.0, "close": 102.0, "volume": 10}]
    assert state["forming"] == {"time": 240, "open": 99.0, "high": 99.0, "low": 99.0, "close": 99.0, "volume": 2}
    assert [tick["time"] for tick in feed.recordings("1333")] == [120, 130, 240]


def test_rejects_bad_identity_and_depth_without_saving(tmp_path):
    feed = Feed(tmp_path)
    feed._state.security_id = "1333"
    with pytest.raises(ValueError, match="security"):
        feed._ingest(packet(epoch=1, price=1, quantity=1, volume=1, security_id=9))
    bad = packet(epoch=1, price=1, quantity=1, volume=1)
    bad["bids"] = []
    with pytest.raises(ValueError, match="five"):
        feed._ingest(bad)
    assert feed.recordings("1333") == []


def test_snapshot_is_redacted_stale_and_real_trading_is_disabled(tmp_path, monkeypatch):
    feed = Feed(tmp_path)
    feed._state.security_id = "1333"
    feed._state.symbol = "RELIANCE"
    feed._state.state = "CONNECTED"
    feed._ingest(packet(epoch=int(time.time()) - 16, price=1, quantity=1, volume=1))
    state = feed.snapshot()
    assert state["state"] == "STALE"
    assert state["real_trading_enabled"] is False
    assert "token" not in repr(state).lower() and "client" not in state


def test_counts_future_ticks_while_retaining_the_two_second_guard(tmp_path):
    feed = Feed(tmp_path)
    assert not feed._reject_future_tick(102, received_at=100)
    assert feed._reject_future_tick(103, received_at=100)
    assert feed.snapshot()["future_ticks_rejected"] == 1


def test_start_validates_before_any_bridge_or_token_exposure(tmp_path, monkeypatch):
    feed = Feed(tmp_path)
    called = []
    monkeypatch.setattr(feed, "_start_bridge", lambda *args: called.append(args))
    with pytest.raises(ValueError):
        feed.start("", "do-not-leak", "1333", "RELIANCE")
    assert called == []
    assert "do-not-leak" not in repr(feed.snapshot())
