"""Apply individually retained follow-up findings before deriving audit totals."""
import json,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/"docs/fable/orb-integration/connection-followup"
def apply_followup(rows,catalog,revision):
 path=FOLDER/"COVERAGE.json"
 if not path.exists():return
 ledger=json.loads(path.read_text(encoding="utf-8-sig"))
 byid={r["feature_id"]:r for r in rows}
 updates=list(ledger["rows"].values())+ledger.get("additional_rows",[])
 for finding in updates:
  overrides=finding.get("registry_overrides")
  if not overrides:continue
  fid=finding["feature_id"]
  assert fid in byid,fid
  row=byid[fid]
  row.update(overrides)
  row["evidence_paths"]=list(dict.fromkeys(row["evidence_paths"]+["docs/fable/orb-integration/connection-followup/COVERAGE.json"]))
  sources=finding.get("source_hashes",{})
  row["dependency_paths"]=list(dict.fromkeys(row["dependency_paths"]+[n for n in sources if n.startswith(("apps/","scripts/"))]))
  row["dependency_hashes"]={n:hashlib.sha256((ROOT/n).read_bytes()).hexdigest() if (ROOT/n).is_file() else "MISSING" for n in row["dependency_paths"]}
  changed=[n for n,h in sources.items() if not (ROOT/n).is_file() or hashlib.sha256((ROOT/n).read_bytes()).hexdigest()!=h]
  if changed and row["connection_status"] in ("CONNECTED","LOCAL_UI"):
   row.update(verification_status="STALE",overall_status="AMBER",test_results="STALE",last_verified_at=None,
     status_reason="Follow-up source changed. Repeat the affected checks.",blocker=", ".join(changed))
  row["working_tree_identity"]=ledger.get("working_tree_identity","local follow-up on "+revision)
 routes=ledger.get("route_updates",[])
 for update in routes:
  matches=[r for r in catalog if r["api_route"]==update["api_route"]]
  if not matches:
   catalog.append(update)
  else:
   assert len(matches)==1,update["api_route"]
   if update["api_client_function"]=="orbTwin":update={**update,"api_client_function":"twinCurrent, orbTwin"}
   matches[0].update(update)
 for route in catalog:
  route["connection_status"]="RESTRICTED" if route["api_route"].endswith("/promote") else "NOT_CONNECTED" if route["api_client_function"]=="Unknown" else "CONNECTED"
