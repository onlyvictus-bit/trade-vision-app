"""Local Stock App chart host. The ORB route never uses a remote history loader."""
import asyncio
import hashlib
import json
import math
import os
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

# Use the existing Python functions without compiling or writing JIT caches
# inside the separate Stock App on first use.
os.environ.setdefault("NUMBA_DISABLE_JIT", "1")
sys.dont_write_bytecode = True

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, FileResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.concurrency import run_in_threadpool

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
RUNTIME = ROOT.parent / "integration-runtime"
STOCK = Path(os.environ.get("STOCK_APP_HOME", r"D:\Projects\trading-platforms\stock-app"))
MENU = ROOT / "docs/fable/orb-integration/ORB_CHART_MENU.json"
STATIC = STOCK / "static"
ORIGIN = "http://127.0.0.1:8766"
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
ASSETS = {
    'lwc420.js': '46fc69534ec098f095bbcd1d9a26d693d39a8b9eeff7343536765b3dd28c2bdf',
    'tw3417.js': '176e894661aa9cdc9a5cba6c720044cbbf7b8bd80d1c9a142a7c24b1b6c50d15',
}

def checked(path, expected):
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise HTTPException(503, "Chart dependency unavailable or changed. Check the local chart host.")
    return path

@app.get("/assets/{name}")
def asset(name: str):
    if name not in ASSETS:
        raise HTTPException(404)
    return FileResponse(checked(RUNTIME / name, ASSETS[name]), media_type="text/javascript")

@app.get("/static/{name}")
def icon(name: str):
    if name not in {"icon-192.png", "icon-512.png", "manifest.json"}:
        raise HTTPException(404)
    return FileResponse(STATIC / name)

def chart_html():
    source = checked(STATIC / "index.html", "2fd47bfb9848dd2e0fdc7fef6731911e65d86bf1d4dd5400889e42fc464592d0")
    text = source.read_text(encoding="utf-8-sig")
    text = text.replace("https://cdn.tailwindcss.com", "/assets/tw3417.js")
    text = text.replace("https://unpkg.com/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js", "/assets/lwc420.js")
    text = re.sub(r"@import url\('https://fonts.googleapis.com/.*?\);", "", text)
    return text.replace("if ('serviceWorker' in navigator)", "if (false)")

@app.get("/")
def original():
    return HTMLResponse(chart_html(), headers={"Cache-Control":"no-store"})

@app.get("/orb")
def embedded():
    text = chart_html()
    # Replace the independent boot loader only in the snapshot-bound frame.
    start = text.index("    window.addEventListener('load', () => {")
    end = text.index("    function _syncInitialTimeButtons()", start)
    text = text[:start] + text[end:]
    # A missing volume must remain absent. Whitespace bars preserve time.
    text = text.replace("({ time: t(d), value: d.volume, color:", "(d.volume == null ? {time:t(d)} : { time: t(d), value: d.volume, color:")
    text = text.replace("data.indicators?.obv?.obv   || []).map((v,i)=>({time:tByIdx(i),value:Number(v)}", "data.indicators?.obv?.obv   || []).map((v,i)=>({time:tByIdx(i),value:v==null?null:Number(v)}")
    text = text.replace("const _siMarkerKeys = [", "const _siMarkerKeys = [ ...window.orbMarkerPairs,")
    # The local pattern adapter provides geometry. Suppress independent
    # Stock App trade tables, entry labels and trust scores in this frame.
    text = text.replace("const allFormedPats = patterns.filter(p => p.formed);","const allFormedPats = [];")
    text = text.replace("if (((fullVisual && pat.formed) || isSel) && dX !== null)", "if (Number.isFinite(pat.entry) && dX !== null)")
    text = text.replace("if (!compactVisual && dX !== null && przY1", "if (Number.isFinite(pat.prz_min) && !compactVisual && dX !== null && przY1")
    text = text.replace(" + ` ${trust.trust || 0}%` + ", " + ")
    text = text.replace("const allPatterns = _hpPatternsWithTrust(_hpActivePatterns(_hpActiveTf));", "const allPatterns = _hpActivePatterns(_hpActiveTf);")
    # Original renderer defaults missing ML confidence to 50 percent.
    # The snapshot route only has line geometry, so show S/R without a score.
    text = re.sub(r"const pctStr = [^;]*Math\.round\(conf \* 100\)[^;]*;", "const pctStr = chip;", text)
    js = (HERE/"stock_chart_patterns.js").read_text(encoding="utf-8-sig")+"\n"+(HERE/"stock_chart_bridge.js").read_text(encoding="utf-8-sig")
    css = (HERE/"stock_chart_frame.css").read_text(encoding="utf-8-sig")
    text = text.replace("</head>", "<style>"+css+"</style></head>",1)
    text = text.replace("</body>", "<script>"+js+"</script></body>",1)
    return HTMLResponse(text,headers={
        "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors http://127.0.0.1:5197 http://localhost:5197 http://127.0.0.1:5173 http://localhost:5173; form-action 'none'; base-uri 'none'",
        "Referrer-Policy": "strict-origin", "Cache-Control": "no-store"})

@app.get("/orb/menu")
def menu():
    return json.loads(MENU.read_text(encoding="utf-8-sig"))

def compute(body):
    keys, bars, params = body["keys"], body["bars"], body["params"]
    if not isinstance(keys,list) or len(keys)>150 or any(not isinstance(k,str) or not re.fullmatch(r"[A-Za-z0-9_]{1,80}", k) for k in keys):
        raise ValueError
    if not isinstance(params,dict) or set(params)-{"sfb_trend_fast_len","sfb_trend_slow_len"} or any(type(v)!=int or not 1<=v<=2000 for v in params.values()):
        raise ValueError
    if not isinstance(bars,list) or not 1<=len(bars)<=375 or type(body["request"])!=int:
        raise ValueError
    allowed = {row["id"] for row in menu()["items"] if row["id"] not in {"si_flowscope","si_pta_cdl"}}
    if set(keys) - allowed:
        raise ValueError
    history=body.get("previous",[])
    if not isinstance(history,list) or len(history)>375:
        raise ValueError
    _validate_rows(bars)
    if history:
        _validate_rows(history)
        tf = body.get("interval")
        if tf not in ("1m","5m","15m"):
            raise ValueError
        step=timedelta(minutes=int(tf[:-1]))
        start=datetime.strptime(history[0]["date"],"%Y-%m-%d %H:%M")
        current=datetime.strptime(bars[0]["date"],"%Y-%m-%d %H:%M")
        if (start.hour,start.minute)!=(9,15) or len(history)*step!=timedelta(minutes=375) or not 1<=(current.date()-start.date()).days<=7:
            raise ValueError
        if any(bar["date"]!=(start+i*step).strftime("%Y-%m-%d %H:%M") for i,bar in enumerate(history)):
            raise ValueError
        if any(datetime.strptime(bar["date"],"%Y-%m-%d %H:%M")!=current+i*step for i,bar in enumerate(bars)):
            raise ValueError
    from stock_chart_engine import calculate
    result=calculate(bars,keys,params,previous=history)
    safe = {k:v for k,v in result["indicators"].items() if result["statuses"].get(k)=="AVAILABLE"}
    return {"indicators":safe, "statuses":result["statuses"], "request":body["request"], "length":len(bars), "last":bars[-1]["date"]}

def _validate_rows(bars):
    previous = ""
    for bar in bars:
        if not isinstance(bar,dict):
            raise ValueError
        if set(bar)!={"date","open","high","low","close","volume"} or bar["date"]<=previous:
            raise ValueError
        datetime.strptime(bar["date"], "%Y-%m-%d %H:%M")
        if previous and previous[:10]!=bar["date"][:10]:
            raise ValueError
        previous = bar["date"]
        if not all(type(bar[k]) in (float,int) and math.isfinite(bar[k]) for k in ("open","close","high","low","volume")):
            raise ValueError
        if bar["volume"]<0 or not 0<bar["low"]<=min(bar["open"],bar["close"])<=max(bar["open"],bar["close"])<=bar["high"]:
            raise ValueError

@app.post("/orb/calculate")
async def indicators(request: Request):
    if request.headers.get("origin") != ORIGIN or request.headers.get("content-type")!="application/json":
        raise HTTPException(403)
    if int(request.headers.get("content-length", "0"))>180000:
        raise HTTPException(413)
    try:
        return await run_in_threadpool(compute,await request.json())
    except (KeyError, TypeError, ValueError, OverflowError):
        raise HTTPException(422, "Invalid indicator inputs or unavailable calculation.")

# Keep the original Trade Vision chart URL. Delegate just the independent chart
# reads to the installed Stock App. Its scheduler and account startup never run.
@app.get("/api/stock/{symbol}/base")
@app.get("/api/stock/{symbol}/indicator/{key}")
async def stock_read(request: Request, symbol: str, key: str = ""):
    if not re.fullmatch(r"[A-Za-z0-9.&_^=-]{1,40}",symbol):
        raise HTTPException(422)
    checked(STOCK/"server.py", "9f10605771460531ff26fee5b3ec2834cd0a8754ffbcf75de5d3b261d45fa0d8")
    def run():
        if str(STOCK) not in sys.path:
            sys.path.insert(0,str(STOCK))
        import server
        if Path(server.__file__).resolve()!= (STOCK/"server.py").resolve():
            raise RuntimeError("Wrong Stock App source")
        return server
    server=await run_in_threadpool(run)
    q=request.query_params
    args=dict(period=q.get("period"),range=q.get("range"),interval=q.get("interval"))
    if not key:
        return await run_in_threadpool(lambda: asyncio.run(server.get_stock_base(symbol,**args)))
    return await run_in_threadpool(lambda: asyncio.run(server.get_stock_indicator(symbol,key,**args,sfb_trend_fast_len=int(q.get("sfb_trend_fast_len",9)),sfb_trend_slow_len=int(q.get("sfb_trend_slow_len",18)))))

if __name__=="__main__":
    uvicorn.run(app,host="127.0.0.1",port=8766,log_level="warning",access_log=False)

