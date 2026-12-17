"""Read-only Dhan market-data adapter.

This module deliberately contains no order, position, funds, or account endpoints.
The caller supplies an authenticated read-only transport.  Credentials never enter
this module's cache, return values, or errors.
"""
from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
import csv
import httpx
from math import isfinite
from typing import Any


Request = Callable[[str, str, dict[str, Any] | None], dict[str, Any]]
INTRADAY_PATH = "/charts/intraday"
OPTION_CHAIN_PATH = "/optionchain"
EXPIRY_LIST_PATH = "/optionchain/expirylist"
MAX_DAYS_PER_REQUEST = 90
MAX_HISTORY_DAYS = 365 * 5


class DhanDataError(ValueError):
    """A safe, user-visible data contract error."""


@dataclass(frozen=True)
class Instrument:
    symbol: str
    security_id: str
    exchange_segment: str
    instrument: str
    lot_size: int | None = None


def official_master():
    """Stream verified NSE equities and every individual NSE stock option.

    Each option row stays separate because its Dhan security ID belongs to one
    exact expiry, strike and call/put contract.  Collapsing those rows into a
    lot-size record makes a selected option impossible to subscribe to safely.
    """
    with httpx.stream("GET", "https://images.dhan.co/api-data/api-scrip-master-detailed.csv",
                      timeout=45, trust_env=False) as response:
        response.raise_for_status()
        for row in csv.DictReader(response.iter_lines()):
            if row["EXCH_ID"] != "NSE" or not row["SECURITY_ID"].isdigit():
                continue
            equity = row["SEGMENT"] == "E" and row["INSTRUMENT"] == "EQUITY" and row["SERIES"] == "EQ"
            if not equity:
                if row["SEGMENT"] != "D" or row["INSTRUMENT"] != "OPTSTK":
                    continue
            yield dict(
                       symbol=row["UNDERLYING_SYMBOL"] if equity else row["SYMBOL_NAME"], security_id=row["SECURITY_ID"],
                       exchange_segment="NSE_EQ" if equity else "NSE_FNO", instrument=row["INSTRUMENT"],
                       underlying_symbol=row["UNDERLYING_SYMBOL"], lot_size=row["LOT_SIZE"],
                       underlying_id=row["UNDERLYING_SECURITY_ID"], expiry=row["SM_EXPIRY_DATE"],
                       strike=row["STRIKE_PRICE"], option_type=row["OPTION_TYPE"],
                       tick_paise=row["TICK_SIZE"])


class MarketData:
    """Read-only historical and option-chain access with bounded in-memory caching.

    ``instrument_rows`` must be populated from Dhan's official instrument master
    by an explicit caller action.  There is no symbol-to-security-ID fallback.
    """

    def __init__(
        self,
        instrument_rows: Iterable[dict[str, Any]] = (),
        *,
        instrument_loader: Callable[[], Iterable[dict[str, Any]]] | None = None,
        now: Callable[[], datetime] = lambda: datetime.now(timezone.utc),
    ) -> None:
        self._instruments: dict[str, Instrument] = {}
        self._option_lots = {}
        self._option_contracts: dict[tuple[str, str, float, str], Instrument] = {}
        self._option_ticks: dict[tuple[str, str, float, str], float] = {}
        self._ticks = {}
        self._master_day = None
        self._history_cache: dict[tuple[str, str, str, str], tuple[dict[str, Any], ...]] = {}
        self._instrument_loader = instrument_loader
        self._now = now
        self.load_instruments(instrument_rows)

    def load_instruments(self, rows: Iterable[dict[str, Any]]) -> int:
        """Load NSE equity master rows. Invalid and ambiguous rows are rejected."""
        selected: dict[str, Instrument] = {}
        option_lots = {}
        option_contracts: dict[tuple[str, str, float, str], Instrument] = {}
        option_ticks: dict[tuple[str, str, float, str], float] = {}
        option_candidates: list[tuple[dict[str, Any], Instrument, str, tuple[str, str, float, str]]] = []
        ticks = {}
        for raw in rows:
            normalized = _instrument(raw)
            if normalized.exchange_segment != "NSE_EQ" or normalized.instrument != "EQUITY":
                underlying = _underlying_symbol(raw)
                if normalized.exchange_segment == "NSE_FNO" and underlying and normalized.lot_size:
                    key = (underlying, raw.get("underlying_id"), raw.get("expiry"))
                    if key in option_lots and option_lots[key] != normalized.lot_size:
                        option_lots[key] = None
                    else:
                        option_lots[key] = normalized.lot_size
                contract_key = _option_contract_key(raw, underlying)
                if contract_key:
                    option_candidates.append((raw, normalized, underlying, contract_key))
                continue
            if normalized.symbol in selected:
                raise DhanDataError(f"Instrument master is ambiguous for {normalized.symbol}")
            selected[normalized.symbol] = normalized
            if _number(raw.get("tick_paise")):
                ticks[normalized.symbol] = float(raw["tick_paise"]) / 100
        for raw, normalized, underlying, contract_key in option_candidates:
            underlying_id = _underlying_id(raw)
            verified_underlying = selected.get(underlying)
            if underlying_id and verified_underlying and underlying_id != verified_underlying.security_id:
                raise DhanDataError(
                    "Instrument master option underlying security ID does not match the verified equity"
                )
            if contract_key in option_contracts:
                raise DhanDataError(
                    "Instrument master is ambiguous for the selected option contract"
                )
            option_contracts[contract_key] = normalized
            tick_paise = _number(_field(raw, "tick_paise", "TICK_SIZE", "tick_size"))
            if tick_paise and tick_paise > 0:
                option_ticks[contract_key] = tick_paise / 100
        self._ticks = ticks
        self._master_day = self._today()
        self._instruments = selected
        self._option_lots = option_lots
        self._option_contracts = option_contracts
        self._option_ticks = option_ticks
        self._history_cache.clear()
        return len(selected)

    def _today(self):
        return self._now().astimezone(timezone(timedelta(hours=5, minutes=30))).date()

    def resolve(self, symbol: str) -> dict[str, Any]:
        key = _symbol(symbol)
        if self._instrument_loader and (not self._instruments or self._master_day != self._today()):
            self.load_instruments(self._instrument_loader())
        item = self._instruments.get(key)
        if item is None:
            raise DhanDataError(f"No verified NSE equity instrument for {key}. Refresh the Dhan instrument master.")
        result = {
            "symbol": item.symbol,
            "security_id": item.security_id,
            "exchange_segment": item.exchange_segment,
            "instrument": item.instrument,
            "lot_size": item.lot_size,
            "instrument_source": "dhan_instrument_master",
            **({"tick_size": self._ticks[key]} if key in self._ticks else {}),
        }
        return result

    def resolve_option(
        self, symbol: str, expiry: str, strike: float | int | str, side: str
    ) -> dict[str, Any]:
        """Resolve one verified NSE F&O stock-option contract from the master.

        The option-chain response is analytics data.  The instrument master is
        the authority for the ID used for option candles and depth subscriptions.
        """
        underlying = self.resolve(symbol)
        expiry_date = _date_text(expiry)
        strike_value = _number(strike)
        option_side = _option_side(side)
        if not expiry_date:
            raise DhanDataError("Expiry must be an ISO date")
        if strike_value is None or strike_value <= 0:
            raise DhanDataError("Option strike must be positive")
        if not option_side:
            raise DhanDataError("Option side must be CALL or PUT")
        key = (underlying["symbol"], expiry_date, _strike_key(strike_value), option_side)
        item = self._option_contracts.get(key)
        if item is None:
            raise DhanDataError(
                "No verified NSE F&O option contract for the selected expiry, strike and side. "
                "Refresh the Dhan instrument master."
            )
        result = {
            "symbol": underlying["symbol"],
            "security_id": item.security_id,
            "exchange_segment": item.exchange_segment,
            "instrument": item.instrument,
            "expiry": expiry_date,
            "strike": key[2],
            "side": option_side,
            "lot_size": item.lot_size,
            "underlying_security_id": underlying["security_id"],
            "instrument_source": "dhan_instrument_master",
        }
        if key in self._option_ticks:
            result["tick_size"] = self._option_ticks[key]
        return result

    def history(
        self, request: Request, symbol: str, start: str, end: str
    ) -> list[dict[str, Any]]:
        """Return complete one-minute NSE equity candles, inclusive of both dates."""
        return self._history(request, self.resolve(symbol), start, end)

    def option_history(
        self, request: Request, symbol: str, expiry: str, strike: float | int | str,
        side: str, start: str, end: str,
    ) -> list[dict[str, Any]]:
        """Return completed candles for one verified stock-option contract."""
        return self._history(request, self.resolve_option(symbol, expiry, strike, side), start, end)

    def _history(
        self, request: Request, instrument: dict[str, Any], start: str, end: str
    ) -> list[dict[str, Any]]:
        start_day, end_day = _dates(start, end)
        if (end_day - start_day).days + 1 > MAX_HISTORY_DAYS:
            raise DhanDataError("Dhan history is limited to five years per request")
        output: list[dict[str, Any]] = []
        cursor = start_day
        while cursor <= end_day:
            chunk_end = min(cursor + timedelta(days=MAX_DAYS_PER_REQUEST - 1), end_day)
            cache_key = (instrument["exchange_segment"], instrument["security_id"], cursor.isoformat(), chunk_end.isoformat())
            if cache_key not in self._history_cache:
                payload = {
                    "securityId": instrument["security_id"],
                    "exchangeSegment": instrument["exchange_segment"],
                    "instrument": instrument["instrument"],
                    "interval": "1",
                    "fromDate": cursor.isoformat(),
                    "toDate": chunk_end.isoformat(),
                    "oi": False,
                }
                rows = _candles(_call(request, "POST", INTRADAY_PATH, payload), instrument["symbol"])
                completed = _complete(rows, self._now())
                if chunk_end < self._today():
                    if len(self._history_cache) >= 24:
                        self._history_cache.pop(next(iter(self._history_cache)))
                    self._history_cache[cache_key] = tuple(completed)
                else:
                    # Current-day data changes. Never cache it.
                    output.extend(completed)
                    cursor = chunk_end + timedelta(days=1)
                    continue
            output.extend(self._history_cache[cache_key])
            cursor = chunk_end + timedelta(days=1)
        deduplicated = {row["time"]: row for row in output}
        result = [deduplicated[key] for key in sorted(deduplicated)]
        if not result:
            raise DhanDataError("Dhan returned no one-minute candles for this date range")
        return result

    def expiries(self, request: Request, symbol: str) -> list[str]:
        underlying = self.resolve(symbol)
        payload = {"UnderlyingScrip": int(underlying["security_id"]), "UnderlyingSeg": "NSE_EQ"}
        response = _call(request, "POST", EXPIRY_LIST_PATH, payload)
        values = _find(response, {"expirylist", "expiry_list", "expiries"})
        if isinstance(response.get("data"), list):
            values = response["data"]
        expiries = sorted({_date_text(value) for value in values if _date_text(value)})
        if not expiries:
            raise DhanDataError("Dhan returned no option expiries for the selected verified equity")
        return expiries

    def options(self, request: Request, symbol: str, expiry: str) -> dict[str, Any]:
        underlying = self.resolve(symbol)
        expiry_date = _date_text(expiry)
        if not expiry_date:
            raise DhanDataError("Expiry must be an ISO date")
        payload = {
            "UnderlyingScrip": int(underlying["security_id"]),
            "UnderlyingSeg": "NSE_EQ",
            "Expiry": expiry_date,
        }
        response = _call(request, "POST", OPTION_CHAIN_PATH, payload)
        lot_size = self._option_lots.get((underlying["symbol"], underlying["security_id"], expiry_date)) or self._option_lots.get((underlying["symbol"], None, None))
        if not lot_size:
            raise DhanDataError("No verified NSE F&O lot size for the selected equity")
        rows = _option_rows(response, lot_size)
        if not rows:
            raise DhanDataError("Dhan returned no option contracts for the selected expiry")
        spot = _number(_first(response.get("data", response), {"lastprice", "underlyingprice", "spotprice"}))
        if not spot or spot <= 0:
            raise DhanDataError("Missing underlying price")
        for row in rows:
            contract = self._option_contracts.get(
                (underlying["symbol"], expiry_date, _strike_key(row["strike"]), row["side"])
            )
            # The analytics response does not establish a feed identity.  Keep
            # an unavailable ID explicit instead of guessing from the chain.
            row["security_id"] = contract.security_id if contract else None
            row["contract_verified"] = contract is not None
            row["gex_estimate"] = _gex(row, spot)
        gex = sum(row["gex_estimate"] for row in rows)
        return {
            "symbol": underlying["symbol"],
            "security_id": underlying["security_id"],
            "expiry": expiry_date,
            "contracts": rows,
            "spot": spot,
            "net_gex_estimate": gex,
            "gex_unit": "gamma × open interest × lot size × spot² × 0.01",
            "assumptions": [
                "Uses provider option gamma, open interest and official instrument-master lot size.",
                "This is a position-weighted estimate. It does not identify dealer positioning or predict price direction.",
            ],
            "research_only": True,
            "trade_allowed": False,
            "order_routing_enabled": False,
            "live_trading_blocked": True,
        }


def _instrument(raw: dict[str, Any]) -> Instrument:
    def take(*names: str) -> Any:
        for name in names:
            for key, value in raw.items():
                if key.lower().replace("_", "") == name.lower().replace("_", ""):
                    return value
        return None
    symbol = _symbol(str(take("SEM_TRADING_SYMBOL", "trading_symbol", "symbol") or ""))
    security_id = str(take("SEM_SMST_SECURITY_ID", "security_id", "securityId") or "").strip()
    segment = str(take("SEM_EXM_EXCH_ID", "exchange_segment", "exchangeSegment") or "").strip().upper()
    instrument = str(take("SEM_INSTRUMENT_NAME", "instrument", "instrument_type") or "").strip().upper()
    lot = _number(take("SEM_LOT_UNITS", "lot_size", "lotSize"))
    if not symbol or not security_id or not segment or not instrument:
        raise DhanDataError("Instrument master row is missing symbol, security ID, segment or instrument")
    return Instrument(symbol, security_id, segment, "EQUITY" if instrument in {"EQUITY", "EQ"} else instrument, int(lot) if lot else None)


def _underlying_symbol(raw: dict[str, Any]) -> str | None:
    for wanted in ("SEM_UNDERLYING_SYMBOL", "underlying_symbol", "underlying"):
        for key, value in raw.items():
            if key.lower().replace("_", "") == wanted.lower().replace("_", ""):
                return _symbol(str(value))
    return None


def _option_contract_key(
    raw: dict[str, Any], underlying: str | None
) -> tuple[str, str, float, str] | None:
    """Build a complete master key, rejecting partial contract descriptions."""
    if not underlying:
        return None
    expiry = _date_text(_field(raw, "SM_EXPIRY_DATE", "expiry", "expiry_date"))
    strike = _number(_field(raw, "STRIKE_PRICE", "strike", "strike_price"))
    side = _option_side(_field(raw, "OPTION_TYPE", "option_type", "side"))
    if not expiry or strike is None or strike <= 0 or not side:
        return None
    return underlying, expiry, _strike_key(strike), side


def _underlying_id(raw: dict[str, Any]) -> str | None:
    value = _field(raw, "UNDERLYING_SECURITY_ID", "underlying_id", "underlying_security_id")
    text = str(value or "").strip()
    return text if text.isdigit() else None


def _field(raw: dict[str, Any], *names: str) -> Any:
    wanted = {name.lower().replace("_", "") for name in names}
    for key, value in raw.items():
        if key.lower().replace("_", "") in wanted:
            return value
    return None


def _option_side(value: Any) -> str | None:
    normalized = str(value or "").strip().upper()
    if normalized in {"CALL", "CE"}:
        return "CALL"
    if normalized in {"PUT", "PE"}:
        return "PUT"
    return None


def _strike_key(value: float) -> float:
    """A CSV strike is decimal text. Six decimal places preserves its identity."""
    return round(float(value), 6)


def _candles(response: dict[str, Any], symbol: str) -> list[dict[str, Any]]:
    body = response.get("data", response)
    arrays = {str(key).lower(): value for key, value in body.items()} if isinstance(body, dict) else {}
    timestamp = arrays.get("timestamp", arrays.get("time"))
    if not isinstance(timestamp, list):
        raise DhanDataError("Dhan intraday response has no timestamp array")
    names = {"open": arrays.get("open"), "high": arrays.get("high"), "low": arrays.get("low"), "close": arrays.get("close"), "volume": arrays.get("volume")}
    if any(not isinstance(values, list) or len(values) != len(timestamp) for values in names.values()):
        raise DhanDataError("Dhan intraday candle arrays are incomplete or different lengths")
    rows = []
    for index, stamp in enumerate(timestamp):
        row = {"time": _epoch(stamp), "symbol": symbol}
        row.update({key: _positive(values[index], key) for key, values in names.items() if key != "volume"})
        row["volume"] = _nonnegative(names["volume"][index], "volume")
        if not row["low"] <= min(row["open"], row["close"]) <= max(row["open"], row["close"]) <= row["high"]:
            raise DhanDataError(f"Invalid OHLC at candle {index + 1}")
        rows.append(row)
    return rows


def _option_rows(response: dict[str, Any], lot_size: int) -> list[dict[str, Any]]:
    body = response.get("data", response)
    chain = body.get("oc", {}) if isinstance(body, dict) else {}
    candidates = ([dict(item, strikePrice=key) for key, item in chain.items() if isinstance(item, dict)]
                  if isinstance(chain, dict) and chain else _option_candidates(body))
    rows: list[dict[str, Any]] = []
    for candidate in candidates:
        if not isinstance(candidate, dict):
            continue
        strike = _number(_first(candidate, {"strikeprice", "strike", "strike_price"}))
        for side, label in (("ce", "CALL"), ("pe", "PUT")):
            leg = candidate.get(side) or candidate.get(side.upper())
            if not isinstance(leg, dict):
                continue
            greeks = leg.get("greeks") or leg
            if not isinstance(greeks, dict):
                continue
            gamma = _number(_first(greeks, {"gamma"}))
            oi = _number(_first(leg, {"oi", "openinterest", "open_interest"}))
            iv = _number(_first(leg, {"iv", "impliedvolatility", "implied_volatility"}))
            if strike is None or strike <= 0 or gamma is None or oi is None or oi < 0:
                continue
            rows.append({"side": label, "strike": strike, "open_interest": oi, "implied_volatility": iv,
                         "gamma": gamma, "lot_size": lot_size, "gex_estimate": None,
                         **{key: _number(_first(greeks, {key})) for key in ("theta", "delta", "vega", "rho")},
                         **{key: _number(_first(leg, {key})) for key in ("volume", "last_price", "previous_oi",
                                                                      "top_bid_price", "top_ask_price")}})
    return rows


def _gex(row: dict[str, Any], spot: float | None) -> float:
    price = spot if spot and spot > 0 else row["strike"]
    sign = 1.0 if row["side"] == "CALL" else -1.0
    return sign * row["gamma"] * row["open_interest"] * (row.get("lot_size") or 1) * price * price * 0.01


def _find(value: Any, keys: set[str]) -> list[Any]:
    found: list[Any] = []
    if isinstance(value, dict):
        for key, child in value.items():
            if key.lower().replace("_", "") in {item.replace("_", "") for item in keys}:
                found.extend(child if isinstance(child, list) else [child])
            found.extend(_find(child, keys))
    elif isinstance(value, list):
        for child in value:
            found.extend(_find(child, keys))
    return found


def _call(request: Request, method: str, path: str, payload: dict[str, Any]) -> dict[str, Any]:
    """Do not expose a transport exception, headers, token, or provider body."""
    try:
        response = request(method, path, payload)
    except Exception as exc:  # transport boundaries can use many client libraries
        raise DhanDataError("Dhan data request failed") from exc
    if not isinstance(response, dict):
        raise DhanDataError("Dhan data response is invalid")
    return response


def _option_candidates(value: Any) -> list[dict[str, Any]]:
    """Read only strike dictionaries that actually contain CE or PE legs."""
    found: list[dict[str, Any]] = []
    if isinstance(value, dict):
        if any(key.lower() in {"ce", "pe"} for key in value):
            found.append(value)
        for child in value.values():
            found.extend(_option_candidates(child))
    elif isinstance(value, list):
        for child in value:
            found.extend(_option_candidates(child))
    return found


def _first(value: dict[str, Any], keys: set[str]) -> Any:
    for key, child in value.items():
        if key.lower().replace("_", "") in {item.replace("_", "") for item in keys}:
            return child
    return None


def _dates(start: str, end: str) -> tuple[date, date]:
    try:
        first, last = date.fromisoformat(start), date.fromisoformat(end)
    except ValueError as exc:
        raise DhanDataError("Dates must be ISO YYYY-MM-DD") from exc
    if last < first:
        raise DhanDataError("End date precedes start date")
    return first, last


def _date_text(value: Any) -> str | None:
    try:
        return date.fromisoformat(str(value)[:10]).isoformat()
    except ValueError:
        return None


def _symbol(value: str) -> str:
    clean = value.strip().upper()
    if not clean or len(clean) > 40:
        raise DhanDataError("Symbol is invalid")
    return clean


def _epoch(value: Any) -> int:
    if isinstance(value, (int, float)) or str(value).isdigit():
        raw = int(value)
        return raw // 1000 if raw > 10_000_000_000 else raw
    try:
        stamp = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return int((stamp if stamp.tzinfo else stamp.replace(tzinfo=timezone.utc)).timestamp())
    except ValueError as exc:
        raise DhanDataError("Dhan candle timestamp is invalid") from exc


def _number(value: Any) -> float | None:
    try:
        result = float(value)
    except (TypeError, ValueError):
        return None
    return result if isfinite(result) else None


def _positive(value: Any, field: str) -> float:
    number = _number(value)
    if number is None or number <= 0:
        raise DhanDataError(f"Dhan {field} must be positive")
    return number


def _nonnegative(value: Any, field: str) -> float:
    number = _number(value)
    if number is None or number < 0:
        raise DhanDataError(f"Dhan {field} must be non-negative")
    return number


def _complete(rows: list[dict[str, Any]], now: datetime) -> list[dict[str, Any]]:
    """Do not return a future or still-forming one-minute candle."""
    cutoff = int(now.timestamp() // 60 * 60)
    return [row for row in rows if row["time"] < cutoff]
