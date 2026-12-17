# Continue Trade Vision ORB locally · 14 December 2026

## Paper review update - 16 December 2026

Approved local work on 0546ea63. V01.04 requests modification and V01.05 rejects a proposal. Both require an operator and reason. Review closes the exact ticket and prevents recording. A fresh server proposal requires approval. R05.04 shows retirement time, replacement and reason for newly superseded playbooks. Older reasons remain unknown.

See ORB_VERIFICATION_RESULTS.json under ticket_review. 122 isolated tests passed with 12 warnings. TypeScript and Vite passed. Chrome verified both decisions after reload, zero simulated record writes and the saved retirement reason. Running MOCK schema and registry matched. 37 topics, 251 functions, 57 connected routes and one restricted promotion. Prior reports are historical.

Next, recheck affected evidence including the earlier 14 green functions and address the 21 disconnected items starting with account policy and matched data. Reproduce with scripts/orb-checks/review-server.py using PYTHONPATH apps/api, then review.cjs with the isolated fixture and audit.cjs against the running desk.


## Current local connection checkpoint · 15 December 2026

Main at `cc573c2321c538a2609aae21df5407d32e412abe` plus uncommitted local changes. The following older indicator and integration entries are historical. See [the recovery report](orb-integration/connection-followup/REPORT.md), [68-ID ledger](orb-integration/connection-followup/COVERAGE.json) and [independent reconciliation](orb-integration/connection-followup/RECONCILIATION.json).

Open http://127.0.0.1:5197/#orb in MOCK. The API on 8017 was reloaded with the discovery retry guard. The chart stays on 8766. The latest machine verification is under connection_followup in ORB_VERIFICATION_RESULTS.json. Run `python scripts/orb-checks/reconcile_connections.py` from this checkout with the saved sibling runtime evidence available. Preserve this base and the original indicator report. Follow the linked report for isolated test prerequisites and the rebuild order.

## Current indicator checkpoint - 15 December 2026

local uncommitted / 4140a9c25abc9ad0 on a447c1b9. Earlier checkpoints below are historical. Select 800 saved rows and run paper guidance for complete prior-session context when available. 126 unique entries after matching the duplicate RSI alias. Verified 119 nonempty chart payloads and 5 with no event on saved RELIANCE. All five showed markers on independent INFY history. Two disabled, TA-Lib missing and FlowScope blocked. FMFM300 skips early invalid zones until ATR exists. 46 computed, 3 no signal, 0 guidance errors. All 37 topics, browser audit, replay and 27 focused tests passed their scoped checks. See docs/fable/orb-integration/ORB_CHART_TESTS.json and outputs/indicators/REPORT.md. Restart via outputs/chart/Start-Chart.ps1. No live orders or installation. Five pattern tools display geometry only. No standalone ML scores or trading policy change.


## D03 chart update · 14 December 2026

This is the current chart checkpoint, local uncommitted / 8dbc21bbed2eb37f. Earlier sections below describe the previous version. The approved chart adapter reuses the installed Stock App HTML and calculations. The original App.tsx screen and all 37 topics remain. Only the D03 chart, replay invalidation and supporting files changed. The UI uses the selected closed bars and a validated frame bridge. Replay clears the current decision. A new run uses only complete bars at that cutoff. The original chart service was offline. Start the local adapter using outputs/chart/Start-Chart.ps1 from the project folder. Full recovery and rollback details are in outputs/chart/REPORT.md.

See docs/fable/orb-integration/ORB_CHART_TESTS.json and ORB_CHART_INDICATORS.csv. 110 original plus 17 registered-only entries. 105 selectable, 98 nonempty on this input, 7 empty and 22 disabled. Independent calculation accuracy remains unverified. The guidance si_fmfm300 failure remains open. No change to approval policy. Saved history, CSV, screen sizes, outage recovery, cursor cutoff, build, audit and isolated paper paths passed. The registry has 37 topics and 251 existing function records with chart controls and a separate per-ID catalog. Status counts now {'AMBER': 154, 'RED': 6, 'BLUE': 14, 'GREY': 68, 'GREEN': 9}. The menu manifest has a separate evidence hash. The local audit checks application and script paths only. No live orders or publication.


[Open the desk](http://127.0.0.1:5197/#orb) · [System dependency graph](http://127.0.0.1:5197/#orb/system-graph) · [Preserved interactive sample](http://127.0.0.1:5197/orb-sample.html)

The app is in work/trade-vision-integration under Documents/Codex/2026-12-13/continue-my-existing-trade-vision-project. The work is local and uncommitted on main a447c1b93181723daae2e9054dd5c69e9d31cb62. GitHub main matched the selected planning revision at the checkpoint. local uncommitted / 282f9b067da50288. No push, install, migration, account write, deployment, external AI or live order. Isolated tests used their own storage. The old checkout and design files are untouched.

Design identity — approved ORB-Desk.html, SHA-256 75feaab858772e52cef7cd3a5a3a4283a45aa8dc94777bf82d8eb3c2963c5da9. The matching editable source archive was used for the port. 60b3585d is an earlier document publication. 5472e5d and 7a15bfb refer to the historical overview and appendix respectively. No user review baseline assumed.

## Open and verify

1. With the local services stopped, use outputs/integration/Start-ORB.ps1 in the original workspace. Its running-service check passed. Cold launch via that script is unverified. It expects the pre-existing Python virtual environment, supplied local history, the current node_modules junction and compiled contracts. No package install is included.
2. In the desk choose RELIANCE, 5m and Run paper guidance. This historical sample ends on 20 March 2026. It returned WATCH and NO_PLAYBOOK. Choose 800 rows and run again for the prior completed session, CPR and VWAP. Use the context panel for out-of-scale numbers. The archive has no accepted saved TrendForge candidates. Candidate selection with populated data is pending.
3. Use the view menu to open Development or Audit. Search an ID, expand controls and open its details. The source index includes shared or unmapped occurrences. Copy AI task prepares text locally. Trading returns to the normal view. System dependency graph is a navigation diagram of intended relationships, not proof of service health.
4. Read docs/fable/ORB_INTEGRATION_PROGRESS.md and ORB_INTEGRATION_DECISIONS.md, then docs/fable/orb-integration/ORB_FEATURE_REGISTRY.json and ORB_VERIFICATION_RESULTS.json. ORB_CROSSWALK.csv links 110 earlier rows to this checkpoint. ORB_DEPENDENCY_MAP.json and the external ORB_CHANGE_MANIFEST.json identify affected files. Retain the approved boundaries. Evidence has limits for external modules, data files and local runtime changes.
5. Recheck git rev-parse HEAD and git status --short. Validate hashes before relying on saved checks. From the checkout, node scripts/orb_occurrences.cjs followed by python scripts/orb_registry.py rebuilds views from existing evidence. Never redate old test results to cover changed code. npm.cmd run build checks contracts and the frontend. With PYTHONPATH set to apps/api, isolated TRADEVISION_STATE_DB and TRADEVISION_PAPER_GUIDANCE_DATA_ROOT, use the existing Python environment to run pytest on apps/api/tests/test_orb*.py and test_paper_guidance*.py plus decision_spine/test_m3_1_indicator_pipeline.py. Expand the globs into individual files in PowerShell and use a fresh --basetemp under work/integration-runtime. The final 175 passed with 12 warnings, including dependency deprecation and vendor syntax warnings. Runtime tests depend on local data, Python packages, Chrome and Playwright. The isolated browser checks in scripts/orb-checks expect 5197. Launch fixture.py on 8020 for paper.cjs and lost.cjs with a fresh isolated process for each. Never point these fixtures at the real account. Browser scripts use ../integration-runtime and ../../outputs/integration for output. Do not copy runtime state to a delivery package.
6. The changes ZIP is a relative overlay for a clean copy of the pinned source. Compare the manifest before applying to avoid overwriting other work. It contains no DB, real local history, original private inputs, node_modules or server logs. Recovery on a different machine and full platform regression remain unverified. To roll back locally, return to the unchanged original checkout.

## Current scope

The three approved local milestones reached a working checkpoint. Nine functions have narrow green evidence. Eight are disconnected, one has a reproduced failure, 151 are partial, 68 lack a verified mapping and 14 remain restricted. No entire panel has full green evidence. See the progress file for exact IDs. The vendor failure does not affect the authority boundary. Three no-signal results are separate. The test-only eligible ticket is not evidence of a naturally eligible proposal.

## Recommended next task

Trace the non-finite si_fmfm300 output in the existing vendor adapter for the 800-row RELIANCE replay. Verify whether the invalid element is an expected warm-up gap or a calculation defect before changing any formula. Repeat the cold and warm indicator checks.

## D03 Order Flow supplement · 16 December 2026

Application 8f9a788d. Existing 37 topics and 251 functions retained. 73 additional D03 entries bring the function inventory to 324. The 307 standalone source entries include controls, outputs, functions, callbacks and event bindings. They are separate from business features.

Independent simulated ES session or validated local import. No Dhan, shared replay, price alignment, order authority or live inference. The embedded sandbox restricts JSON downloads. Earlier snapshots and tests remain historical. The 21 disconnected functions are separate.

- Screen in apps/web/public/quantum-order-flow.html
- Host and audit navigation in apps/web/src/components/orb-integration/OrbDesk.tsx, desk.css and registry.ts
- Inventory in docs/fable/orb-integration/ORB_ORDER_FLOW.json, ORB_SOURCE_OCCURRENCES.json and ORB_FEATURE_REGISTRY.json
- Source extraction in scripts/orb_flow_index.cjs and scripts/orb_occurrences.cjs
- Feature mapping in scripts/orb_flow_audit.py, scripts/orb_status.py and scripts/orb_registry.py
- Browser checks in scripts/orb-checks/order-flow.cjs
- Overview in tools/project-overview-v3/site/index.html
- Rebuild from the checkout using node scripts/orb_occurrences.cjs then python scripts/orb_registry.py. Preserve earlier receipts before regeneration.

Next checks include validating live depth availability, matching replay times and testing numerical accuracy on known recordings. Keep the demo out of ORB eligibility.

## Dhan data update · 16 December 2026

This supplement updates the earlier Dhan pending note for the connected ORB desk. The original demo and its evidence remain unchanged. Base 8880cb3e. All eight local phases approved. 37 topics, 324 earlier functions and 24 Dhan functions. Fourteen POST actions on the separate loopback service. Live account verification pending. Real trading disabled. See docs/fable/DHAN_INTEGRATION.md and docs/fable/orb-integration/DHAN_VERIFICATION.json.

Next check · Connect a permitted account locally, compare provider history with recorded bars, and verify feed staleness and expiry. Keep paper decisions isolated. Do not paste credentials into project records.

## ORB chart follow-up · base 4ba6f7ef

Open reminder [ORB-DESK-01](orb-integration/ORB_NEXT_ACTION.md#open--orb-desk-01--restore-the-compact-trading-desk-summary). Check the compact summary, independent range settings and 3m status before closing D01. The original design is preserved in orb-design/desk-strip.tsx. Use the main #orb route for Dhan and explicitly select ES demo only for simulation.

## Combined Order Flow · 17 December 2026

Resume from local 4ba6f7ef plus the working changes. Read orb-integration/DHAN_FLOW_CHECK.json and compare its hashes first. Use the existing services and open #orb, D03, Order Flow, Dhan depth. Verify the active contract and depth before switching. Check the market-hours task below in ORB_NEXT_ACTION.md. Use scripts/orb-checks/dhan-stream.cjs for controlled events. The read-only Dhan depth check records a specific after-hours, non-expiry case. No tokens or raw provider exports belong in the evidence.

## D03 candle estimates · 17 December 2026

Read orb-integration/DHAN_ESTIMATE_CHECK.json first for the five affected D03 IDs and 29 local file hashes. Keep the earlier flow receipt as a historical snapshot. From the repository root run node scripts/orb-checks/dhan-candle-estimate.mjs and node scripts/orb-checks/dhan-estimate-ui.cjs --fixture with the existing local ORB services and Playwright. The fixture intercepts Dhan requests and writes images with a fixture- prefix. Use the unflagged browser check only with connected data and a closed historical session without active depth. The saved connection had expired at the morning check. Resume the market-hours comparison after reconnection.

## D03 market-hours check · 17 December 2026

Read orb-integration/DHAN_LIVE_MARKET_CHECK.json. The active stock was restored to RELIANCE five levels. Reproduce with node scripts/orb-checks/dhan-live-read.cjs <unique-run-name> --capture on the existing connected D03 desk. Do not overwrite earlier outputs. The always-live assertion failed. Service restart and timing changes await approval.


## D03 research replay and live corrections | 17 December 2026

Open http://127.0.0.1:5197/?flow=archive&security=144253&day=2026-12-17#orb for the saved call. Reviewed private snapshot at 10:59:08 IST. Keep %LOCALAPPDATA%/TradeVision/DhanDepth including the before-live backup, rolling records, dhan_market_research and replay-snapshots. The offline export command python scripts/orb-local/replay_reader.py creates a new batch and updates the private index. No credentials are required for offline replay. Run node scripts/orb-checks/dhan-research.cjs with this local data for the recorded fixture check. Keep exports outside source control.

The running data service contains the initial daily recorder. Automatic review blocked a second restart, launching a second reader and switching back to cash. Last status was RELIANCE 29 Dec 1240 CALL with 20 levels, delayed trade, trading disabled. On the next permitted companion reload, verify archive-list and archive-read directly and confirm two fresh chain receipts including Greeks. Recheck the selected instrument first. The earlier stock restoration entry is historical.


## D03 automatic capture after restart | 17 December 2026

Supersedes the earlier reload block. Active recorder on port 8771 verified after restart. Keep this call selected. Use http://127.0.0.1:5197/?flow=live#orb for live data or http://127.0.0.1:5197/?flow=archive&security=144253&day=2026-12-17#orb for the recorded example. The latter reads the private archive on load. Use Load replay to include newer minutes. Replay never follows the live feed automatically. The timestamped Vite snapshot remains fallback only. Run scripts/orb-checks/dhan-automatic.cjs on the active call during market hours and dhan-research.cjs for this stored day. Read orb-integration/DHAN_AUTOMATIC_CHECK.json before rechecking.
