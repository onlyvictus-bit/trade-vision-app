# ORB connection and recovery report · 15 December 2026

Local checkout `work/trade-vision-integration` on main at `cc573c2321c538a2609aae21df5407d32e412abe` plus the uncommitted changes recorded here. Open [the desk](http://127.0.0.1:5197/#orb), select **Development / Audit**, then search for a function ID. The [sample](http://127.0.0.1:5197/orb-sample.html) remains a design reference. The active API is MOCK.

## What changed

| Measure | Result |
| --- | --- |
| Four requested routes | 4 connected and exercised from the browser |
| Focused API catalogue | 56 connected, 0 available disconnected, 1 restricted out of 57. Within the original 48, 47 connected and 1 restricted |
| Existing implementations reused | 14 backend handlers. 13 newly wired routes include the four requested plus nine others. The Twin handler already had a client and now supports the selected symbol here |
| Original unknowns | 68 investigated in seven batches. 27 connected, 20 local, 21 unresolved partial matches |
| Additional frontend mappings | 29 gained connected status. 23 new function bindings, 5 expanded bindings and 1 previously present analog search. See RECONCILIATION.json for the IDs |
| 251 functions | 14 verified in the tested scope, 165 connected with partial checks, 34 local UI, 24 disconnected, 14 restricted |
| Remaining uncertainty | 0 unclassified IDs. 21 partial matches still lack a usable contract, data, policy or proof. Backend completeness for 14 restricted rows remains unknown. No confirmed broken function in this inventory |
| Preservation | 37 topics, 251 function records, 2,426 source occurrences. Zero missing or duplicate IDs, lost connections or previously green functions downgraded |

**R06** submits historical discovery and retrieves progress and results. The browser observed 36 ranked combinations and 48 simulated trades and reopened the result after reload. Duplicate submissions reuse the same queued, running or completed job within one server process. Discovery state is in memory. A server restart may require resubmission. Proof returned 20 combinations and 40 folds. All 20 were blocked. A naturally passing proof remains untested. No promotion or order action was enabled.

**R01 and R04** reopen a saved Timing Lab run by its actual ID. Four populated rows matched the selected run. The browser rejected mismatched jobs, proof and runs, ignored a late proof, handled a missing result and retried. Invalid discovery, proof and timeframe returned 422. Unknown job returned 404. The reloaded local MOCK API on 8017 matched all 14 methods and paths and returned the same four timing rows through 5197. Discovery and proof writes used isolated storage.

**Original five disconnected controls** now include two working paths. D01.02 selects complete days in loaded data. Selecting 19 March 2026 excluded 20 March candles at the 15:30 IST cutoff. Older dates require more input. V02.05 controls seeded replay speed with pause and failure stops. The chart has a separate replay control. D03.29, V01.04 and V01.05 remain open.

## Test scope

117 focused Python tests passed with 0 final failures across research (36), paper and ledger (54), and chart (27). TypeScript and Vite passed. Browser checks covered guidance, CSV, cutoff, mismatches, request failures, saved records, outcomes, graph, hidden audit view, export, manual copy fallback and desktop/mobile layout. Each of seven sample instruments retained 37 topics. The audit and research checks detected no horizontal overflow at 320 px. Existing chart checks exercised 375 candles, a 126-entry menu, replay and MA5 at bar 150. This does not certify every indicator formula or all 251 functions.

The first lost-reply test used a populated test ledger. A fresh ledger verified one write without resubmission. A forecast request initially lacked snapshot identity. The corrected request returned a validated mock forecast. Eligibility tests used a synthetic eligible ticket and a real isolated paper ledger. Setup memory was empty. Twin uses an independent snapshot. Live feeds, real provider inference, natural eligibility and all per-field failure paths remain unverified. No external provider, broker, deployment, install, commit or push was required.

## Remaining work in priority order

1. **Three missing backend contracts** — define and implement server-validated paper ticket changes (V01.04), durable rejection (V01.05) and a saved playbook invalidation reason (R05.04). These need new workflow decisions.
2. **Account and market data** — obtain approved exposure, session budget and sizing rules (D06.01–02, D07.01), instrument identity and matched derivatives/calendar feeds (C01.06, C04.01–04), and a populated ranked candidate source (D02.04).
3. **Decision evidence** — require Classic retest markers, matched advisor evidence and previous-session patterns (D03.29, D05.04, C02.04). Define thesis outputs (C05.03–06), fusion, probability and input provenance (C06.01–02, C06.04), and forecast event and horizon (R09.01–02). Keep AFRE policy separate.
4. **Verification** — use populated archives, a naturally passing proof and eligible paper setup when available. Finish field-level acceptance and failure checks for partially verified functions. Keep promotion restricted. No exhaustive repository or live-readiness claim.

## Resume safely

Start with RECONCILIATION.json, COVERAGE.json and ORB_VERIFICATION_RESULTS.json under `connection_followup`. The seven batch files and DISCONNECTED.json are initial investigation records. The final per-ID findings in COVERAGE.json supersede their preliminary classifications. The historical top-level test count and time in the verification file refer to the earlier baseline. The prior indicator export is unchanged.

Use the existing local launcher in `scripts/orb-local` if the desk is offline. Keep local MOCK data separate from test stores. From the checkout run `python scripts/orb-checks/reconcile_connections.py` with the preview, API and sibling `work/integration-runtime` evidence available. It compares the original Git records with the current registry, crosswalk, dependency hashes, client calls, live registry, observed responses and test receipts. The check is pinned to this base. For a future revision, retain this checkpoint and establish the new baseline first.

After source edits, rerun the affected tests first. The isolated research launcher is `scripts/orb-checks/followup-server.py` with PYTHONPATH pointing to apps/api. The browser checks are followup-routes, followup-boundaries, followup-evidence, followup-speed and audit in that folder. Seeded speed uses the independent 8020 fixture. Rebuild changed source occurrences with `node scripts/orb_occurrences.cjs`. Use `python scripts/orb_connection_receipt.py` only with fresh matching receipts, then `python scripts/orb_registry.py`, rerun the browser audit and reconcile. Do not refresh hashes from stale test results.
