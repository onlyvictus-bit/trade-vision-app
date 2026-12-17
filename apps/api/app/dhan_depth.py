"""Dhan FullDepth binary decoder.

The Dhan Full market stream carries five levels beside each trade.  FullDepth
is a second feed intended for a selected instrument's 20 or 200 book levels.
It carries bid and ask frames separately, so this module keeps those frames
separate until a matching pair is available.  It never makes trading requests.

The header and rows implement the official DhanHQ-py ``FullDepth`` decoder:
``<hBBiI`` followed by ``<dII`` rows.  Dhan currently publishes 20 and 200 as
the supported FullDepth subscriptions.
"""
from __future__ import annotations

from dataclasses import dataclass, field
import struct
import time
from typing import Any


HEADER = struct.Struct("<hBBiI")
ROW = struct.Struct("<dII")
SUPPORTED_DEPTH_LEVELS = frozenset((20, 200))
SIDE_CODES = {41: "bids", 51: "asks"}


def _valid_row(price: float, quantity: int, orders: int) -> dict[str, float | int]:
    if price != price or price in (float("inf"), float("-inf")):
        raise ValueError("Dhan depth price must be finite")
    if price < 0 or quantity < 0 or orders < 0:
        raise ValueError("Dhan depth row cannot be negative")
    return {"price": float(price), "quantity": int(quantity), "orders": int(orders)}


def decode_depth_frames(data: bytes, *, level: int) -> list[dict[str, Any]]:
    """Decode one or more Dhan FullDepth frames without pairing the sides.

    The returned dictionaries have ``side`` of ``bids`` or ``asks``, the
    numeric exchange/security identifiers, and at most the requested number
    of rows.  Server disconnect packets and an incomplete trailing frame are
    deliberately ignored.  A malformed declared length fails closed.
    """
    if level not in SUPPORTED_DEPTH_LEVELS:
        raise ValueError("Dhan FullDepth level must be 20 or 200")
    if not isinstance(data, bytes):
        raise ValueError("Dhan depth payload must be bytes")
    frames: list[dict[str, Any]] = []
    offset = 0
    while offset + HEADER.size <= len(data):
        message_length, response_code, exchange_segment, security_id, rows = HEADER.unpack_from(data, offset)
        if message_length < HEADER.size:
            raise ValueError("Dhan depth frame has invalid length")
        end = offset + message_length
        if end > len(data):
            break
        offset = end
        side = SIDE_CODES.get(response_code)
        if side is None:
            continue
        available_rows, extra = divmod(message_length - HEADER.size, ROW.size)
        if extra:
            raise ValueError("Invalid depth frame length")
        # SDK reads up to 20 actual rows from a 20-level body. Only the
        # variable 200-level format uses the last header field as row count.
        max_rows = min(available_rows if level == 20 else int(rows), level)
        if available_rows < max_rows:
            raise ValueError("Dhan depth frame is truncated")
        depth = [_valid_row(*ROW.unpack_from(data, end - message_length + HEADER.size + index * ROW.size)) for index in range(max_rows)]
        frames.append(
            {
                "security_id": str(security_id),
                "exchange_segment": int(exchange_segment),
                "level": level,
                "side": side,
                "depth": depth,
            }
        )
    return frames


@dataclass
class DepthBookAssembler:
    """Pairs current bid and ask snapshots for one or more subscriptions."""

    max_pair_age_seconds: int = 5
    _pending: dict[tuple[int, str, int], dict[str, tuple[int, list[dict[str, float | int]]]]] = field(default_factory=dict)

    def ingest(self, frame: dict[str, Any], *, observed_at: int | None = None) -> dict[str, Any] | None:
        side = frame.get("side")
        if side not in {"bids", "asks"}:
            raise ValueError("Dhan depth side is invalid")
        level = frame.get("level")
        if level not in SUPPORTED_DEPTH_LEVELS:
            raise ValueError("Dhan depth level is invalid")
        security_id = str(frame.get("security_id", ""))
        exchange_segment = frame.get("exchange_segment")
        if not security_id.isdigit() or not isinstance(exchange_segment, int):
            raise ValueError("Dhan depth identity is invalid")
        rows = frame.get("depth")
        if not isinstance(rows, list) or len(rows) > level:
            raise ValueError("Dhan depth rows are invalid")
        checked = [_valid_row(row["price"], row["quantity"], row["orders"]) for row in rows]
        key = (exchange_segment, security_id, level)
        timestamp = int(time.time()) if observed_at is None else int(observed_at)
        entry = self._pending.setdefault(key, {})
        entry[side] = (timestamp, checked)
        if "bids" not in entry or "asks" not in entry:
            return None
        bid_timestamp, bid_rows = entry["bids"]
        ask_timestamp, ask_rows = entry["asks"]
        if abs(bid_timestamp - ask_timestamp) > self.max_pair_age_seconds:
            # A late side cannot be safely shown beside a current one.  Retain
            # only the newer snapshot so the next opposite side can pair.
            if bid_timestamp >= ask_timestamp:
                self._pending[key] = {"bids": entry["bids"]}
            else:
                self._pending[key] = {"asks": entry["asks"]}
            return None
        book = {
            "security_id": security_id,
            "exchange_segment": exchange_segment,
            "level": level,
            "observed_at": max(bid_timestamp, ask_timestamp),
            "bids": sorted(bid_rows, key=lambda row: float(row["price"]), reverse=True),
            "asks": sorted(ask_rows, key=lambda row: float(row["price"])),
        }
        self._pending.pop(key, None)
        return book
