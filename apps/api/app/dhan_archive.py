"""Private, append-only research archive for received Dhan market data.

It deliberately stores only market observations.  Credentials, request headers and
account information never cross this boundary.  A small background writer keeps
the live feed lock out of disk I/O, and a failed write is reported to the caller.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from queue import Empty, Full, Queue
from threading import Event, Lock, Thread
import time
from typing import Any


MAX_PENDING = 2000
IST = timezone(timedelta(hours=5, minutes=30))


def _safe_part(value: object) -> str:
    text = str(value)
    if text in ("", ".", "..") or len(text) > 40 or any(char not in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_&.-" for char in text):
        raise ValueError("Invalid archive identity")
    return text


def _safe_number(value: object) -> int | float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("Market value must be numeric")
    if value != value or value in (float("inf"), float("-inf")):
        raise ValueError("Market value must be finite")
    return value


def _safe_levels(rows: object) -> list[dict[str, int | float]]:
    if not isinstance(rows, list) or len(rows) > 200:
        raise ValueError("Invalid market depth")
    result = []
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Invalid market depth row")
        result.append({"price": _safe_number(row["price"]), "quantity": int(_safe_number(row["quantity"])),
                       "orders": int(_safe_number(row.get("orders", 0)))})
    return result


class MarketArchive:
    """Best-effort private JSONL storage, split by receipt-day, segment and ID."""

    def __init__(self, root: Path):
        self._root = Path(root).resolve() / "dhan_market_research"
        self._queue: Queue[tuple[Path, dict[str, Any]]] = Queue(maxsize=MAX_PENDING)
        self._stop = Event()
        self._state_lock = Lock()
        self._written = 0
        self._dropped = 0
        self._error: str | None = None
        self._thread = Thread(target=self._run, name="dhan-market-archive", daemon=True)
        self._thread.start()

    @staticmethod
    def _identity(instrument: dict[str, Any]) -> tuple[str, str, str, dict[str, Any]]:
        if not isinstance(instrument, dict):
            raise ValueError("Invalid instrument")
        segment = _safe_part(instrument.get("exchange_segment", ""))
        security_id = _safe_part(instrument.get("security_id", ""))
        symbol = _safe_part(instrument.get("symbol", ""))
        return segment, security_id, symbol, {"symbol": symbol, "security_id": security_id, "exchange_segment": segment}

    def _path(self, receipt: int, segment: str, security_id: str, kind: str) -> Path:
        day = datetime.fromtimestamp(receipt, IST).strftime("%Y-%m-%d")
        return self._root / day / segment / security_id / (kind + ".jsonl")

    def _enqueue(self, receipt: int, instrument: dict[str, Any], kind: str, payload: dict[str, Any]) -> None:
        try:
            stamp = int(receipt)
            if stamp <= 0 or kind not in {"ticks", "books", "history", "option_chain"}:
                raise ValueError("Invalid archive record")
            segment, security_id, _, identity = self._identity(instrument)
            for key in ("side", "expiry", "underlying_security_id", "stream_id"):
                if instrument.get(key) is not None:
                    identity[key] = _safe_part(instrument[key])
            for key in ("strike", "tick_size", "lot_size"):
                if instrument.get(key) is not None:
                    identity[key] = _safe_number(instrument[key])
            record = {"schema": 1, "queued_at_ns": time.time_ns(), "received_at": stamp, "instrument": identity, "data": payload}
            self._queue.put_nowait((self._path(stamp, segment, security_id, kind), record))
        except (Full, OSError, TypeError, ValueError, KeyError) as exc:
            with self._state_lock:
                self._dropped += 1
                self._error = "Archive unavailable: " + type(exc).__name__

    def tick(self, receipt: int, instrument: dict[str, Any], tick: dict[str, Any]) -> None:
        self._enqueue(receipt, instrument, "ticks", {
            "time": int(_safe_number(tick["time"])), "price": _safe_number(tick["price"]),
            "quantity": int(_safe_number(tick["quantity"])), "volume": int(_safe_number(tick["volume"])),
            "bids": _safe_levels(tick["bids"]), "asks": _safe_levels(tick["asks"]),
        })

    def book(self, receipt: int, instrument: dict[str, Any], book: dict[str, Any]) -> None:
        self._enqueue(receipt, instrument, "books", {
            "observed_at": int(_safe_number(book["observed_at"])), "level": int(_safe_number(book["level"])),
            "bids": _safe_levels(book["bids"]), "asks": _safe_levels(book["asks"]),
        })

    def history(self, receipt: int, instrument: dict[str, Any], bars: list[dict[str, Any]]) -> None:
        checked = []
        for row in bars:
            checked.append({key: _safe_number(row[key]) for key in ("time", "open", "high", "low", "close", "volume")})
        self._enqueue(receipt, instrument, "history", {"bars": checked})

    def option_chain(self, receipt: int, instrument: dict[str, Any], options: dict[str, Any]) -> None:
        # The service already validates this DTO.  Retain market fields only.
        contracts = options.get("contracts", [])
        if not isinstance(contracts, list) or len(contracts) > 10_000:
            raise ValueError("Invalid option chain")
        safe_contracts = []
        for row in contracts:
            if not isinstance(row, dict):
                raise ValueError("Invalid option contract")
            safe_contracts.append({key: row.get(key) for key in ("strike", "side", "security_id", "contract_verified", "open_interest", "implied_volatility", "gamma", "lot_size", "gex_estimate",
                "theta", "delta", "vega", "rho", "volume", "last_price", "previous_oi", "top_bid_price", "top_ask_price")})
        self._enqueue(receipt, instrument, "option_chain", {"expiry": options.get("expiry"), "spot": options.get("spot"),
                                                              "contracts": safe_contracts})

    def status(self) -> dict[str, int | str | None]:
        with self._state_lock:
            return {"archive_pending": self._queue.qsize(), "archive_written": self._written,
                    "archive_dropped": self._dropped, "archive_error": self._error}

    def failure(self, exc: Exception) -> None:
        with self._state_lock:
            self._dropped += 1
            self._error = "Archive unavailable: " + type(exc).__name__

    def close(self) -> None:
        self._stop.set()
        self._thread.join(timeout=3)

    def flush(self, timeout: float = 1.0) -> None:
        """Bound shutdown latency while giving queued observations a chance to persist."""
        end = time.monotonic() + max(0.0, timeout)
        while self._queue.unfinished_tasks and time.monotonic() < end:
            time.sleep(.01)

    def _run(self) -> None:
        while not self._stop.is_set() or not self._queue.empty():
            try:
                path, record = self._queue.get(timeout=.1)
            except Empty:
                continue
            try:
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open("a", encoding="utf8", newline="\n") as stream:
                    stream.write(json.dumps(record, separators=(",", ":"), allow_nan=False) + "\n")
                with self._state_lock:
                    self._written += 1
            except (OSError, TypeError, ValueError) as exc:
                with self._state_lock:
                    self._dropped += 1
                    self._error = "Archive unavailable: " + type(exc).__name__
            finally:
                self._queue.task_done()
