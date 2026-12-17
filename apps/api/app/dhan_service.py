"""Loopback-only market data companion. No order client, broker proxy or secret getter."""
from __future__ import annotations

import os
import re
import time
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from threading import Event, RLock, Thread
from typing import Literal

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from starlette.concurrency import run_in_threadpool

from .dhan_data import DhanDataError, MarketData, official_master
from .dhan_feed import Feed
from .dhan_vault import WindowsVault

IST = timezone(timedelta(hours=5, minutes=30))
ORIGINS = ["http://127.0.0.1:5197", "http://localhost:5197"]
ALLOWED = {("GET", "/profile"), ("GET", "/RenewToken"), ("POST", "/charts/intraday"),
           ("POST", "/optionchain"), ("POST", "/optionchain/expirylist")}


class Problem(Exception):
    """Only constant messages can cross the local HTTP boundary."""


def transport(client_id, token, method, path, payload=None):
    if (method, path) not in ALLOWED:
        raise Problem("Operation unavailable in data mode.")
    with httpx.Client(timeout=httpx.Timeout(25, connect=7), trust_env=False,
                      follow_redirects=False) as http:
        result = http.request(method, "https://api.dhan.co/v2" + path,
                              headers={"access-token": token, "dhanClientId": client_id,
                                       "client-id": client_id, "Accept": "application/json"},
                              **({"json": payload} if payload is not None else {}))
    if result.status_code in (401, 403):
        raise Problem("Access denied. Check token and data subscription.")
    if result.status_code == 429:
        raise Problem("Dhan request limit reached. Wait and retry.")
    if result.status_code != 200:
        raise Problem("Dhan could not process this request. Check the selected data.")
    body = result.json()
    if not isinstance(body, dict) or body.get("status") in ("failure", "error"):
        raise Problem("Dhan returned no usable data.")
    return body


def expiry(value):
    text = str(value).strip()
    try:
        dt = datetime.fromisoformat(text)
    except ValueError:
        for fmt in ("%d/%m/%Y %H:%M", "%d/%m/%Y %H:%M:%S", "%d-%m-%Y %H:%M"):
            try:
                dt = datetime.strptime(text, fmt)
                break
            except ValueError:
                continue
        else:
            raise Problem("Cannot verify expiry. Check the Dhan profile.")
    return int((dt if dt.tzinfo else dt.replace(tzinfo=IST)).timestamp())


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)
    client_id: str = Field(default="", pattern=r"^(?:[0-9]{4,20})?$")
    token: SecretStr = Field(min_length=10, max_length=2048)
    auto_renew: bool = False


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    symbol: str = Field(pattern=r"^[A-Z0-9&.-]{1,40}$")
    start: date | None = None
    end: date | None = None
    expiry: date | None = None
    strike: float | None = Field(default=None, gt=0, allow_inf_nan=False)
    side: Literal["CALL", "PUT"] | None = None
    depth_level: Literal[5, 20, 200] = 5
    expected_id: str | None = Field(default=None, pattern=r"^[0-9]{1,15}$")


class Desk:
    def __init__(self, vault, market, feed, send=transport, clock=time.time):
        self.vault, self.market, self.feed = vault, market, feed
        self.send, self.clock = send, clock
        self.lock = RLock()
        self.chain_gate = RLock()
        self.last_chain = None
        self.active = None
        self.instrument = None
        self.notice = ""
        self.attempted = None
        self.generation = 0
        self.last_test = None
        self.chain_receipts = {}
        self.closed_sample = None
        self.history_notice = ""
        self.archive_notice = ""

    def _check(self, client, token, auto):
        if not re.fullmatch(r"[0-9]{4,20}", client) or not re.fullmatch(r"[!-~]{10,2048}", token):
            raise Problem("Enter the client ID and a valid access token.")
        result = self.send(client, token, "GET", "/profile")
        if str(result.get("dhanClientId")) != client:
            raise Problem("Client ID does not match the Dhan profile.")
        expires = expiry(result.get("tokenValidity"))
        if expires <= self.clock():
            raise Problem("Token expired. Paste a new token.")
        return dict(client=client, token=token, expires=expires, auto=auto,
                    plan=str(result.get("dataPlan", "")).strip().lower() == "active")

    def _disconnect(self):
        self.active = self.instrument = None
        self.last_test = None
        self.generation += 1
        self.feed.stop()

    def _activate(self, checked, persist=True):
        if persist:
            self.vault.write(checked)
        previous = self.instrument if self.active and self.active["client"] == checked["client"] else None
        self._disconnect()
        self.active = checked
        self.last_test = int(self.clock())
        self.notice = ""
        if previous and checked["plan"]:
            self._start(previous)

    def _start(self, instrument):
        self.feed.stop()
        self.closed_sample = None
        self.history_notice = ""
        self.instrument = None
        config = {}
        if instrument["exchange_segment"] == "NSE_FNO" or instrument.get("depth_level", 5) != 5:
            config = dict(segment=instrument["exchange_segment"], depth_level=instrument.get("depth_level", 5))
        if isinstance(self.feed, Feed):
            config["market_identity"] = instrument
        self.feed.start(self.active["client"], self.active["token"],
                        instrument["security_id"], instrument["symbol"], **config)
        self.instrument = instrument

    def _require(self, data=False):
        if self.active and self.active["expires"] <= self.clock():
            self._disconnect()
            self.notice = "Token expired. Reconnect with a new token."
        if not self.active:
            raise Problem("Connect Dhan first.")
        if data and not self.active["plan"]:
            raise Problem("Active Dhan Data API subscription required.")
        return self.active

    def _request(self, method, path, payload=None):
        cred = self._require(data=True)
        if method != "POST" or (method, path) not in ALLOWED:
            raise Problem("Market data route not allowed.")
        if path == "/charts/intraday":
            # Dhan may treat the end date as exclusive. Fetch a trailing
            # day for past windows and trim to the selected IST range below.
            end = date.fromisoformat(payload["toDate"])
            today = datetime.fromtimestamp(self.clock(), IST).date()
            if end < today and (end - date.fromisoformat(payload["fromDate"])).days < 89:
                end += timedelta(days=1)
            payload = dict(payload, fromDate=payload["fromDate"]+" 09:15:00", toDate=end.isoformat()+" 15:30:00")
        result = self.send(cred["client"], cred["token"], method, path, payload)
        self._require(data=True)
        return result

    def _renew(self):
        old = self._require()
        self.attempted = old["expires"]
        try:
            response = self.send(old["client"], old["token"], "GET", "/RenewToken")
            token = response.get("accessToken")
            if not isinstance(token, str) or not token or token == old["token"]:
                raise Problem("No replacement token received.")
            checked = self._check(old["client"], token, old["auto"])
            if checked["expires"] <= old["expires"]:
                raise Problem("Renewal did not extend the session.")
            self._activate(checked)
        except Exception:
            # The provider may have invalidated the original even on a lost reply.
            self._disconnect()
            self.notice = "Renewal unconfirmed. Paste a fresh token."
            raise Problem(self.notice) from None

    def maintain(self):
        with self.lock:
            if not self.active:
                return
            remaining = self.active["expires"] - self.clock()
            if remaining <= 0:
                self._disconnect()
                self.notice = "Token expired. Paste a new token."
            elif remaining <= 3600 and self.active["auto"] and self.attempted != self.active["expires"]:
                self._renew()

    def status(self, snapshot=None):
        if self.active and self.active["expires"] <= self.clock():
            self.maintain()
        saved = self.active or self.vault.read() or {}
        client = saved.get("client", "")
        state = snapshot if snapshot is not None else self.feed.snapshot() if self.instrument else {}
        last = state.get("last_tick")
        live = bool(self.active and state.get("state") == "CONNECTED" and last
                    and -2 <= self.clock() - last <= 15)  # Match Full packet clock tolerance.
        return dict(saved=bool(saved), masked_id=("••••" + client[-4:]) if client else "",
                    connected=bool(self.active), expires_at=saved.get("expires"), now=int(self.clock()),
                    auto_renew=bool(saved.get("auto")), plan=self.active["plan"] if self.active else None,
                    live=live, feed_state=state.get("state", "DISCONNECTED"), last_tick=last,
                    last_test=self.last_test, instrument=self.instrument, generation=self.generation,
                    notice=self.notice, archive_notice=self.archive_notice or self.history_notice, trading_enabled=False)

    def sample_bars(self):
        """Backfill gaps from closed provider candles. A bar never counts as a fresh trade."""
        with self.lock:
            item = self.instrument
            now = datetime.fromtimestamp(self.clock(), IST)
            minute = int(self.clock()) // 60
            if (not item or not self.active or not self.active["plan"] or now.weekday() >= 5
                    or not 556 <= now.hour * 60 + now.minute <= 931
                    or (self.closed_sample and self.closed_sample[0] == minute)):
                return
            config = self._require(data=True)
            day = now.date().isoformat()
            # Include a lead-in day so the first opening minute is returned.
            start = (now.date() - timedelta(days=1)).isoformat()

        def history_request(method, path, payload=None):
            if (method, path) != ("POST", "/charts/intraday") or str(payload.get("securityId")) != item["security_id"]:
                raise Problem("Unexpected history request.")
            payload = dict(payload, fromDate=payload["fromDate"]+" 09:15:00", toDate=payload["toDate"]+" 15:30:00")
            return self.send(config["client"], config["token"], method, path, payload)

        # The network call must not block the quote or order-book reader.
        if item["exchange_segment"] == "NSE_FNO":
            rows = self.market.option_history(history_request, item["symbol"], item["expiry"],
                                              item["strike"], item["side"], start, day)
        else:
            rows = self.market.history(history_request, item["symbol"], start, day)
        opening = int(now.replace(hour=9, minute=15, second=0, microsecond=0).timestamp())
        closed = [r for r in rows if opening <= r["time"] < min(minute*60, opening+375*60) and r["time"] % 60 == 0]
        with self.lock:
            if self.instrument is not item or self.active is not config:
                return
            if not closed:
                self.history_notice = "Waiting for a closed provider candle."
                return
            previous = {r["time"]:r for r in self.closed_sample[1]} if self.closed_sample else {}
            changed = [r for r in closed if previous.get(r["time"]) != r]
            if changed:
                self.feed.archive_history(item, changed, received_at=int(self.clock()))
            self.closed_sample = (minute, closed)
            self.history_notice = ""

    def sample_chain(self):
        """Keep the selected expiry available for research while the subscription runs."""
        with self.lock:
            item = self.instrument
            now = datetime.fromtimestamp(self.clock(), IST)
            if (not item or not self.active or not self.active["plan"] or now.weekday() >= 5
                    or not 555 <= now.hour * 60 + now.minute < 930):
                return
            symbol = item["symbol"]
            expiry = item.get("expiry")
            if not expiry:
                cached = getattr(self, "_nearest", {}).get((symbol, now.date()))
                if not cached:
                    dates = self.execute("expiries", {"symbol": symbol})["expiries"]
                    if not dates:
                        return
                    cached = min(dates)
                    self._nearest = {(symbol, now.date()): cached}
                expiry = cached
            if self.clock() - self.chain_receipts.get((symbol, expiry), 0) < 55:
                return
        # Let foreground requests take priority and use the same rate limiter.
        self.execute("options", {"symbol": symbol, "expiry": expiry})

    def execute(self, action, data):
        if action in ("archive-list", "archive-read"):
            from .dhan_research import catalog, load_session
            try:
                if action == "archive-list" and not data:
                    return catalog(self.feed._root)
                if action == "archive-read" and set(data) == {"date", "segment", "security_id"}:
                    date.fromisoformat(data["date"])
                    if data["segment"] in ("NSE_EQ", "NSE_FNO") and re.fullmatch(r"[0-9]{1,15}", data["security_id"]):
                        return load_session(self.feed._root, data["date"], data["segment"], data["security_id"])
            except (TypeError, KeyError, OSError, ValueError):
                pass
            raise Problem("Unable to read this market archive.")

        if action == "options":
            # Shared across ORB panels. Never hold the market-state lock while
            # waiting for Dhan's option-chain request interval.
            with self.chain_gate:
                with self.lock:
                    self._require(data=True)
                    session = self.generation
                if self.last_chain is not None:
                    time.sleep(max(0, 3.25 - (time.monotonic() - self.last_chain)))
                with self.lock:
                    if session != self.generation:
                        raise Problem("Session changed. Refresh the chain.")
                    self.last_chain = time.monotonic()
                    return self._execute(action, data)
        return self._execute(action, data)

    def _execute(self, action, data):
        with self.lock:
            if action == "save":
                form = Credentials.model_validate(data)
                client = form.client_id or (self.vault.read() or {}).get("client", "")
                self._activate(self._check(client, form.token.get_secret_value().strip(), form.auto_renew))
            elif action == "test":
                saved = self.vault.read()
                if not saved:
                    raise Problem("No saved credential.")
                try:
                    checked = self._check(saved["client"], saved["token"], saved["auto"])
                except Exception:
                    self._disconnect()
                    raise
                if not self.active or self.active != checked:
                    self._activate(checked, persist=False)
                self.last_test = int(self.clock())
            elif action == "renew":
                self._renew()
            elif action == "auto":
                cred = self._require()
                if type(data.get("enabled")) is not bool:
                    raise Problem("Select a renewal preference.")
                updated = dict(cred, auto=data["enabled"])
                self.vault.write(updated)
                self.active = updated
            elif action in ("disconnect", "remove"):
                self._disconnect()
                self.notice = ""
                if action == "remove":
                    self.vault.remove()
            elif action == "stop":
                self.feed.stop()
                self.instrument = None
            elif action == "snapshot":
                self._require(data=True)
                cursor = data.get("cursor")
                since = dict(stream_id=data["stream_id"], cursor=cursor) if (
                    type(cursor) is int and isinstance(data.get("stream_id"), str)) else {}
                current = self.feed.snapshot(**since) if self.instrument else None
                if current is not None and self.closed_sample:
                    revision, rows = self.closed_sample
                    current["history_revision"] = revision
                    if not current.get("incremental") or data.get("history_revision") != revision:
                        current["provider_bars"] = rows
                return dict(status=self.status(current), feed=current)
            elif action in ("history", "start", "expiries", "options", "recordings"):
                sel = Selection.model_validate(data)
                self._require(data=True)
                item = self.market.resolve(sel.symbol)
                if item.get("symbol") != sel.symbol or not str(item["security_id"]).isdigit():
                    raise Problem("Instrument identity mismatch.")
                contract = sel.strike is not None or sel.side is not None
                if contract:
                    if action not in ("history", "start", "recordings") or not (sel.expiry and sel.strike and sel.side):
                        raise Problem("Choose the expiry, strike and call or put.")
                    if action == "start" and sel.expiry < datetime.fromtimestamp(self.clock(), IST).date():
                        raise Problem("Expired contract. Refresh the option chain.")
                    item = self.market.resolve_option(sel.symbol, sel.expiry.isoformat(), sel.strike, sel.side)
                    if item["exchange_segment"] != "NSE_FNO" or item["instrument"] != "OPTSTK":
                        raise Problem("Contract identity mismatch.")
                elif sel.expiry and action != "options":
                    raise Problem("Incomplete option selection.")
                if sel.expected_id is not None and sel.expected_id != item["security_id"]:
                    raise Problem("Instrument changed. Reload the option chain.")
                if action == "start":
                    self._start(dict(item, depth_level=sel.depth_level))
                    return self.status()
                result = dict(instrument=item, generation=self.generation)
                if action == "history":
                    today = datetime.fromtimestamp(self.clock(), IST).date()
                    if not sel.start or not sel.end or sel.start > sel.end or sel.end > today:
                        raise Problem("Choose a valid date range through today.")
                    if contract:
                        rows = self.market.option_history(self._request, sel.symbol, sel.expiry.isoformat(),
                                                          sel.strike, sel.side, sel.start.isoformat(), sel.end.isoformat())
                    else:
                        rows = self.market.history(self._request, sel.symbol, sel.start.isoformat(), sel.end.isoformat())
                    closed = []
                    for row in rows:
                        stamp = datetime.fromtimestamp(row["time"], IST)
                        if (sel.start <= stamp.date() <= sel.end and row["time"] + 60 <= self.clock()
                                and stamp.second == 0 and 555 <= stamp.hour * 60 + stamp.minute < 930):
                            closed.append(row)
                    if not closed:
                        raise Problem("No closed candles in this range.")
                    if hasattr(self.feed, "archive_history"):
                        self.feed.archive_history(item, closed, received_at=int(self.clock()))
                    result.update(bars=closed[-5000:], total=len(closed))
                elif action == "expiries":
                    result["expiries"] = self.market.expiries(self._request, sel.symbol)
                elif action == "options":
                    if not sel.expiry:
                        raise Problem("Select an expiry.")
                    result["options"] = self.market.options(self._request, sel.symbol, sel.expiry.isoformat())
                    self.chain_receipts[(sel.symbol, sel.expiry.isoformat())] = self.clock()
                    self.archive_notice = ""
                    if hasattr(self.feed, "archive_chain"):
                        self.feed.archive_chain(item, result["options"], received_at=int(self.clock()))
                else:
                    key = ("NSE_FNO:" if contract else "") + item["security_id"]
                    result["ticks"] = self.feed.recordings(key)
                return dict(result, received_at=int(self.clock()))
            elif action != "status":
                raise Problem("Unknown data action.")
            return self.status()


def create_app(desk):
    @asynccontextmanager
    async def lifetime(_):
        stop = Event()

        def run():
            while not stop.wait(20):
                try:
                    desk.maintain()
                except Exception:
                    with desk.lock:
                        desk.notice = "Renewal failed. Reconnect manually."

                try:
                    if isinstance(desk.feed, Feed):
                        desk.sample_chain()
                except Exception:
                    desk.archive_notice = "Chain snapshot unavailable. Retrying."
                try:
                    if isinstance(desk.feed, Feed):
                        desk.sample_bars()
                except Exception:
                    desk.history_notice = "Candle refresh unavailable. Retrying."

        worker = Thread(target=run, daemon=True)
        worker.start()
        try:
            yield
        finally:
            stop.set()
            with desk.lock:
                desk._disconnect()
            worker.join(timeout=2)
            if hasattr(desk.feed, "shutdown"):
                desk.feed.shutdown()

    app = FastAPI(lifespan=lifetime, docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["POST"],
                       allow_headers=["X-Trade-Vision", "Content-Type"])

    @app.middleware("http")
    async def local_only(req: Request, call_next):
        if (req.client is None or req.client.host not in ("127.0.0.1", "::1")
                or req.headers.get("host") != "127.0.0.1:8771" or req.url.query
                or req.headers.get("origin") not in ORIGINS
                or (req.method != "OPTIONS" and req.headers.get("x-trade-vision") != "market-data")):
            return JSONResponse({"error": "Local desk only."}, status_code=403)
        response = await call_next(req)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.post("/market/{action}")
    async def market(action: str, req: Request):
        try:
            if req.headers.get("content-type") != "application/json":
                raise Problem("JSON required.")
            if not 0 < int(req.headers.get("content-length", 0)) <= 4096:
                raise Problem("Invalid request size.")
            data = await req.json()
            if not isinstance(data, dict):
                raise Problem("Invalid input.")
            result = await run_in_threadpool(desk.execute, action, data)
            return JSONResponse(result)
        except Problem as exc:
            message = str(exc)
        except DhanDataError:
            message = "Data unavailable. Check NSE symbol, instrument master, session and expiry."
        except httpx.RequestError:
            message = "Dhan network request failed. Check connectivity."
        except OSError:
            message = "Local storage or feed unavailable. Check Windows Credential Manager and Node."
        except Exception:
            message = "Request failed. Check credentials, subscription and data availability."
        return JSONResponse({"error": message}, status_code=400)

    return app


def default_service():
    root = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "TradeVision" / "DhanDepth"
    return create_app(Desk(WindowsVault(), MarketData(instrument_loader=official_master), Feed(root)))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(default_service(), host="127.0.0.1", port=8771, access_log=False,
                log_level="warning", proxy_headers=False)
