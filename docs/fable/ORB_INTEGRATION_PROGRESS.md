# Local ORB integration · 14 December 2026

## Paper review update - 16 December 2026

Approved local work on 0546ea63. V01.04 requests modification and V01.05 rejects a proposal. Both require an operator and reason. Review closes the exact ticket and prevents recording. A fresh server proposal requires approval. R05.04 shows retirement time, replacement and reason for newly superseded playbooks. Older reasons remain unknown.

See ORB_VERIFICATION_RESULTS.json under ticket_review. 122 isolated tests passed with 12 warnings. TypeScript and Vite passed. Chrome verified both decisions after reload, zero simulated record writes and the saved retirement reason. Running MOCK schema and registry matched. 37 topics, 251 functions, 57 connected routes and one restricted promotion. Prior reports are historical.

Next, recheck affected evidence including the earlier 14 green functions and address the 21 disconnected items starting with account policy and matched data. Reproduce with scripts/orb-checks/review-server.py using PYTHONPATH apps/api, then review.cjs with the isolated fixture and audit.cjs against the running desk.


## Current local connection checkpoint · 15 December 2026

Main at `cc573c2321c538a2609aae21df5407d32e412abe` plus uncommitted local changes. The following older indicator and integration entries are historical. See [the recovery report](orb-integration/connection-followup/REPORT.md), [68-ID ledger](orb-integration/connection-followup/COVERAGE.json) and [independent reconciliation](orb-integration/connection-followup/RECONCILIATION.json).

M1–M5 accounted for. Four requested routes exercised and 68 original unknowns investigated. 56 connected routes and one restricted. 37 topics and 251 functions retained. 14 scoped verified, 165 partially verified connections, 34 local, 24 disconnected and 14 restricted. 117 focused backend tests passed, plus frontend build and scoped browser checks. All 20 observed proof combinations were blocked.

## Current indicator checkpoint - 15 December 2026

local uncommitted / 4140a9c25abc9ad0 on a447c1b9. Earlier checkpoints below are historical. Select 800 saved rows and run paper guidance for complete prior-session context when available. 126 unique entries after matching the duplicate RSI alias. Verified 119 nonempty chart payloads and 5 with no event on saved RELIANCE. All five showed markers on independent INFY history. Two disabled, TA-Lib missing and FlowScope blocked. FMFM300 skips early invalid zones until ATR exists. 46 computed, 3 no signal, 0 guidance errors. All 37 topics, browser audit, replay and 27 focused tests passed their scoped checks. See docs/fable/orb-integration/ORB_CHART_TESTS.json and outputs/indicators/REPORT.md. Restart via outputs/chart/Start-Chart.ps1. No live orders or installation. Five pattern tools display geometry only. No standalone ML scores or trading policy change.


## D03 chart update · 14 December 2026

This is the current chart checkpoint, local uncommitted / 8dbc21bbed2eb37f. Earlier sections below describe the previous version. The approved chart adapter reuses the installed Stock App HTML and calculations. The original App.tsx screen and all 37 topics remain. Only the D03 chart, replay invalidation and supporting files changed. The UI uses the selected closed bars and a validated frame bridge. Replay clears the current decision. A new run uses only complete bars at that cutoff. The original chart service was offline. Start the local adapter using outputs/chart/Start-Chart.ps1 from the project folder. Full recovery and rollback details are in outputs/chart/REPORT.md.

See docs/fable/orb-integration/ORB_CHART_TESTS.json and ORB_CHART_INDICATORS.csv. 110 original plus 17 registered-only entries. 105 selectable, 98 nonempty on this input, 7 empty and 22 disabled. Independent calculation accuracy remains unverified. The guidance si_fmfm300 failure remains open. No change to approval policy. Saved history, CSV, screen sizes, outage recovery, cursor cutoff, build, audit and isolated paper paths passed. The registry has 37 topics and 251 existing function records with chart controls and a separate per-ID catalog. Status counts now {'AMBER': 154, 'RED': 6, 'BLUE': 14, 'GREY': 68, 'GREEN': 9}. The menu manifest has a separate evidence hash. The local audit checks application and script paths only. No live orders or publication.


Main a447c1b93181723daae2e9054dd5c69e9d31cb62 · local uncommitted / 282f9b067da50288. Approved milestones 1 through 3 have a tested local checkpoint. Full feature acceptance remains open.

1. All 37 panel IDs retained. The seven demo symbols each retain 37 sample panels. The active screen uses the existing React/Vite application. The sample and developer tools are local development features.
2. 147 functions map to at least one API path and 14 are local interface functions. The selected example is a historical NSE equity. RELIANCE can use saved candles. Other equity input requires user-declared CSV. No general live selector, verified contract master, commodity workflow or external TrendForge pull.
3. Build and 175 focused tests passed. Direct browser observations include 390 and 800 rows, 375 displayed candles, no playbook, missing proof, no approval, changed selection, invalid input, late result, 503, timeout, recovery, 320/390 widths, graph navigation and export. Jarvis and Research rendering/navigation smoke checks suppressed other background calls. These checks do not certify the rest of the app. Isolated only — synthetic eligibility, explicit confirmation, 409 expiry and mismatch, lost reply, one saved record, direction filtering, reload, three-bar observation and reliability. Live permission remains off.

## Function counts

251 named functions. The 2307 source occurrences are a separate mechanical index of controls, rendered outputs and attributes. The design remains accessible even for unmapped controls. The index does not establish a one-to-one business meaning for every nested expression.

- Verified within scope (9) — D03.01, D03.02, D03.03, D03.07, D04.01, D04.04, V01.14, V01.15, V01.16
- Partial (151) — D01.01, D01.03, D01.05, D01.06, D01.07, D01.08, D01.09, D01.10, D01.11, D01.12, D01.13, D01.14, D02.01, D02.02, D02.03, D02.06, D03.04, D03.05, D03.06, D03.08, D03.09, D03.10, D03.11, D03.12, D03.13, D03.14, D03.15, D03.16, D03.17, D03.18, D03.19, D03.20, D03.21, D03.22, D03.23, D03.25, D03.27, D04.02, D04.03, D04.05, D04.06, D04.07, D04.08, D04.09, D04.10, D05.01, D05.02, D05.03, D05.05, D06.03, D06.04, D06.05, D07.02, D07.03, D07.04, D07.05, D07.06, D07.07, D07.08, D08.01, D08.02, D08.03, D08.04, D08.05, D08.06, D08.07, C01.01, C01.02, C01.03, C01.04, C01.05, C02.01, C02.02, C02.03, C02.05, C03.01, C03.02, C03.03, C03.06, C03.07, C04.05, C04.06, C05.07, C06.03, C06.06, R01.02, R01.04, R01.05, R01.06, R04.01, R04.02, R04.04, R04.05, R05.01, R05.02, R05.05, R06.03, R06.04, R07.02, R07.03, R09.05, R10.03, R10.04, R10.05, R11.01, R11.05, R12.02, R12.04, V01.01, V01.02, V01.03, V01.06, V01.07, V01.08, V01.09, V01.10, V01.11, V01.12, V01.13, V01.17, V01.18, V02.01, V02.02, V02.03, V02.04, V02.06, V03.02, V03.03, V03.05, V04.01, V04.05, V04.06, V05.05, V06.01, V06.02, V06.03, V06.04, V06.05, V07.01, V07.05, V08.01, V08.02, V08.03, V09.06, V10.03, V10.04, V10.05, V10.07, V11.01, V11.02, V11.04
- Disconnected (8) — D01.02, D03.24, D03.26, D03.28, D03.29, V01.04, V01.05, V02.05
- Failed (1) — R12.01
- Unknown (68) — D02.04, D05.04, D06.01, D06.02, D07.01, C01.06, C02.04, C03.04, C03.05, C04.01, C04.02, C04.03, C04.04, C05.01, C05.02, C05.03, C05.04, C05.05, C05.06, C06.01, C06.02, C06.04, C06.05, R01.01, R01.03, R01.07, R03.01, R03.02, R03.03, R03.04, R03.05, R04.03, R05.03, R05.04, R06.01, R06.02, R06.05, R07.01, R07.04, R09.01, R09.02, R09.03, R09.04, R10.01, R10.02, R11.02, R11.03, R11.04, R12.03, V03.01, V03.04, V04.02, V04.03, V04.04, V05.01, V07.02, V07.03, V07.04, V08.04, V09.01, V09.02, V09.03, V09.04, V09.05, V10.01, V10.02, V10.06, V11.03
- Restricted (14) — D01.04, D02.05, R02.01, R02.02, R02.03, R02.04, R02.05, R08.01, R08.02, R08.03, R08.04, V05.02, V05.03, V05.04

## Remaining work

Historical date picker, Bollinger, structure overlays, ATR series, retest labels, replay speed, ticket modification and rejection are disconnected. No direct desk modification or rejection contract was found in the reviewed paper routes. Missing links do not prove a missing backend. Confirmed limits include no public ticket expiry timestamp, no verified money-risk or daily allowance policy and no natural eligible RELIANCE ticket in this run. The archived TrendForge read was empty. AFRE and provider requests remain restricted. Discovery and proof handlers are available separately. The reference map covers 16 requirements, 27 responsibilities, 15 document groups, 38 field rows and 14 previous findings.

## Next task

Trace the non-finite si_fmfm300 output in the existing vendor adapter for the 800-row RELIANCE replay. Verify whether the invalid element is an expected warm-up gap or a calculation defect before changing any formula. Repeat the cold and warm indicator checks.

## D03 second screen · 16 December 2026

Approved frontend-only copy of quantum-order-flow-source-0.3.1.zip, quantum-order-flow-v3/standalone.html into apps/web/public/quantum-order-flow.html. SHA256 5fc72827cd43350821885b7784684cc87b280a26d8f76f1e4557ec8c492079b0. Split by default, stacked on narrow layouts. Independent simulated ES data, no sync or backend integration.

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

The connected desk has 37 topics and 395 feature records including 34 Dhan records. D03.DH08 through D03.DH17 cover the new functions. See orb-integration/DHAN_FLOW_CHECK.json for real provider probes, controlled tests, source hashes and remaining limitations. The local service was reloaded and RELIANCE was restored. Trading-hours verification is open.

## D03 candle estimates · 17 December 2026

D03 candle estimate implemented locally on 4ba6f7ef. Fixed a stack drawing failure, crowded annotations and neutral rounding. Earlier RELIANCE and 29 December 1240 CALL Dhan history checks each displayed 12 columns out of 75 five-minute candles. Final controlled browser checks displayed both zero and positive absorption cases. The production web build, estimate, stream, model, gamma, desk, export and mobile checks passed. The web build still warns about bundle size. The separate review was unavailable. Real-time market comparison remains pending. See orb-integration/DHAN_ESTIMATE_CHECK.json.

## D03 market-hours check · 17 December 2026

Observed movement and all 13 control state changes on Dhan RELIANCE and 29 Dec 1240 CALL. Live status fluctuated incorrectly. The option top quotes disagreed. Gamma appeared in the strip and no absorption trigger appeared. Evidence remains partial. See orb-integration/DHAN_LIVE_MARKET_CHECK.json.


## D03 research replay and live corrections | 17 December 2026

Local 4ba6f7ef plus changes. The first Dhan reload enabled the time tolerance, stream and daily recorder. Real RELIANCE stock showed seven distinct prices. The call test had delayed trades even as the raw book moved. A separate receipt-time heatmap now shows book changes independently. Corrected cross-minute volume jumps and excluded conflicting flow from replay. All 16 stored selections rendered. Verified 35 backend tests, browser playback, mobile sizing, earlier-chain hiding, CSV bounds, JSON readback and web build. Updated automatic Greek recording is tested offline only. See orb-integration/DHAN_RESEARCH_CHECK.json.


## D03 automatic capture after restart | 17 December 2026

Verified automatic capture in the restarted service, four Greeks, derived walls and estimated GEX on real quotes, and replay in the existing D03 chart. The first five-minute test did not cross a candle boundary. The one-minute test verified movement, candle rollover and delayed-trade handling. 35 focused tests passed. See orb-integration/DHAN_AUTOMATIC_CHECK.json for evidence and limits.
