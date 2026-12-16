#!/usr/bin/env python3
"""Build the evidence-led ORB prototype-to-application feature registry.

This is deliberately a bounded inventory: it describes the approved ORB desk
prototype and the focused paper-guidance/timing contracts.  It is not a claim
that every repository feature has been reviewed, wired, or runtime tested.
Run from the repository root: ``python scripts/orb_registry.py``.
"""
from __future__ import annotations

import csv
import functools
import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "fable" / "orb-integration"
DESK = ROOT.parent / "desk" / "src"

REQUIRED_KEYS = (
    "feature_id parent_id feature_name purpose requirement_ids overview_responsibility_ids "
    "document_group_ids required_or_optional approved_scope frontend_component frontend_path "
    "frontend_symbol frontend_event frontend_status api_client_path api_client_function "
    "http_method api_route request_model request_fields response_model response_fields units "
    "formatting data_transformation backend_path backend_symbol backend_service backend_engine "
    "backend_status data_status capability_status data_source data_freshness_rule storage_owner permission_requirement "
    "connection_status dependency_ids dependency_paths dependency_hashes acceptance_criteria "
    "verification_status verification_method test_paths test_names test_results runtime_observation "
    "evidence_paths last_verified_at verified_revision working_tree_identity completed_work "
    "missing_work blocker blocker_category next_action estimated_scope risk_level overall_status status_reason"
).split()

PANEL_SOURCE = {
    "D01": ("Trading desk", "apps/web/src/components/orb-design/desk-strip.tsx", "DeskStrip"),
    "D02": ("Candidate shortlist", "apps/web/src/components/orb-design/decision-zone.tsx", "Shortlist"),
    "D03": ("Price & ORB lifecycle", "apps/web/src/components/orb-design/decision-zone.tsx", "ChartPanel; PriceChart"),
    "D04": ("D6 guidance (AFRE arbiter)", "apps/web/src/components/orb-design/decision-zone.tsx", "D6Card"),
    "D05": ("Trader decision brief", "apps/web/src/components/orb-design/decision-zone.tsx", "TraderBrief"),
    "D06": ("Portfolio governor", "apps/web/src/components/orb-design/decision-zone.tsx", "RiskGuardPanel"),
    "D07": ("Simulated risk panel", "apps/web/src/components/orb-design/decision-zone.tsx", "RiskGuardPanel"),
    "D08": ("Order path guard", "apps/web/src/components/orb-design/decision-zone.tsx", "RiskGuardPanel"),
    "C01": ("Instrument, contract & session identity", "apps/web/src/components/orb-design/context-zone.tsx", "IdentityStrip"),
    "C02": ("Previous completed session", "apps/web/src/components/orb-design/context-zone.tsx", "PrevSession"),
    "C03": ("Canonical context matrix", "apps/web/src/components/orb-design/context-zone.tsx", "ContextMatrix"),
    "C04": ("Events & derivatives intelligence", "apps/web/src/components/orb-design/context-zone.tsx", "Derivatives"),
    "C05": ("Hypothesis & observation board", "apps/web/src/components/orb-design/context-zone.tsx", "HypothesisBoard"),
    "C06": ("MarketDNA fusion", "apps/web/src/components/orb-design/context-zone.tsx", "MarketDnaPanel"),
    "R01": ("Timing & confirmation research lab", "apps/web/src/components/orb-design/research-zone.tsx", "TimingLab"),
    "R02": ("Adaptive ORB — 18 named assessments", "apps/web/src/components/orb-design/research-zone.tsx", "VariantLibrary"),
    "R03": ("Archived decision-rule registry", "apps/web/src/components/orb-design/research-zone.tsx", "VariantLibrary"),
    "R04": ("Saved runs, export & failed ideas", "apps/web/src/components/orb-design/research-zone.tsx", "VariantLibrary"),
    "R05": ("Frozen playbook & parameters", "apps/web/src/components/orb-design/research-zone.tsx", "PlaybookPanel"),
    "R06": ("Discovery & proof", "apps/web/src/components/orb-design/research-zone.tsx", "ProofPanel"),
    "R07": ("Historical analogs & memory", "apps/web/src/components/orb-design/research-zone.tsx", "AnalogsPanel"),
    "R08": ("Advisors (review evidence)", "apps/web/src/components/orb-design/research-zone.tsx", "AdvisorsMlPanel"),
    "R09": ("Optional calibrated ML", "apps/web/src/components/orb-design/research-zone.tsx", "AdvisorsMlPanel"),
    "R10": ("Kronos forecast engine", "apps/web/src/components/orb-design/research-zone.tsx", "KronosPanel"),
    "R11": ("Twin machine arbiter", "apps/web/src/components/orb-design/research-zone.tsx", "TwinPanel"),
    "R12": ("Indicator reliability & cache", "apps/web/src/components/orb-design/research-zone.tsx", "IndicatorReliabilityPanel"),
    "V01": ("Paper trading workbench", "apps/web/src/components/orb-design/review-zone.tsx", "PaperLifecycle"),
    "V02": ("Replay", "apps/web/src/components/orb-design/review-zone.tsx", "ReplayPanel"),
    "V03": ("Source health & lineage", "apps/web/src/components/orb-design/review-zone.tsx", "SourceHealth"),
    "V04": ("Seeded replay evidence & registries", "apps/web/src/components/orb-design/review-zone.tsx", "ReplayEvidence"),
    "V05": ("AI credential vault", "apps/web/src/components/orb-design/review-zone.tsx", "SystemPanels"),
    "V06": ("Persistent storage, observability & audit chain", "apps/web/src/components/orb-design/review-zone.tsx", "SystemPanels"),
    "V07": ("Knowledge graph", "apps/web/src/components/orb-design/review-zone.tsx", "SystemPanels"),
    "V08": ("Capability manifest", "apps/web/src/components/orb-design/review-zone.tsx", "SystemPanels"),
    "V09": ("System verification & audit", "apps/web/src/components/orb-design/review-zone.tsx", "AuditPanel"),
    "V10": ("15-stage capability explorer", "apps/web/src/components/orb-design/review-zone.tsx", "BuildExplorer"),
    "V11": ("Repo workspace parity map", "apps/web/src/components/orb-design/review-zone.tsx", "ParityMap"),
}

# Controls/fields deliberately inventory source occurrences.  They are not a
# statement that every leaf is a reviewed business rule.  The chart has 20
# leaves because its visual decision surface has unusually many controls and
# annotations which otherwise disappear in heading-only inventories.
LEAVES = {
    "D01": ["symbol selector", "session date selector", "candle-length selector", "opening-range-window selector", "paper mode badge", "replay reservation badge"],
    "D02": ["candidate search", "candidate row selection", "reason chips", "candidate ranking", "TrendForge adapter placeholder"],
    "D03": ["one-minute candles", "opening-range high", "opening-range low", "opening-range midpoint", "ORB window shading", "decision-time marker", "current-price marker", "previous-close marker", "prior-session high", "prior-session low", "entry overlay toggle", "stop overlay toggle", "target overlay toggle", "volume overlay toggle", "event marker", "crosshair/inspect affordance", "chart range legend", "price-axis labels", "time-axis labels", "chart unavailable state"],
    "D04": ["guidance band", "reason for", "reason against", "blockers", "warnings", "entry-plan levels", "evidence votes", "engine receipts", "paper-ticket eligibility", "open confirmation action"],
    "D05": ["decision cell", "plan-levels cell", "memory cell", "advisor cell", "safety cell"],
    "D06": ["exposure ceiling", "session allowance", "duplicate guard", "governor blocker"],
    "D07": ["risk amount", "quantity", "entry", "stop", "target", "reward-risk display", "simulation disclaimer"],
    "D08": ["paper-only boundary", "explicit-human-confirmation", "ticket-state guard", "duplicate-prevention", "live-order prohibition"],
    "C01": ["instrument type", "exchange", "currency", "timezone", "session timeline", "contract identity"],
    "C02": ["prior OHLC candle", "prior range", "prior close relation", "pattern inspector", "completed-session caveat"],
    "C03": ["trend context", "volatility context", "liquidity context", "gap context", "indicator catalog", "missing-input display"],
    "C04": ["derivatives scope tabs", "OI positioning", "implied volatility", "event calendar", "provider limitation", "unavailable state"],
    "C05": ["long thesis", "short thesis", "net expectation", "path sketch", "observation windows", "argument graph"],
    "C06": ["fusion score", "calibrated probability", "microstructure input", "input-absent reason", "mock badge"],
    "R01": ["OR duration", "confirmation timeframe", "evaluation timeframe", "submit research job", "job details", "run status", "export disabled state"],
    "R02": ["assessment catalogue", "assessment state", "missing-input list", "paper eligibility", "adaptive-policy boundary"],
    "R03": ["rule search", "rule taxonomy", "archived threshold", "active-state warning", "failure taxonomy"],
    "R04": ["saved-run list", "run parameters", "negative findings", "reopen run", "export artifact"],
    "R05": ["playbook identity", "frozen parameters", "validity lifecycle", "invalidation reason", "playbook proof"],
    "R06": ["fold evidence", "trade inspection", "proof state", "sample caveat", "research-only boundary"],
    "R07": ["analog search", "comparable situations", "failure cases", "memory summary"],
    "R08": ["advisor identity", "review evidence", "mock-output warning", "vote limitation"],
    "R09": ["event definition", "horizon", "calibration status", "governance state"],
    "R10": ["forecast prior", "point-in-time candles", "research-only constraint", "unavailable state"],
    "R11": ["arbiter decision", "inputs", "no-trade protection", "risk-override prohibition"],
    "R12": ["indicator status", "cache status", "freshness", "source limitation"],
    "V01": ["ticket list", "ticket selection", "approve simulated record", "modify request", "reject request", "timeframe filter", "direction filter", "outcome observation", "audit trail"],
    "V02": ["play", "pause", "step closed candle", "seek time", "speed selector", "decision clock"],
    "V03": ["provider list", "freshness meter", "point-in-time state", "downstream descendants", "source-failure state"],
    "V04": ["replay seed", "scenario registry", "determinism check", "evidence guide", "start replay disabled state"],
    "V05": ["provider display contract", "no-key-entry safeguard", "no-secret-display safeguard", "no-request safeguard"],
    "V06": ["workspace counters", "response latency", "audit-chain state", "storage health", "chain detail"],
    "V07": ["domain nodes", "file counts", "offline graph", "codebase-navigation caveat"],
    "V08": ["capability row", "status", "UI module mapping", "manifest source"],
    "V09": ["branch identity", "manifest identity", "test evidence", "blockers", "audit limitation"],
    "V10": ["BUILD-0..14 strip", "stage inspector", "system dependency graph", "graph node", "graph edge", "source freshness"],
    "V11": ["workspace list", "workspace mapping", "reference revision", "parity caveat"],
}

ROUTES = {
    "D03": ("behaviorImportLocalReliancePreview", "GET", "/api/v1/behavior/data/local/reliance-1m/preview", "query: rows, position, persist_snapshot", "BehaviorOhlcvImportResult", "apps/api/app/main.py", "behavior_local_reliance_1m_preview"),
    "D04": ("paperGuidanceRun", "POST", "/api/v1/paper-guidance/run", "PaperGuidanceRequest", "PaperTradeGuidance", "apps/api/app/main.py", "paper_guidance_run"),
    "R01": ("orbTimingSubmit", "POST", "/api/v1/orb/timing-research", "OrbTimingResearchRequest", "OrbTimingResearchJob", "apps/api/app/main.py", "orb_timing_research_submit"),
    "V01": ("paperGuidanceRecordSimulated", "POST", "/api/v1/paper-guidance/record-simulated", "SimulatedPaperRecordApprovalRequest", "SimulatedPaperTradeRecord", "apps/api/app/main.py", "paper_guidance_record_simulated"),
    "V06": ("paperGuidanceStorageMonitor", "GET", "/api/v1/paper-guidance/storage-monitor", "None", "PaperGuidanceStorageMonitor", "apps/api/app/main.py", "paper_guidance_storage_monitor"),
}

# Focused parse of routes already exposed by the API client. Classification is
# intentionally about present usage, not a claim that a route works at runtime.
ROUTE_CATALOG = [
    ("D03", "behaviorImportLocalReliancePreview", "GET", "/api/v1/behavior/data/local/reliance-1m/preview", "behavior_local_reliance_1m_preview", "existing_screen", "RELIANCE-specific local import; not a general selector"),
    ("D04", "paperGuidanceRun", "POST", "/api/v1/paper-guidance/run", "paper_guidance_run", "existing_screen", "MOCK/simulated guidance only"),
    ("V01", "paperGuidanceOrbTickets", "GET", "/api/v1/paper-guidance/orb-tickets", "paper_guidance_orb_tickets", "existing_screen", "ticket list; no public expiry field confirmed"),
    ("V01", "paperGuidanceRecordSimulated", "POST", "/api/v1/paper-guidance/record-simulated", "paper_guidance_record_simulated", "existing_screen", "explicit approval and eligible server ticket required"),
    ("V01", "paperGuidancePaperRecords", "GET", "/api/v1/paper-guidance/paper-records", "paper_guidance_paper_records", "existing_screen", "simulated records only"),
    ("V01", "paperGuidanceObserveSimulated", "POST", "/api/v1/paper-guidance/paper-records/observe", "paper_guidance_observe_simulated_lifecycle", "existing_screen", "explicit paper lifecycle observation"),
    ("V01", "paperGuidancePaperOutcomes", "GET", "/api/v1/paper-guidance/paper-outcomes", "paper_guidance_paper_outcomes", "existing_screen", "simulated outcome history"),
    ("V01", "paperGuidanceOrbReliability", "GET", "/api/v1/paper-guidance/orb-reliability/{playbook_id}", "paper_guidance_orb_reliability", "existing_screen", "paper reliability report"),
    ("V06", "paperGuidanceStorageMonitor", "GET", "/api/v1/paper-guidance/storage-monitor", "paper_guidance_storage_monitor", "existing_screen", "simulated-ledger storage monitor"),
    ("R01", "orbTimingSubmit", "POST", "/api/v1/orb/timing-research", "orb_timing_research_submit", "research", "background research job; MOCK capability"),
    ("R01", "orbTimingJob", "GET", "/api/v1/orb/timing-research/jobs/{job_id}", "orb_timing_research_status", "research", "job status"),
    ("R04", "orbTimingRuns", "GET", "/api/v1/orb/timing-research/runs", "orb_timing_research_runs", "research", "saved research runs"),
    ("R04", "orbTimingExportUrl", "GET", "/api/v1/orb/timing-research/runs/{run_id}/export.csv", "orb_timing_research_export", "research", "download URL construction in client"),
]

REQUEST_FIELDS = ["symbol", "timeframe", "series", "decision_time_ns", "direction", "higher_timeframe_series", "required_higher_timeframes", "indicator_ids", "paper_account_id", "include_kronos", "include_orb_playbook", "historical_match_count", "timezone_offset_minutes"]
RESPONSE_FIELDS = ["guidance_id", "symbol", "timeframe", "decision_time", "snapshot_hash", "final_band", "confidence_cap", "next_action", "blockers", "warnings", "reason_for", "reason_against", "entry_plan", "evidence_votes", "engine_receipts", "orb_ticket", "data_quality", "point_in_time"]

def relative(path: Path) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return path.as_posix()

def sha256_for(rel: str) -> str:
    path = ROOT / rel
    if not path.is_file():
        return "MISSING"
    return hashlib.sha256(path.read_bytes()).hexdigest()

@functools.lru_cache(maxsize=1)
def revision() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    except (OSError, subprocess.CalledProcessError):
        return "UNKNOWN"

@functools.lru_cache(maxsize=1)
def worktree() -> str:
    try:
        value = subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip()
        return "dirty" if value else "clean"
    except (OSError, subprocess.CalledProcessError):
        return "UNKNOWN"

def base_row(feature_id: str, parent_id: str | None, name: str, source: tuple[str, str, str], leaf: str | None = None) -> dict[str, Any]:
    title, desk_rel, symbol = source
    frontend_path = desk_rel if (ROOT / desk_rel).is_file() else "Unknown"
    repo_dependency = "apps/web/src/api/client.ts"
    route = ROUTES.get(feature_id)
    api_function, method, api_route, request_model, response_model, backend_path, backend_symbol = route or ("Unknown", "Unknown", "Unknown", "Unknown", "Unknown", "Unknown", "Unknown")
    known_backend = feature_id in ROUTES
    return {
        "feature_id": feature_id if leaf is None else f"{feature_id}.{leaf}",
        "parent_id": parent_id,
        "feature_name": name if leaf is None else leaf.replace("-", " ").title(),
        "purpose": (f"Top-level prototype panel: {title}." if leaf is None else f"Extracted prototype control/responsibility within {title}; business meaning needs panel-level review."),
        "requirement_ids": ["ORB-16-REQUIREMENTS"],
        "overview_responsibility_ids": [feature_id],
        "document_group_ids": ["ORB_DOCUMENT_INDEX"],
        "required_or_optional": "required" if feature_id in {"D01", "D02", "D03", "D04", "D05", "D08", "V01"} else "optional_or_research",
        "approved_scope": "local paper-trading integration; no live order capability",
        "frontend_component": "orb-design sample (frontend source present; data connection assessed separately)",
        "frontend_path": frontend_path,
        "frontend_symbol": symbol,
        "frontend_event": "Unknown" if leaf is None else "source-extracted control; handler review pending",
        "frontend_status": "SAMPLE_FRONTEND_PRESENT" if frontend_path != "Unknown" else "UNKNOWN",
        "api_client_path": repo_dependency,
        "api_client_function": api_function,
        "http_method": method,
        "api_route": api_route,
        "request_model": request_model,
        "request_fields": REQUEST_FIELDS if feature_id == "D04" else [],
        "response_model": response_model,
        "response_fields": RESPONSE_FIELDS if feature_id == "D04" else [],
        "units": "price: instrument currency; timestamps: timezone-aware; quantities: units (when supplied)",
        "formatting": "Unknown until integrated component applies the API contract",
        "data_transformation": "prototype fixtures only; integration transformation not yet verified",
        "backend_path": backend_path,
        "backend_symbol": backend_symbol,
        "backend_service": "paper-guidance/timing" if known_backend else "Unknown",
        "backend_engine": "MOCK/simulated where documented; never live execution",
        "backend_status": "ROUTE_LOCATED" if known_backend else "UNKNOWN",
        "data_status": "FIXTURE_ONLY" if not known_backend else "RUNTIME_FRESHNESS_UNVERIFIED",
        "capability_status": "MOCK_OR_SIMULATED" if known_backend else "UNKNOWN",
        "data_source": "prototype deterministic fixtures" if not known_backend else "backend contract; runtime source freshness unverified",
        "data_freshness_rule": "Unknown; do not infer a live freshness guarantee",
        "storage_owner": "backend simulated paper ledger" if feature_id in {"V01", "V06"} else "Unknown",
        "permission_requirement": "explicit human confirmation for simulated record" if feature_id in {"D04", "D08", "V01"} else "none identified",
        "connection_status": "NOT_CONNECTED" if known_backend else "UNKNOWN",
        "dependency_ids": [feature_id] if leaf else [f"{feature_id}.{index:02d}" for index in range(1, len(LEAVES[feature_id]) + 1)],
        "dependency_paths": [frontend_path, repo_dependency, backend_path] if known_backend else [frontend_path, repo_dependency],
        "dependency_hashes": {},
        "acceptance_criteria": ["shows an explicit unavailable/loading/error state", "does not imply live broker execution"],
        "verification_status": "UNVERIFIED",
        "verification_method": "registry-generation source inventory only",
        "test_paths": [],
        "test_names": [],
        "test_results": "No fresh test result recorded by this registry generation.",
        "runtime_observation": "UNVERIFIED",
        "evidence_paths": ["docs/fable/orb-integration/ORB_FEATURE_REGISTRY.json"],
        "last_verified_at": None,
        "verified_revision": revision(),
        "working_tree_identity": worktree(),
        "completed_work": "Prototype source occurrence recorded." if frontend_path != "Unknown" else "No completed work evidenced.",
        "missing_work": "Application wiring, contract transformation, runtime state handling, and focused verification.",
        "blocker": "Prototype is not yet an observed application-to-backend connection." if known_backend else "No focused backend mapping has been reviewed.",
        "blocker_category": "connection" if known_backend else "unknown_mapping",
        "next_action": "Wire only after exact contract and state transitions are tested; preserve paper-only fail-closed behavior.",
        "estimated_scope": "bounded integration" if known_backend else "research/decision needed",
        "risk_level": "high" if feature_id in {"D04", "D06", "D07", "D08", "V01"} else "medium",
        "overall_status": "RED" if known_backend else "GREY",
        "status_reason": "Known server capability is proven disconnected from this prototype." if known_backend else "No evidence sufficient to classify a connection or capability.",
        "inventory_kind": "reviewed_panel" if leaf is None else "extracted_control_not_independent_business_review",
    }

def decorate_hashes(rows: list[dict[str, Any]]) -> None:
    for row in rows:
        hashes: dict[str, str] = {}
        for path in row["dependency_paths"]:
            if path != "Unknown":
                hashes[path] = sha256_for(path)
        row["dependency_hashes"] = hashes

def markdown(rows: list[dict[str, Any]]) -> str:
    parents = [row for row in rows if row["parent_id"] is None]
    lines = ["# ORB integration feature registry", "", "Generated by `scripts/orb_registry.py`. This is a bounded prototype/contract inventory, not full-repository verification.", "", "| ID | Panel | Frontend | Backend | Connection | Verification |", "| --- | --- | --- | --- | --- | --- |"]
    for row in parents:
        lines.append(f"| {row['feature_id']} | {row['feature_name']} | {row['frontend_status']} | {row['backend_status']} | {row['connection_status']} | {row['verification_status']} |")
    lines += ["", "## Status rules", "", "`RED` means a missing binding or a failed test. See connection and verification separately. `GREY` means unknown. Green applies to the declared scope only. Amber includes pending verification or partial connections. Leaf rows are source-extracted controls, not automatically reviewed business functions.", ""]
    lines += ["## D03 Order Flow · local simulation", ""]
    lines += [f"- {r['feature_id']} {r['feature_name']} — {r['purpose']} ({r['connection_status']})"
              for r in rows if r['feature_id'].startswith("D03.OF")]
    lines += ["", "## Dhan market data · local verification", ""]
    lines += [f"- {r['feature_id']} {r['feature_name']} — {r['api_route']} ({r['overall_status']})" for r in rows if ".DH" in r["feature_id"]]
    return "\n".join(lines)

def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    import orb_status
    orb_status.extend(LEAVES)
    rows: list[dict[str, Any]] = []
    for panel_id, source in PANEL_SOURCE.items():
        rows.append(base_row(panel_id, None, source[0], source))
        for index, label in enumerate(LEAVES[panel_id], 1):
            leaf = base_row(panel_id, panel_id, source[0], source, f"{index:02d}")
            leaf["feature_name"] = label
            leaf["purpose"] = f"Prototype-extracted control/responsibility: {label}. It has not by itself received a complete business-function review."
            rows.append(leaf)
    orb_status.apply(rows,revision())
    doc = {
        "schema_version": "1.0.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "generated_by": "scripts/orb_registry.py",
        "scope": "37 panels plus bounded function inventory. See ORB_SOURCE_OCCURRENCES.json for the separate source index.",
        "limits": ["Only the named narrow checks have retained observations.", "No live broker capability is in scope.", "Leaf controls are extracted inventory, not equivalent to reviewed business functions.", "CSV source references outside this repository remain source-input identifiers, not requirements."],
        "required_keys": REQUIRED_KEYS,
        "source_index": [{k:o[k] for k in ("occurrence_id","relative_path","function_name","panel_ids","line","element","field_or_event","kind")} for o in json.loads((OUT/"ORB_SOURCE_OCCURRENCES.json").read_text(encoding="utf8"))["occurrences"]],
        "features": rows,
    }
    coverage=OUT/"connection-followup"/"COVERAGE.json"
    if coverage.exists():doc["checkpoint"]=json.loads(coverage.read_text(encoding="utf8")).get("checkpoint")
    (OUT / "ORB_FEATURE_REGISTRY.json").write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
    (OUT / "ORB_FEATURE_REGISTRY.md").write_text(markdown(rows), encoding="utf-8")
    print(f"Generated {len(rows)} registry rows ({len(PANEL_SOURCE)} panels) in {relative(OUT)}")

if __name__ == "__main__":
    main()
