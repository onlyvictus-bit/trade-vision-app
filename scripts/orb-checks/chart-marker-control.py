from pathlib import Path
import sys,os,json,traceback
sys.path.insert(0,str(Path('scripts').resolve()))
"""Exercise all permitted menu keys using saved RELIANCE. Store statuses only."""
from collections import Counter
from datetime import datetime, timezone, timedelta
from pathlib import Path
import json
from urllib.request import urlopen, Request
origin="http://127.0.0.1:8766"
def read(req):
    with urlopen(req,timeout=100) as r:
        return json.load(r)
src=read("http://127.0.0.1:8017/api/v1/behavior/data/local/reliance-1m/preview?rows=800&position=tail&persist_snapshot=false")["data"]["series"]["bars"][-375:]
bars=[dict(date=datetime.fromtimestamp(b['timestamp_ns']/1e9,timezone(timedelta(hours=5.5))).strftime('%Y-%m-%d %H:%M'),**{k:b[k] for k in ['open','high','low','close','volume']}) for b in src]

import stock_chart_engine as eng
import inspect
mod=eng._vendor_module("si_")
frame=eng._bars_to_frame(bars)[0]
sys.path.extend(['D:/Projects/test1/test in claud/pyti','D:/Projects/test1/test in claud/ta-py','D:/Projects/test1/opensource_indicators/py-market-profile/src'])
import pandas as pd
prev=read("http://127.0.0.1:8017/api/v1/behavior/data/local/reliance-1m/preview?rows=800&position=tail&persist_snapshot=false")["data"]["series"]["bars"][-750:-375]
before=[dict(date=datetime.fromtimestamp(b['timestamp_ns']/1e9,timezone(timedelta(hours=5.5))).strftime('%Y-%m-%d %H:%M'),**{k:b[k] for k in ['open','high','low','close','volume']}) for b in prev]
today=frame
both=eng._bars_to_frame(before+bars)[0]

pta=eng._vendor_module("pta_")
registry=pta._reg()
from collections import Counter
from datetime import timedelta
def calculate_probe(rows):
 frame=eng._bars_to_frame(rows)[0]
 report={}
 for key in ('si_zz_swing','si_harmonic','si_har_zz','si_three_inside_filtered','pta_entropy','pta_drawdown'):
  errors=[]
  def guard(f,event,arg):
   if event=="call":
    f.f_trace_lines=False
    return guard if any(name in f.f_code.co_filename for name in ['self_indc.py','pta_signals.py','pta_signal_markers.py','harmonic_patterns.py','zigzag_swing.py','three_inside']) else None
   if event=='exception' and not isinstance(arg[1],(StopIteration,GeneratorExit)):
    errors.append([f.f_code.co_name,f.f_lineno,str(arg[1])[:90]])
   return guard
  sys.settrace(guard)
  try:out=eng._calculate_vendor(key,frame,{})
  finally:sys.settrace(None)
  report[key]={"markers":len(out),"errors":errors[:5],"lastDay":sum(x["time"][:10]==rows[-1]["date"][:10] for x in out)}
 return report
result={'RELIANCE_1m':calculate_probe(bars),'RELIANCE_750':calculate_probe(before+bars)}
print(result,flush=True)
# Independent historical positive control. Not passed to ORB.
infy=read(origin+"/api/stock/INFY/base?interval=5m")["data"]
result["independent_INFY_5m"]=calculate_probe(infy)
print(result["independent_INFY_5m"])
Path("../integration-runtime/repair-six.json").write_text(json.dumps(result,indent=2))

