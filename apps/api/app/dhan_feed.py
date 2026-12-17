"""Bounded Dhan Full-market-feed adapter.

This module deliberately owns market data only.  It has no order methods,
never keeps a token in public state, and writes only redacted tick/depth data.
The binary Full packet layout follows DhanHQ-py's ``process_full`` decoder.
"""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from threading import Event, RLock, Thread, current_thread
import base64
from uuid import uuid4
import json
import os
import subprocess
import struct
import time
from typing import Any

from .dhan_depth import DepthBookAssembler, decode_depth_frames
from .dhan_archive import MarketArchive


FULL_PACKET = struct.Struct("<BHBIfHIfIIIIIIffff100s")
DEPTH_PACKET = struct.Struct("<IIHHff")
MAX_TICKS = 1_200
MAX_BARS = 1_200
MAX_RECORDINGS = 2_000


def _finite_number(value: Any, name: str) -> float:
    value = float(value)
    if value != value or value in (float("inf"), float("-inf")):
        raise ValueError(f"{name} must be finite")
    return value


def decode_full_packet(data: bytes) -> dict[str, Any]:
    """Decode Dhan v2 Full packet 8, including its five depth levels."""
    if not isinstance(data, bytes) or len(data) < FULL_PACKET.size:
        raise ValueError("Dhan Full packet is truncated")
    values = FULL_PACKET.unpack(data[:FULL_PACKET.size])
    if values[0] != 8:
        raise ValueError("Expected Dhan Full packet type 8")
    depth_bytes = values[18]
    bids: list[dict[str, float | int]] = []
    asks: list[dict[str, float | int]] = []
    for offset in range(0, 5 * DEPTH_PACKET.size, DEPTH_PACKET.size):
        bid_qty, ask_qty, bid_orders, ask_orders, bid_price, ask_price = DEPTH_PACKET.unpack(
            depth_bytes[offset : offset + DEPTH_PACKET.size]
        )
        bids.append({"price": float(bid_price), "quantity": int(bid_qty), "orders": int(bid_orders)})
        asks.append({"price": float(ask_price), "quantity": int(ask_qty), "orders": int(ask_orders)})
    return {
        "security_id": str(values[3]),
        "segment_code": values[2],
        "price": float(values[4]),
        "quantity": int(values[5]),
        "time": int(values[6]),
        "volume": int(values[8]),
        "bids": bids,
        "asks": asks,
    }


@dataclass
class _State:
    state: str = "DISCONNECTED"
    security_id: str | None = None
    symbol: str | None = None
    segment: str = "NSE_EQ"
    depth_level: int = 5
    depth_state: str = "WAITING"
    book: dict[str, Any] | None = None
    stream_id: str = field(default_factory=lambda: uuid4().hex)
    cursor: int = 0
    last_tick: int | None = None
    last_error: str | None = None
    ticks: deque[dict[str, Any]] = field(default_factory=lambda: deque(maxlen=MAX_TICKS))
    bars: deque[dict[str, Any]] = field(default_factory=lambda: deque(maxlen=MAX_BARS))
    forming: dict[str, Any] | None = None
    previous_volume: int | None = None
    future_ticks_rejected: int = 0


class Feed:
    """One bounded feed.  Callers may inspect it, never place orders through it."""

    def __init__(self, root: Path):
        self._root = Path(root).resolve()
        self._root.mkdir(parents=True, exist_ok=True)
        self._record_path = self._root / "dhan_depth_recordings.json"
        self._archive = MarketArchive(self._root)
        self._lock = RLock()
        self._stop = Event()
        self._thread: Thread | None = None
        self._bridge: subprocess.Popen[bytes] | None = None
        self._state = _State()
        self._assembler = DepthBookAssembler()
        self._pending = deque(maxlen=MAX_RECORDINGS)
        self._last_write = 0.0

    def start(self, client_id: str, token: str, security_id: str, symbol: str,
              segment: str = "NSE_EQ", depth_level: int = 5, market_identity: dict | None = None) -> dict[str, Any]:
        if segment not in ("NSE_EQ", "NSE_FNO") or depth_level not in (5, 20, 200):
            raise ValueError("Unsupported depth request")
        if not client_id.strip() or not token.strip() or not security_id.strip() or not symbol.strip():
            raise ValueError("Client ID, token, security ID and symbol are required")
        with self._lock:
            if self._thread and self._thread.is_alive():
                raise ValueError("Dhan feed is already running")
            self._market_identity = {k: v for k, v in (market_identity or {}).items()
                                     if k in ("side", "expiry", "underlying_security_id", "strike", "tick_size", "lot_size")}
            self._stop.clear()
            self._state = _State(state="CONNECTING", security_id=str(security_id), symbol=symbol.upper(),
                                 segment=segment, depth_level=depth_level)
            self._thread = Thread(
                target=self._run,
                args=(client_id.strip(), token.strip(), str(security_id).strip()),
                name="dhan-market-feed",
                daemon=True,
            )
            self._thread.start()
        return self.snapshot()

    def stop(self) -> dict[str, Any]:
        self._stop.set()
        with self._lock:
            bridge = self._bridge
        if bridge is not None:
            try:
                bridge.terminate()
            except Exception:
                pass
        thread = self._thread
        if thread and thread is not current_thread():
            thread.join(timeout=2)
        with self._lock:
            self._bridge = None
            self._state.state = "DISCONNECTED"
            self._flush_locked()
        self._archive.flush()
        return self.snapshot()

    def shutdown(self) -> None:
        """Flush private research rows for service shutdown."""
        self.stop()
        self._archive.close()

    def snapshot(self, stream_id=None, cursor=None) -> dict[str, Any]:
        with self._lock:
            s = self._state
            if self._pending and time.monotonic() - self._last_write >= 1:
                self._flush_locked()
            incremental = (stream_id == s.stream_id and type(cursor) is int
                           and s.cursor - len(s.ticks) <= cursor <= s.cursor)
            ticks = list(s.ticks)
            if incremental:
                ticks = ticks[len(ticks) - (s.cursor - cursor):]
            stale = self._state.last_tick is not None and time.time() - self._state.last_tick > 15
            state = "STALE" if self._state.state == "CONNECTED" and stale else self._state.state
            return {
                "state": state,
                "security_id": self._state.security_id,
                "symbol": self._state.symbol,
                "last_tick": self._state.last_tick,
                "stream_id": s.stream_id, "cursor": s.cursor, "incremental": incremental,
                "exchange_segment": s.segment, "depth_level": s.depth_level,
                "depth_state": s.depth_state, "book": s.book, "ticks": ticks,
                "bars": list(self._state.bars),
                "forming": dict(self._state.forming) if self._state.forming else None,
                "stale_after_seconds": 15,
                "real_trading_enabled": False,
                "last_error": self._state.last_error,
                "future_ticks_rejected": self._state.future_ticks_rejected,
                **self._archive.status(),
            }

    def archive_history(self, instrument: dict[str, Any], bars: list[dict[str, Any]], *, received_at: int | None = None) -> None:
        self._archive_call(self._archive.history, int(time.time()) if received_at is None else received_at, instrument, bars)

    def archive_chain(self, instrument: dict[str, Any], options: dict[str, Any], *, received_at: int | None = None) -> None:
        self._archive_call(self._archive.option_chain, int(time.time()) if received_at is None else received_at, instrument, options)

    def _instrument_locked(self) -> dict[str, Any]:
        state = self._state
        return {**getattr(self, "_market_identity", {}), "stream_id": state.stream_id, "symbol": state.symbol or "UNKNOWN", "security_id": state.security_id or "UNKNOWN",
                "exchange_segment": state.segment}

    def _archive_call(self, method, *args) -> None:
        try:
            method(*args)
        except (KeyError, OSError, TypeError, ValueError) as exc:
            self._archive.failure(exc)

    def _reject_future_tick(self, tick_time: int, *, received_at: float | None = None) -> bool:
        """Keep the existing two-second future clock guard observable."""
        if tick_time <= (time.time() if received_at is None else received_at) + 2:
            return False
        with self._lock:
            self._state.future_ticks_rejected += 1
        return True

    def recordings(self, security_id: str) -> list[dict[str, Any]]:
        if not security_id.strip():
            raise ValueError("Security ID is required")
        with self._lock:
            self._flush_locked()
        try:
            payload = json.loads(self._record_path.read_text(encoding="utf8"))
        except FileNotFoundError:
            return []
        except (OSError, json.JSONDecodeError):
            return []
        rows = payload.get(str(security_id), []) if isinstance(payload, dict) else []
        return rows[-MAX_RECORDINGS:] if isinstance(rows, list) else []

    def _depth_message(self, message):
        with self._lock:
            s = self._state
            if s.depth_level == 5 or message.get("level") != s.depth_level:
                return
            if message["type"] == "depth_state":
                self._assembler = DepthBookAssembler()
                s.book = None
                s.depth_state = message["state"] if message.get("state") in ("CONNECTED", "CLOSED", "ERROR") else "WAITING"
                return
            try:
                raw = base64.b64decode(message["data"], validate=True)
                for frame in decode_depth_frames(raw, level=s.depth_level):
                    if (frame["security_id"] != s.security_id or
                            frame["exchange_segment"] != (2 if s.segment == "NSE_FNO" else 1)):
                        continue
                    book = self._assembler.ingest(frame, observed_at=message.get("received_at"))
                    if book is not None:
                        for side in ("asks", "bids"):
                            book[side] = [r for r in book[side] if r["price"] > 0 and r["quantity"] > 0]
                        if book["bids"] and book["asks"] and book["bids"][0]["price"] > book["asks"][0]["price"]:
                            raise ValueError("Crossed book")
                        s.book = book
                        s.depth_state = "RECEIVED"
                        self._archive_call(self._archive.book, int(message.get("received_at", time.time())), self._instrument_locked(), book)
            except (KeyError, ValueError):
                s.depth_state, s.book = "INVALID", None
                self._assembler = DepthBookAssembler()

    def _run(self, client_id: str, token: str, security_id: str) -> None:
        """Use the bundled Node bridge.  Tokens stay in this stack frame only."""
        backoff = 1.0
        while not self._stop.is_set():
            try:
                with self._lock:
                    if self._stop.is_set():
                        break
                    bridge = self._start_bridge(client_id, token, security_id)
                    self._bridge = bridge
                    self._assembler = DepthBookAssembler()
                    self._state.depth_state, self._state.book = "WAITING", None
                    self._state.state = "CONNECTING"
                    self._state.last_error = None
                while not self._stop.is_set():
                    line = bridge.stdout.readline() if bridge.stdout else b""
                    if not line:
                        raise RuntimeError("bridge closed")
                    message = json.loads(line)
                    if message.get("type") == "state" and message.get("state") == "CONNECTED":
                        with self._lock:
                            self._state.state = "CONNECTED"
                    elif message.get("type") == "state" and message.get("state") in ("CLOSED", "ERROR"):
                        raise RuntimeError("Full feed disconnected")
                    elif message.get("type") in ("depth", "depth_state"):
                        self._depth_message(message)
                    elif message.get("type") == "packet":
                        try:
                            packet = decode_full_packet(base64.b64decode(message["data"], validate=True))
                            if self._reject_future_tick(packet["time"]):
                                continue
                            self._ingest(packet)
                            backoff = 1.0
                        except (KeyError, ValueError):
                            continue
            except Exception as exc:
                with self._lock:
                    self._state.forming = self._state.previous_volume = None
                    self._state.book, self._state.depth_state = None, "WAITING"
                    self._state.last_error = "Feed connection failed: " + type(exc).__name__
                    self._state.state = "RECONNECTING" if not self._stop.is_set() else "DISCONNECTED"
                self._stop.wait(backoff)
                backoff = min(backoff * 2, 30.0)
            finally:
                with self._lock:
                    bridge = self._bridge
                    self._bridge = None
                if bridge is not None:
                    try:
                        bridge.terminate()
                    except Exception:
                        pass
        with self._lock:
            self._state.state = "DISCONNECTED"

    def _start_bridge(self, client_id: str, token: str, security_id: str) -> subprocess.Popen[bytes]:
        bridge = Path(__file__).with_name("dhan_socket.cjs")
        if not bridge.is_file():
            raise RuntimeError("Dhan bridge is unavailable")
        process = subprocess.Popen(
            ["node", str(bridge)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            cwd=bridge.parent,
            env={"PATH": os.environ.get("PATH", ""), "SYSTEMROOT": os.environ.get("SYSTEMROOT", "")},
        )
        assert process.stdin is not None
        # This is an anonymous, one-time stdin pipe.  Never use arguments or env.
        process.stdin.write(json.dumps({"client_id": client_id, "token": token, "security_id": security_id,
                                        "segment": self._state.segment, "depth_level": self._state.depth_level}).encode() + b"\n")
        process.stdin.flush()
        process.stdin.close()
        return process

    def _ingest(self, packet: dict[str, Any]) -> None:
        """Accept a decoded Full tick.  This seam is intentionally unit-testable."""
        tick_time = int(packet["time"])
        price = _finite_number(packet["price"], "price")
        quantity = int(packet["quantity"])
        volume = int(packet["volume"])
        if tick_time <= 0 or price <= 0 or quantity < 0 or volume < 0:
            raise ValueError("Invalid Dhan tick")
        bids, asks = packet.get("bids", []), packet.get("asks", [])
        if len(bids) != 5 or len(asks) != 5:
            raise ValueError("Full packet must contain five bid and ask levels")
        for row in [*bids, *asks]:
            if set(row) != {"price", "quantity", "orders"} or _finite_number(row["price"], "depth price") < 0 or int(row["quantity"]) < 0 or int(row["orders"]) < 0:
                raise ValueError("Invalid market depth")
        safe_tick = {
            "time": tick_time, "price": price, "quantity": quantity, "volume": volume,
            "bids": [{"price": float(r["price"]), "quantity": int(r["quantity"]), "orders": int(r["orders"])} for r in bids],
            "asks": [{"price": float(r["price"]), "quantity": int(r["quantity"]), "orders": int(r["orders"])} for r in asks],
        }
        with self._lock:
            state = self._state
            if state.security_id and str(packet.get("security_id", state.security_id)) != state.security_id:
                raise ValueError("Unexpected security ID")
            expected = 2 if state.segment == "NSE_FNO" else 1
            if packet.get("segment_code", expected) != expected:
                raise ValueError("Unexpected exchange segment")
            if state.last_tick and tick_time < state.last_tick:
                raise ValueError("Out of order packet")
            if state.last_tick and (tick_time + 19800) // 86400 != (state.last_tick + 19800) // 86400:
                state.bars.clear()
                state.ticks.clear()
                state.stream_id, state.cursor = uuid4().hex, 0
                state.forming = state.previous_volume = None
            state.last_tick = tick_time
            state.ticks.append(safe_tick)
            state.cursor += 1
            bucket = tick_time - tick_time % 60
            increment = quantity if state.previous_volume is None or volume < state.previous_volume else max(0, volume - state.previous_volume)
            if state.forming is not None and state.forming["time"] != bucket:
                increment = min(increment, quantity)
            state.previous_volume = volume
            forming = state.forming
            if forming is None or forming["time"] != bucket:
                if forming is not None:
                    state.bars.append(forming)
                state.forming = {"time": bucket, "open": price, "high": price, "low": price, "close": price, "volume": increment}
            else:
                forming["high"] = max(forming["high"], price)
                forming["low"] = min(forming["low"], price)
                forming["close"] = price
                forming["volume"] += increment
            self._pending.append(safe_tick)
            self._archive_call(self._archive.tick, int(time.time()), self._instrument_locked(), safe_tick)
            if time.monotonic() - self._last_write >= 1:
                self._flush_locked()

    def _flush_locked(self) -> None:
        security_id = self._state.security_id
        if not security_id or not self._pending:
            return
        if self._state.segment == "NSE_FNO":
            security_id = "NSE_FNO:" + security_id
        try:
            payload = json.loads(self._record_path.read_text(encoding="utf8"))
        except FileNotFoundError:
            payload = {}
        if not isinstance(payload, dict) or not isinstance(payload.get(security_id, []), list):
            raise OSError("Invalid recording file")
        rows = list(payload.get(security_id, []))
        rows.extend(self._pending)
        payload[security_id] = rows[-MAX_RECORDINGS:]
        temporary = self._record_path.with_suffix(".tmp")
        temporary.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf8")
        temporary.replace(self._record_path)
        self._pending.clear()
        self._last_write = time.monotonic()
