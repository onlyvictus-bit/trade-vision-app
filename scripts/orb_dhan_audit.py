"""Dhan data-only audit supplement. No account, recording or credential reads."""
from pathlib import Path
from collections import Counter
from orb_status import UI, API
from hashlib import sha256

BASE = "8880cb3eca1343a6932a34aea909dd997ac285b3"
RECEIPT = "docs/fable/orb-integration/DHAN_VERIFICATION.json"
TESTS = ["scripts/orb-checks/dhan-ui.cjs", "scripts/orb-checks/dhan-flow-model.mjs"] + [
    f"apps/api/tests/test_dhan_{x}.py" for x in ("service", "data", "feed", "socket")]
PATHS = [UI+x for x in ("OrbDesk.tsx","DhanPanel.tsx","DhanFlow.tsx","useDhan.ts","dhanFlowModel.ts","dhanPanel.css","dhanFlow.css","DeskChart.tsx","useOrbConnection.ts")] + [
    API+"dhan_"+x for x in ("data.py","service.py","feed.py","socket.cjs","vault.py")] + [
    "apps/web/src/App.tsx","apps/web/public/quantum-order-flow.html","scripts/orb-local/Start-Dhan.ps1","scripts/orb-local/Start-ORB.ps1"]
# Panel, UI component, action, visible function, request names, response names, provider implementation
SPEC = """D01|DhanSettings|status|Account and market health|{}|saved masked_id connected plan last_tick live feed_state|service.Desk.status
D01|DhanSettings|save|Validate and replace Windows credential|client_id token auto_renew|masked_id expires_at connected|vault.WindowsVault.write
D01|DhanSettings|test|Test connection and reconnect|{}|last_test plan connected|service.Desk._check
D01|DhanSettings|status|Token countdown and two-hour warning|{}|expires_at now|service.expiry
D01|DhanSettings|renew|Renew active web token|{}|expires_at connected notice|service.Desk._renew
D01|DhanSettings|auto|Opt in to last-hour renewal|enabled|auto_renew|service.Desk.maintain
D01|DhanSettings|disconnect|End active session and stop recording|{}|connected saved|service.Desk._disconnect
D01|DhanSettings|remove|Remove local credential after confirmation|{}|saved connected|vault.WindowsVault.remove
D08|DhanSettings|status|Real trading disabled|{}|trading_enabled|service.Desk.status
D02|DhanControls|history|Resolve NSE equity and security ID|symbol start end|instrument.symbol instrument.security_id instrument.tick_size|data.MarketData.resolve
D02|DhanControls|history|Load one-minute history by date|symbol start end|total bars received_at|data.MarketData.history
D02|DhanControls|start|Start full feed and local recording|symbol|instrument feed_state|feed.Feed.start
D02|DhanControls|stop|Stop shared feed|{}|instrument feed_state|feed.Feed.stop
D02|DhanControls|snapshot|Forming price and freshness|{}|status.live feed.forming feed.last_tick|feed.Feed.snapshot
D03|DhanChart|snapshot|Preview observed closed bars on Stock App|{}|feed.bars|feed.Feed._ingest
D03|DhanChart|history|History preview and indicator replay|symbol start end|bars|data.MarketData.history
D03|DhanControls|history|Pin closed candles for existing paper guidance|symbol start end|bars.time open high low close volume|data.MarketData.history
D03|DhanDepth|recordings|Load bounded depth replay|symbol|ticks|feed.Feed.recordings
D03|DhanFlow|snapshot|Observe five-level depth and heatmap|{}|feed.ticks.bids feed.ticks.asks|feed.decode_full_packet
D03|DhanFlow|snapshot|Estimated footprint, imbalance and delta|{}|feed.ticks.price feed.ticks.volume feed.ticks.quantity|feed.decode_full_packet
C04|DhanControls|expiries|Select an option expiry|symbol|expiries|data.MarketData.expiries
C04|DhanOptionsTable|options|View contract OI, IV, gamma and lot|symbol expiry|options.contracts options.spot|data.MarketData.options
C04|DhanOptionsTable|options|Estimated GEX by strike and selected expiry|symbol expiry|options.net_gex_estimate options.assumptions|data._gex
D03|DhanDepth|options|Selected-expiry GEX profile by receipt time|symbol expiry|options.contracts.gex_estimate received_at|data._gex"""


def extend_dhan(rows,catalog):
    template = next(x for x in rows if x["feature_id"]=="D03.01")
    counts = Counter()
    hashes = {p:sha256(Path(p).read_bytes().replace(b"\r\n",b"\n")).hexdigest() for p in PATHS}
    assert "MISSING" not in hashes.values()
    seen = set()
    for line in SPEC.splitlines():
        panel,component,action,name,inputs,outputs,source=line.split("|")
        counts[panel]+=1
        file,method=source.split(".",1)
        path=API+"dhan_"+file+".py"
        frontend=UI+("DhanFlow.tsx" if component=="DhanFlow" else "DhanPanel.tsx")
        blocked=panel=="D08"
        reason="Market data only. Order entry disabled." if blocked else "Local checks only. Live Dhan account and market data unverified."
        item={k:[] if isinstance(v,list) else "Not applicable" for k,v in template.items()}
        item.update(feature_id=f"{panel}.DH{counts[panel]:02}",parent_id=panel,feature_name=name,purpose=name,
            requirement_ids=["2","3","5","6","12","16"],inventory_kind="Dhan market data",approved_scope="Dhan phases 1–8",
            frontend_component=component,frontend_path=frontend,frontend_symbol=component,frontend_event=name,
            frontend_status="IMPLEMENTED",api_client_path=UI+"useDhan.ts",api_client_function="request / "+action,
            http_method="POST",api_route="http://127.0.0.1:8771/market/"+action,request_model="JSON",request_fields=inputs.split(),
            response_model="Market data JSON",response_fields=outputs.split(),units="Epoch seconds / INR / shares / IV percent",
            formatting="IST, masked identifiers",backend_path=API+"dhan_service.py",backend_symbol="Desk.execute",
            backend_service=method,service_sources=[path+"#"+method],backend_status="IMPLEMENTED",data_status="ACCOUNT_REQUIRED",
            data_source="Dhan v2 market data",data_freshness_rule="Trade age at most 15 s for Live. History and chain are snapshots.",
            storage_owner="Windows Credential Manager and local bounded depth file",permission_requirement="Local user and Dhan data plan for market access",
            capability_status="DATA_ONLY",connection_status="RESTRICTED" if blocked else "CONNECTED",
            verification_status="PARTIAL",overall_status="BLUE" if blocked else "AMBER",status_reason=reason,blocker=reason,
            blocker_category="Scope" if blocked else "Live verification",next_action="Keep disabled" if blocked else "Verify with an authorized Dhan account.",
            test_paths=TESTS,test_results="See scoped receipt",runtime_observation=reason,verification_method="Isolated fixtures and browser",
            evidence_paths=[RECEIPT],dependency_paths=PATHS,dependency_hashes=hashes,dependency_ids=[],
            verified_revision=BASE+" + local source hashes",working_tree_identity=hashes[frontend],
            last_verified_at=None,completed_work=name,missing_work=reason,acceptance_criteria=name+" with no order access or credential export",
            risk_level="Data only",estimated_scope="Local",queue="H" if blocked else "F")
        rows.append(item)
        if action not in seen:
            seen.add(action)
            fields="connection_status api_route http_method backend_path backend_symbol backend_service service_sources api_client_function request_model request_fields response_model response_fields".split()
            catalog.append(dict({k:item[k] for k in fields},scope="Local market companion",evidence=RECEIPT,
                handler_line=next(i for i,l in enumerate(Path(item["backend_path"]).read_text().splitlines(),1) if "def execute(" in l)))
        else:
            entry=next(r for r in catalog if r["api_route"]==item["api_route"])
            for key in ("response_fields","service_sources"):
                entry[key]=list(dict.fromkeys(entry[key]+item[key]))
