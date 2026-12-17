"""Read-only loader for the private Dhan research archive.

The archive is evidence for research and replay.  It never consults credentials,
calls Dhan, repairs missing identity, or writes back to the archive.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
from typing import Any, Iterable


IST = timezone(timedelta(hours=5, minutes=30))
MAX_TICKS = 50_000
MAX_BOOKS = 50_000
MAX_CHAINS = 400
MAX_LEVELS = 20
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_SEGMENT = re.compile(r"^[A-Z0-9_]{1,32}$")
_SECURITY = re.compile(r"^[0-9]{1,15}$")


def _day(epoch: object) -> str | None:
    if isinstance(epoch, bool) or not isinstance(epoch, (int, float)) or epoch <= 0:
        return None
    try:
        return datetime.fromtimestamp(epoch, IST).date().isoformat()
    except (OverflowError, OSError, ValueError):
        return None


def _number(value: object) -> int | float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if value != value or value in (float("inf"), float("-inf")):
        return None
    return value


def _identity(value: object) -> dict[str, Any] | None:
    if not isinstance(value, dict):
        return None
    symbol, security_id, segment = value.get("symbol"), value.get("security_id"), value.get("exchange_segment")
    if not isinstance(symbol, str) or not re.fullmatch(r"[A-Z0-9_-]{1,32}", symbol):
        return None
    if not isinstance(security_id, str) or not _SECURITY.fullmatch(security_id):
        return None
    if not isinstance(segment, str) or not _SEGMENT.fullmatch(segment):
        return None
    output = {"symbol": symbol, "security_id": security_id, "exchange_segment": segment}
    for key in ("expiry", "side", "underlying_security_id", "stream_id"):
        if isinstance(value.get(key), str) and re.fullmatch(r"[A-Za-z0-9_.-]{1,32}", value[key]):
            output[key] = value[key]
    for key in ("strike", "tick_size", "lot_size"):
        number = _number(value.get(key))
        if number is not None:
            output[key] = number
    return output


def _levels(value: object) -> list[dict[str, int | float]] | None:
    if not isinstance(value, list):
        return None
    rows = []
    for row in value[:MAX_LEVELS]:
        if not isinstance(row, dict):
            return None
        price, quantity, orders = _number(row.get("price")), _number(row.get("quantity")), _number(row.get("orders", 0))
        if price is None or quantity is None or orders is None or price <= 0 or quantity < 0 or orders < 0:
            return None
        rows.append({"price": price, "quantity": int(quantity), "orders": int(orders)})
    return rows


def _book_levels(value: object) -> list[dict[str, int | float]] | None:
    rows = _levels(value)
    if rows is None:
        return None
    return [row for row in rows if row["price"] > 0 and row["quantity"] > 0]


def _merge_identity(first: dict[str, Any], extra: dict[str, Any]) -> dict[str, Any]:
    if any(first[key] != extra[key] for key in ("symbol", "security_id", "exchange_segment")):
        raise ValueError("Archive identity conflict")
    return {**first, **{key: value for key, value in extra.items() if key not in first}}


def _records(path: Path, warnings: list[str]) -> Iterable[dict[str, Any]]:
    try:
        with path.open("r", encoding="utf8") as stream:
            for line in stream:
                try:
                    row = json.loads(line)
                except json.JSONDecodeError:
                    warnings.append("Skipped invalid archive record.")
                    continue
                if isinstance(row, dict) and row.get("schema") == 1:
                    yield row
    except OSError:
        warnings.append("Archive file could not be read.")


def _first_record(path: Path, warnings: list[str]) -> dict[str, Any] | None:
    return next(_records(path, warnings), None)


def _research_root(root: Path) -> Path:
    return Path(root).resolve() / "dhan_market_research"


def _valid_selection(date: str, segment: str, security_id: str) -> None:
    if not isinstance(date, str) or not _DATE.fullmatch(date):
        raise ValueError("Invalid research date")
    try:
        datetime.fromisoformat(date)
    except ValueError as exc:
        raise ValueError("Invalid research date") from exc
    if not isinstance(segment, str) or not _SEGMENT.fullmatch(segment):
        raise ValueError("Invalid exchange segment")
    if not isinstance(security_id, str) or not _SECURITY.fullmatch(security_id):
        raise ValueError("Invalid security ID")


def _archive_files(root: Path, segment: str, security_id: str) -> list[Path]:
    base = _research_root(root)
    if not base.is_dir():
        return []
    return list(base.glob("????-??-??/" + segment + "/" + security_id + "/*.jsonl"))


def _chain_files(root: Path, instrument: dict[str, Any]) -> list[Path]:
    """An option may use only its explicitly recorded NSE equity underlying."""
    if instrument["exchange_segment"] == "NSE_FNO":
        underlying = instrument.get("underlying_security_id")
        if not isinstance(underlying, str) or not _SECURITY.fullmatch(underlying):
            return []
        return [path for path in _archive_files(root, "NSE_EQ", underlying) if path.name == "option_chain.jsonl"]
    return [path for path in _archive_files(root, instrument["exchange_segment"], instrument["security_id"])
            if path.name == "option_chain.jsonl"]


def _backup_rows(root: Path, warnings: list[str]) -> Iterable[dict[str, Any]]:
    """Only read explicitly named local snapshots that carry their identity."""
    for path in Path(root).resolve().glob("before-live-*.json"):
        try:
            document = json.loads(path.read_text(encoding="utf8"))
        except (OSError, json.JSONDecodeError):
            warnings.append("Skipped invalid before-live backup.")
            continue
        if isinstance(document, dict):
            yield document


def _known_identities(root: Path) -> dict[tuple[str, str], dict[str, Any]]:
    known: dict[tuple[str, str], dict[str, Any]] = {}
    archive = _research_root(root)
    if not archive.is_dir():
        return known
    for path in archive.glob("????-??-??/*/*/*.jsonl"):
        warnings: list[str] = []
        row = _first_record(path, warnings)
        instrument = _identity(row.get("instrument")) if row else None
        if instrument is not None:
            key = (instrument["exchange_segment"], instrument["security_id"])
            try:
                known[key] = _merge_identity(known[key], instrument) if key in known else instrument
            except ValueError:
                continue
    return known


def _legacy_tick_maps(root: Path, warnings: list[str]) -> Iterable[tuple[str, list[dict[str, Any]]]]:
    """Older rolling and before-live files carry IDs without instrument metadata."""
    paths = [Path(root).resolve() / "dhan_depth_recordings.json", *Path(root).resolve().glob("before-live-*.json")]
    for path in paths:
        try:
            document = json.loads(path.read_text(encoding="utf8"))
        except FileNotFoundError:
            continue
        except (OSError, json.JSONDecodeError):
            warnings.append("Skipped invalid legacy tick file.")
            continue
        if not isinstance(document, dict):
            continue
        for raw_id, ticks in document.items():
            if isinstance(raw_id, str) and isinstance(ticks, list) and all(isinstance(row, dict) for row in ticks):
                yield raw_id, ticks


def catalog(root: Path) -> dict[str, list[dict[str, Any]]]:
    """Return known sessions without reading or changing any market service state."""
    grouped: dict[tuple[str, str, str], dict[str, Any]] = {}
    warnings: list[str] = []
    archive = _research_root(root)
    if archive.is_dir():
        for path in archive.glob("????-??-??/*/*/*.jsonl"):
            for row in _records(path, warnings):
                instrument, data = _identity(row.get("instrument")), row.get("data")
                receipt = row.get("received_at")
                if instrument is None or not isinstance(data, dict):
                    continue
                dates = {_day(receipt)} if _day(receipt) else set()
                if path.name == "history.jsonl" and isinstance(data.get("bars"), list):
                    dates.update(day for bar in data["bars"] if isinstance(bar, dict) for day in [_day(bar.get("time"))] if day)
                for day in dates:
                    key = (day, instrument["exchange_segment"], instrument["security_id"])
                    session = grouped.setdefault(key, {"date": day, "instrument": instrument, "sources": set()})
                    session["sources"].add(path.stem)
    # Rolling recordings have no full identity. Only expose them if a verified
    # private archive already identifies their segment and security ID.
    known = _known_identities(root)
    for raw_id, ticks in _legacy_tick_maps(root, warnings):
        segment, _, security_id = raw_id.partition(":")
        if not security_id:
            segment, security_id = "NSE_EQ", segment
        instrument = known.get((segment, security_id))
        if instrument is None:
            continue
        for tick in ticks:
            day = _day(tick.get("time")) if isinstance(tick, dict) else None
            if day:
                key = (day, instrument["exchange_segment"], instrument["security_id"])
                session = grouped.setdefault(key, {"date": day, "instrument": instrument, "sources": set()})
                session["sources"].add("rolling_ticks")
    sessions = []
    for session in grouped.values():
        session["sources"] = sorted(session["sources"])
        sessions.append(session)
    return {"sessions": sorted(sessions, key=lambda row: (row["date"], row["instrument"]["symbol"], row["instrument"]["security_id"]), reverse=True),
            "warnings": sorted(set(warnings))}


def load_session(root: Path, date: str, segment: str, security_id: str) -> dict[str, Any]:
    """Load one exact identity and IST date with bounded, validated observations."""
    _valid_selection(date, segment, security_id)
    warnings: list[str] = []
    known = _known_identities(root)
    instrument = known.get((segment, security_id))
    if instrument is None:
        raise ValueError("Unknown research instrument")
    ticks: list[dict[str, Any]] = []
    books: list[dict[str, Any]] = []
    bars: list[dict[str, Any]] = []
    chains: list[dict[str, Any]] = []
    seen_ticks, seen_books, seen_bars, seen_chains = set(), set(), set(), set()
    for path in _archive_files(root, segment, security_id):
        for row in _records(path, warnings):
            received_instrument = _identity(row.get("instrument"))
            if received_instrument is None or any(received_instrument[key] != instrument[key] for key in ("symbol", "security_id", "exchange_segment")) or not isinstance(row.get("data"), dict):
                continue
            data, receipt = row["data"], row.get("received_at")
            if path.name == "ticks.jsonl":
                stamp, price, quantity, volume = data.get("time"), _number(data.get("price")), _number(data.get("quantity")), _number(data.get("volume"))
                bids, asks = _levels(data.get("bids")), _levels(data.get("asks"))
                if _day(stamp) != date or not all(value is not None for value in (price, quantity, volume, bids, asks)):
                    continue
                item = {"time": int(stamp), "received_at": receipt, "stream_id": received_instrument.get("stream_id"),
                        "price": price, "quantity": int(quantity), "volume": int(volume), "bids": bids, "asks": asks}
                key = (item["time"], item["price"], item["volume"], item["quantity"])
                if key not in seen_ticks:
                    seen_ticks.add(key); ticks.append(item)
            elif path.name == "books.jsonl":
                observed, level = data.get("observed_at"), data.get("level")
                bids, asks = _book_levels(data.get("bids")), _book_levels(data.get("asks"))
                if _day(observed) != date or level not in (5, 20, 200) or not bids or not asks or bids[0]["price"] > asks[0]["price"]:
                    continue
                item = {"observed_at": int(observed), "received_at": receipt, "level": level, "bids": bids, "asks": asks}
                key = (item["observed_at"], item["level"], tuple((x["price"], x["quantity"]) for x in bids), tuple((x["price"], x["quantity"]) for x in asks))
                if key not in seen_books:
                    seen_books.add(key); books.append(item)
            elif path.name == "history.jsonl":
                for bar in data.get("bars", []) if isinstance(data.get("bars"), list) else []:
                    if not isinstance(bar, dict) or _day(bar.get("time")) != date:
                        continue
                    values = {key: _number(bar.get(key)) for key in ("time", "open", "high", "low", "close", "volume")}
                    if any(value is None for value in values.values()) or values["high"] < max(values["open"], values["close"]) or values["low"] > min(values["open"], values["close"]):
                        continue
                    item = {key: int(value) if key in ("time", "volume") else value for key, value in values.items()}
                    if item["time"] not in seen_bars:
                        seen_bars.add(item["time"]); bars.append(item)
    for path in _chain_files(root, instrument):
        for row in _records(path, warnings):
            chain_instrument, data, receipt = _identity(row.get("instrument")), row.get("data"), row.get("received_at")
            if chain_instrument is None or not isinstance(data, dict) or _day(receipt) != date:
                continue
            if instrument["exchange_segment"] == "NSE_FNO" and chain_instrument["security_id"] != instrument.get("underlying_security_id"):
                continue
            if instrument["exchange_segment"] != "NSE_FNO" and chain_instrument["security_id"] != security_id:
                continue
            expiry, spot = data.get("expiry"), _number(data.get("spot"))
            contracts = data.get("contracts")
            if not isinstance(expiry, str) or spot is None or not isinstance(contracts, list):
                continue
            clean_contracts = []
            for contract in contracts:
                if not isinstance(contract, dict):
                    continue
                selected = {key: contract.get(key) for key in ("strike", "side", "security_id", "contract_verified", "open_interest", "implied_volatility", "gamma", "lot_size", "gex_estimate", "theta", "delta", "vega", "rho", "volume", "last_price", "previous_oi", "top_bid_price", "top_ask_price")}
                for key in ("strike", "open_interest", "implied_volatility", "gamma", "lot_size", "gex_estimate", "theta", "delta", "vega", "rho", "volume", "last_price", "previous_oi", "top_bid_price", "top_ask_price"):
                    if selected[key] is not None and _number(selected[key]) is None:
                        selected[key] = None
                clean_contracts.append(selected)
            item = {"received": receipt, "received_at": receipt, "expiry": expiry, "spot": spot, "contracts": clean_contracts}
            key = (receipt, expiry)
            if key not in seen_chains:
                seen_chains.add(key); chains.append(item)
    # Merge legacy ticks only when this exact verified archive identity exists.
    key = ("NSE_FNO:" if segment == "NSE_FNO" else "") + security_id
    for raw_id, old_ticks in _legacy_tick_maps(root, warnings):
        if raw_id != key:
            continue
        for row in old_ticks:
            if not isinstance(row, dict) or _day(row.get("time")) != date:
                continue
            price, quantity, volume = _number(row.get("price")), _number(row.get("quantity")), _number(row.get("volume"))
            bids, asks = _levels(row.get("bids")), _levels(row.get("asks"))
            if None in (price, quantity, volume, bids, asks):
                continue
            item = {"time": int(row["time"]), "received_at": None, "stream_id": None, "price": price, "quantity": int(quantity), "volume": int(volume), "bids": bids, "asks": asks}
            marker = (item["time"], item["price"], item["volume"], item["quantity"])
            if marker not in seen_ticks:
                seen_ticks.add(marker); ticks.append(item)
    ticks.sort(key=lambda row: (row["time"], row["received_at"] or 0))
    books.sort(key=lambda row: (row["observed_at"], row["received_at"] or 0))
    bars.sort(key=lambda row: row["time"])
    chains.sort(key=lambda row: (row["received_at"], row["expiry"]))
    if len(ticks) > MAX_TICKS:
        ticks = ticks[-MAX_TICKS:]; warnings.append("Reduced ticks to the latest 50,000 observations.")
    # Archive already retains one normalised book per provider receipt. Keep one
    # per observed second for replay, preferring the latest receipt.
    sampled = {row["observed_at"]: row for row in books}
    if len(sampled) < len(books):
        warnings.append("Reduced books to one snapshot per second.")
    books = [sampled[stamp] for stamp in sorted(sampled)][-MAX_BOOKS:]
    if len(chains) > MAX_CHAINS:
        chains = chains[-MAX_CHAINS:]; warnings.append("Reduced option-chain receipts to the latest 400.")
    return {"instrument": instrument, "date": date, "bars": bars, "ticks": ticks, "books": books, "chains": chains,
            "warnings": sorted(set(warnings))}
