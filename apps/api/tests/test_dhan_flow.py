"""Local, redacted data-only feed integration checks."""
import base64
from types import SimpleNamespace
import pytest
from app.dhan_depth import HEADER, ROW
from app.dhan_feed import Feed
from app.dhan_service import Desk, Problem
from app.dhan_data import MarketData


def tick(volume, segment=1):
    rows = [dict(quantity=3, price=10, orders=2)] * 5
    return dict(time=1700000010, price=10, volume=volume, quantity=2, bids=rows, asks=rows,
                security_id="99", segment_code=segment)


def test_stream_cursor_and_separate_contract_recordings(tmp_path):
    f = Feed(tmp_path)
    f._state.security_id = "99"
    f._ingest(tick(10))
    x = f.snapshot()
    f._ingest(tick(12))
    delta = f.snapshot(x["stream_id"], x["cursor"])
    assert delta["incremental"] and [r["volume"] for r in delta["ticks"]] == [12]
    assert not f.snapshot("wrong", 2)["incremental"]
    assert f.snapshot(x["stream_id"], 2)["ticks"] == []
    assert len(f.recordings("99")) == 2
    f.stop()
    option = Feed(tmp_path)
    option._state.security_id, option._state.segment = "99", "NSE_FNO"
    with pytest.raises(ValueError, match="segment"):
        option._ingest(tick(9))
    option._ingest(tick(7, 2))
    assert len(option.recordings("NSE_FNO:99")) == 1
    assert len(option.recordings("99")) == 2


@pytest.mark.parametrize("level", [20, 200])
def test_ladder_has_no_trade_and_cannot_cross_segment(tmp_path, level):
    f = Feed(tmp_path)
    f._state.security_id, f._state.depth_level = "99", level

    def emit(segment, side):
        body = b"".join(ROW.pack(99-index*.1 if side == 41 else 101+index*.1, 1+index, 1)
                        for index in range(level))
        frame = HEADER.pack(HEADER.size+len(body), side, segment, 99, 0 if level == 20 else level) + body
        f._depth_message(dict(type="depth", level=level, data=base64.b64encode(frame)))

    emit(1, 41)
    emit(2, 51)
    assert not f.snapshot()["book"]
    emit(1, 51)
    x = f.snapshot()
    assert len(x["book"]["bids"]) == len(x["book"]["asks"]) == level
    assert x["ticks"] == [] and not x["last_tick"] and not x["bars"]
    f._depth_message(dict(type="depth_state", state="CLOSED", level=level))
    assert not f.snapshot()["book"]


def test_reject_wrong_option_before_stopping_active_feed():
    market = MarketData([dict(symbol="RELIANCE", security_id="2885", exchange_segment="NSE_EQ", instrument="EQUITY"),
        dict(symbol="REL", security_id="42", exchange_segment="NSE_FNO", instrument="OPTSTK",
             underlying_symbol="RELIANCE", underlying_id="2885", lot_size=500,
             expiry="2027-01-01", strike_price=1200, option_type="CE")])
    events = []
    feed = SimpleNamespace(start=lambda *args, **kw: events.append((args[2:], kw)), stop=lambda: events.append("stop"),
                           snapshot=lambda: {})
    desk = Desk(None, market, feed, clock=lambda: 1700000000)
    desk.active = dict(client="1234", token="dummy", auto=False, expires=1893456000, plan=True)
    data = dict(symbol="RELIANCE", expiry="2027-01-01", strike=1200, side="CALL", depth_level=200)
    with pytest.raises(Problem):
        desk.execute("start", dict(data, expected_id="43"))
    assert events == []
    result = desk.execute("start", dict(data, expected_id="42"))
    assert events == ["stop", (("42", "RELIANCE"), dict(segment="NSE_FNO", depth_level=200))]
    assert not result["trading_enabled"]
