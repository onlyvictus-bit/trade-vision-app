"""No broker connection. The only native credential test uses a unique temporary target."""
import sys
import time
from datetime import datetime
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.dhan_service import Desk, create_app, transport, Problem, IST
from app.dhan_data import MarketData
from app.dhan_vault import WindowsVault


class Vault:
    record = None

    def read(self):
        return self.record

    def write(self, value):
        self.record = value.copy()

    def remove(self):
        self.record = None


class Stream:
    last = None

    def stop(self):
        self.last = None

    def start(self, client, token, security, symbol):
        assert security == "2885" and symbol == "RELIANCE"
        self.last = int(time.time())

    def snapshot(self):
        return {"last_tick": self.last, "state": "CONNECTED"}


@pytest.fixture
def api():
    now = [int(time.time())]
    def send(client, token, method, path, payload=None):
        if path == "/profile":
            if token == "unsuitable-secret":
                raise RuntimeError(token)
            end = now[0] + (86000 if token == "renewed-secret" else 1800)
            return dict(dhanClientId="12345678", tokenValidity=datetime.fromtimestamp(end, IST).strftime("%d/%m/%Y %H:%M"),
                        dataPlan="Inactive" if token == "inactive-secret" else "Active")
        if path == "/RenewToken":
            return {"accessToken": "renewed-secret"}
        if path == "/optionchain/expirylist":
            return {"data":["2027-01-01"]}
        if path == "/optionchain":
            return {"data":{"last_price":100,"oc":{"100.000000":{"ce":{"oi":50,"implied_volatility":19,"greeks":{"gamma":0.02}}}}}}
        if path == "/charts/intraday":
            assert payload["fromDate"].endswith("09:15:00") and payload["toDate"].endswith("15:30:00")
            return dict(timestamp=[now[0]//60*60-120,now[0]//60*60], open=[1,2],high=[3,3],low=[1,1],close=[2,3],volume=[5,2])
        raise AssertionError(path)
    market=MarketData([dict(symbol="RELIANCE",exchange_segment="NSE_EQ",security_id="2885",instrument="EQUITY"),
        dict(symbol="OPT",exchange_segment="NSE_FNO",security_id="42",instrument="OPTSTK",
             underlying_symbol="RELIANCE",underlying_id="2885",expiry="2027-01-01",lot_size=500)])
    desk=Desk(Vault(),market,Stream(),send,lambda:now[0])
    headers={"origin":"http://127.0.0.1:5197","x-trade-vision":"market-data"}
    with TestClient(create_app(desk),base_url="http://127.0.0.1:8771",client=("127.0.0.1",5555),headers=headers) as http:
        yield http,desk,now


def call(http,name,expected=200,**data):
    result=http.post("/market/"+name,json=data)
    assert result.status_code==expected,result.text
    assert "secret" not in result.text and "12345678" not in result.text
    assert result.headers["cache-control"]=="no-store"
    return result.json()


def test_account_lifecycle_and_redaction(api):
    http,desk,now=api
    assert not call(http,"status")["saved"]
    call(http,"save",400,client_id="12345678",token="secret")
    call(http,"save",400,client_id="10009999",token="initial-secret")
    saved=call(http,"save",client_id="12345678",token="initial-secret")
    assert saved["connected"] and not saved["trading_enabled"] and saved["masked_id"].endswith("5678")
    call(http,"save",400,token="unsuitable-secret")
    assert desk.vault.read()["token"]=="initial-secret"
    assert call(http,"test")["connected"]
    assert call(http,"disconnect")["saved"]
    assert not call(http,"status")["connected"]
    call(http,"snapshot",400)
    assert call(http,"save",token="replacement-secret")["connected"]
    call(http,"auto",enabled=True)
    desk.maintain()
    assert desk.vault.read()["token"]=="renewed-secret"
    now[0]+=87000
    assert not call(http,"status")["connected"]
    assert not call(http,"remove")["saved"]


def test_market_only_and_expiry(api):
    http,desk,now=api
    stock=dict(symbol="RELIANCE")
    assert not call(http,"save",client_id="12345678",token="inactive-secret")["plan"]
    call(http,"start",400,**stock)
    call(http,"save",token="initial-secret")
    assert call(http,"start",**stock)["live"]
    now[0]+=16
    assert not call(http,"snapshot")["status"]["live"]
    assert call(http,"stop")["instrument"] is None
    now[0]=int(datetime.fromtimestamp(now[0],IST).replace(hour=10,minute=0).timestamp())
    call(http,"save",token="initial-secret")
    today=datetime.fromtimestamp(now[0],IST).date().isoformat()
    assert len(call(http,"history",**stock,start=today,end=today)["bars"])==1
    assert call(http,"expiries",**stock)["expiries"]==["2027-01-01"]
    o=call(http,"options",**stock,expiry="2027-01-01")["options"]
    assert o["net_gex_estimate"]==50000 and o["contracts"][0]["implied_volatility"]==19
    call(http,"orders",400)
    with pytest.raises(Problem):
        transport("x","y","POST","/orders")


def test_local_origin_and_no_query(api):
    http,_,_=api
    for headers in ({"origin":"https://outside.invalid"},{"host":"outside.invalid"},{"x-trade-vision":""}):
        assert http.post("/market/status",json={},headers=headers).status_code==403
    assert http.post("/market/status?x=1",json={}).status_code==403
    assert http.get("/market/status").status_code==405


@pytest.mark.skipif(sys.platform!="win32",reason="Windows only")
def test_windows_vault_isolated():
    vault=WindowsVault()
    vault.target="TradeVision/MarketData/Tests/"+str(uuid4())
    assert vault.read() is None
    try:
        vault.write({"token":"fixture-only"})
        assert vault.read()=={"token":"fixture-only"}
    finally:
        vault.remove()
    assert vault.read() is None
