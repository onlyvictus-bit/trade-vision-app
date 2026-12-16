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


class Desk:
    def __init__(self, vault, market, feed, send=transport, clock=time.time):
        self.vault, self.market, self.feed = vault, market, feed
        self.send, self.clock = send, clock
        self.lock = RLock()
        self.active = None
        self.instrument = None
        self.notice = ""
        self.attempted = None
        self.generation = 0
        self.last_test = None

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
        self.instrument = None
        self.feed.start(self.active["client"], self.active["token"],
                        instrument["security_id"], instrument["symbol"])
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
            payload = dict(payload, fromDate=payload["fromDate"]+" 09:15:00", toDate=payload["toDate"]+" 15:30:00")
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

    def status(self):
        if self.active and self.active["expires"] <= self.clock():
            self.maintain()
        saved = self.active or self.vault.read() or {}
        client = saved.get("client", "")
        state = self.feed.snapshot() if self.instrument else {}
        last = state.get("last_tick")
        live = bool(self.active and state.get("state") == "CONNECTED" and last
                    and 0 <= self.clock() - last <= 15)
        return dict(saved=bool(saved), masked_id=("••••" + client[-4:]) if client else "",
                    connected=bool(self.active), expires_at=saved.get("expires"), now=int(self.clock()),
                    auto_renew=bool(saved.get("auto")), plan=self.active["plan"] if self.active else None,
                    live=live, feed_state=state.get("state", "DISCONNECTED"), last_tick=last,
                    last_test=self.last_test, instrument=self.instrument, generation=self.generation,
                    notice=self.notice, trading_enabled=False)

    def execute(self, action, data):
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
                return dict(status=self.status(), feed=self.feed.snapshot() if self.instrument else None)
            elif action in ("history", "start", "expiries", "options", "recordings"):
                sel = Selection.model_validate(data)
                self._require(data=True)
                item = self.market.resolve(sel.symbol)
                if item.get("symbol") != sel.symbol or not str(item["security_id"]).isdigit():
                    raise Problem("Instrument identity mismatch.")
                if action == "start":
                    self._start(item)
                    return self.status()
                result = dict(instrument=item, generation=self.generation)
                if action == "history":
                    today = datetime.fromtimestamp(self.clock(), IST).date()
                    if not sel.start or not sel.end or sel.start > sel.end or sel.end > today:
                        raise Problem("Choose a valid date range through today.")
                    rows = self.market.history(self._request, sel.symbol, sel.start.isoformat(), sel.end.isoformat())
                    closed = []
                    for row in rows:
                        stamp = datetime.fromtimestamp(row["time"], IST)
                        if (sel.start <= stamp.date() <= sel.end and row["time"] + 60 <= self.clock()
                                and stamp.second == 0 and 555 <= stamp.hour * 60 + stamp.minute < 930):
                            closed.append(row)
                    if not closed:
                        raise Problem("No closed candles in this range.")
                    result.update(bars=closed[-5000:], total=len(closed))
                elif action == "expiries":
                    result["expiries"] = self.market.expiries(self._request, sel.symbol)
                elif action == "options":
                    if not sel.expiry:
                        raise Problem("Select an expiry.")
                    result["options"] = self.market.options(self._request, sel.symbol, sel.expiry.isoformat())
                else:
                    result["ticks"] = self.feed.recordings(item["security_id"])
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

        worker = Thread(target=run, daemon=True)
        worker.start()
        try:
            yield
        finally:
            stop.set()
            with desk.lock:
                desk._disconnect()
            worker.join(timeout=2)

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
