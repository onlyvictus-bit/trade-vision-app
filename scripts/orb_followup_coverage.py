"""Persist set-based coverage after each dependency batch. Run from repo root."""
from pathlib import Path
import json,hashlib,datetime
ROOT=Path(__file__).resolve().parents[1]
D=ROOT/"docs/fable/orb-integration/connection-followup"
def read(p):return json.loads(p.read_text(encoding="utf-8-sig"))
def run():
 b=read(D/"BASELINE.json");l=read(D/"COVERAGE.json")
 original=b["original_unknown_ids"]
 assert len(original)==len(set(original))==68
 old=l["rows"];seen={}
 candidates=sorted(D.glob("[AB]_BATCH_*.json"))+[p for p in [D/"A.json",D/"B.json"] if p.exists()]
 for p in candidates:
  data=read(p)
  for row in data.get("rows",[]):
   fid=row["feature_id"]
   assert fid in original,(p.name,fid)
   assert fid not in seen,("duplicate batch ID",fid)
   seen[fid]=old[fid] if old.get(fid,{}).get("verification_timestamp") and old[fid].get("original_name") and old[fid].get("registry_overrides") else {**old.get(fid,{}),**row}
 if l.get("checkpoint") and len(seen)==len(original):
  assert set(seen)==set(l["completed_ids"]) and not l["remaining_ids"]
  print(l["reconciliation"]);return
 for fid,row in seen.items():
  row["feature_id"]=fid
  row["original_status"]="GREY"
  inspected=row.get("files_inspected",[])
  sources={str(n).split("#")[0] for n in inspected if isinstance(n,str)}
  hashes={n:hashlib.sha256((ROOT/n).read_bytes()).hexdigest() for n in sources if (ROOT/n).is_file()}
  row.setdefault("source_hashes",hashes)
  row.setdefault("verification_timestamp",datetime.datetime.now(datetime.timezone.utc).isoformat())
  old[fid]=row
 completed=[fid for fid in original if fid in seen]
 remaining=[fid for fid in original if fid not in completed]
 assert set(completed).isdisjoint(remaining) and set(completed+remaining)==set(original)
 l.update(completed_ids=completed,remaining_ids=remaining,
  blocked_ids=[fid for fid in completed if old[fid].get("blocker")],
  reconciliation=dict(original=len(original),investigated=len(completed),remaining=len(remaining),missing=0,duplicates=0,unaccounted=0),
  next_action="Continue the first remaining ID: "+remaining[0] if remaining else "Reconcile per-function metadata with current code and runtime evidence.")
 (D/"COVERAGE.json").write_text(json.dumps(l,indent=2,ensure_ascii=False)+"\n",encoding="utf8")
 print(l["reconciliation"])
if __name__=="__main__":run()
