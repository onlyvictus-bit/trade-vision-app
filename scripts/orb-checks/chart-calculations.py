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
src=read("http://127.0.0.1:8017/api/v1/behavior/data/local/reliance-1m/preview?rows=800&position=tail&persist_snapshot=false")["data"]["series"]["bars"][-750:]
bars=[dict(date=datetime.fromtimestamp(b['timestamp_ns']/1e9,timezone(timedelta(hours=5.5))).strftime('%Y-%m-%d %H:%M'),**{k:b[k] for k in ['open','high','low','close','volume']}) for b in src]
previous,bars=bars[:-375],bars[-375:]
keys=[r['id'] for r in read(origin+'/orb/menu')['items'] if r['id'] not in ('si_pta_cdl','si_flowscope')]
req=Request(origin+'/orb/calculate',json.dumps(dict(request=1,params={},previous=previous,interval='1m',bars=bars,keys=keys)).encode(),headers={'Origin':origin,'Content-Type':'application/json'})
r=read(req)
assert r['length']==len(bars)==375 and r['last']==bars[-1]['date']
s=r['statuses']
for k,v in [('ma',['ma5','ma20','ma60']),('trf',['trf1','trf2','trf_signals'])]:
    states=[s.pop(n) for n in v]
    s[k]='AVAILABLE' if all(st=='AVAILABLE' for st in states[:2]) else str(states)
assert set(keys)==set(s)
print(r['last'],len(s),Counter(s.values()),{k:v for k,v in s.items() if v!='AVAILABLE'})
Path('../integration-runtime/chart-calculations.json').write_text(json.dumps(dict(last=r["last"],statuses=s),indent=2))

