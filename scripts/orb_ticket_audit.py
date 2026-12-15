"""Add scoped review receipts after the historical ORB investigation."""
from orb_status import sha, UI

REVIEW = "/api/v1/paper-guidance/orb-tickets/review"
BOOKS = "/api/v1/orb/playbooks"


def apply_reviews(rows, catalog, contracts, result, revision):
    evidence = result.get("ticket_review")
    if not evidence:
        return
    for route in catalog:
        key = route["api_route"]
        if key in contracts:
            route.update(contracts[key])
        if key in (BOOKS, REVIEW):
            route.update(api_client_function="reviewPaperTicket" if key == REVIEW else "orbPlaybooks",
                         connection_status="CONNECTED", scope="Local paper review",
                         evidence="Isolated browser and API tests in ORB_VERIFICATION_RESULTS.json / ticket_review")
    routes = {route["api_route"]:route for route in catalog}
    current = all(sha(path) == expected for path, expected in evidence["sources"].items())
    for row in rows:
        fid = row["feature_id"]
        if fid not in evidence["features"]:
            continue
        book = fid == "R05.04"
        action = evidence["features"][fid]
        route = routes[BOOKS if book else REVIEW]
        row.update(route)
        paths = list(evidence["sources"])
        message = ("Observed saved replacement ID, retirement time and reason after a second eligible playbook."
                   if book else action + " persisted after reload. Recording blocked and duplicate retry recovered.")
        row.update(frontend_path=UI+"OrbDesk.tsx", frontend_symbol="OrbDesk" if book else "saveReview",
                   frontend_component="OrbDesk", frontend_status="IMPLEMENTED", frontend_event=action,
                   backend_status="COMPLETE_IN_TESTED_SCOPE", backend_engine=route["backend_service"],
                   api_client_path="apps/web/src/api/client.ts", connection_status="CONNECTED",
                   response_fields=["status","retirement_reason","retired_at","replaced_by"] if book else
                       ["guidance_id","source_snapshot_hash","deterministic_hash","can_record_paper",
                        "review.decision","review.reason","review.reviewed_by","review.reviewed_at"],
                   verification_status="VERIFIED" if current else "STALE",
                   overall_status="GREEN" if current else "AMBER", test_results="PASS" if current else "STALE",
                   data_source="Local MOCK API", data_status="SCOPED_OBSERVATION", capability_status="MOCK",
                   data_transformation="Read retired history with include_retired=true" if book else "Review the exact server ticket and refresh the ledger",
                   permission_requirement="Historical read only" if book else "Fresh eligible unrecorded ticket, explicit operator, reason and decision",
                   approved_scope="Isolated paper fixtures", status_reason=message if current else "Dependencies changed",
                   test_paths=[p for p in paths if "/tests/" in p or p.startswith("scripts/")],
                   test_names=["test_retirement_history" if book else "test_persisted_review","review.cjs"],
                   verification_method="Isolated API and browser checks", runtime_observation=message,
                   evidence_paths=["docs/fable/orb-integration/ORB_VERIFICATION_RESULTS.json"],
                   dependency_paths=paths, dependency_hashes={p:sha(p) for p in paths},
                   last_verified_at=evidence["observed_at"] if current else None,
                   verified_revision=evidence["revision"], working_tree_identity=evidence["identity"],
                   blocker="" if current else "Repeat changed checks", blocker_category="",
                   completed_work=message, missing_work="", next_action="Recheck on dependency change.")
