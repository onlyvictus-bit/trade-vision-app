# ORB integration decisions

## Paper review update - 16 December 2026

Approved local work on 0546ea63. V01.04 requests modification and V01.05 rejects a proposal. Both require an operator and reason. Review closes the exact ticket and prevents recording. A fresh server proposal requires approval. R05.04 shows retirement time, replacement and reason for newly superseded playbooks. Older reasons remain unknown.

See ORB_VERIFICATION_RESULTS.json under ticket_review. 122 isolated tests passed with 12 warnings. TypeScript and Vite passed. Chrome verified both decisions after reload, zero simulated record writes and the saved retirement reason. Running MOCK schema and registry matched. 37 topics, 251 functions, 57 connected routes and one restricted promotion. Prior reports are historical.

Next, recheck affected evidence including the earlier 14 green functions and address the 21 disconnected items starting with account policy and matched data. Reproduce with scripts/orb-checks/review-server.py using PYTHONPATH apps/api, then review.cjs with the isolated fixture and audit.cjs against the running desk.


## Current local connection checkpoint · 15 December 2026

Main at `cc573c2321c538a2609aae21df5407d32e412abe` plus uncommitted local changes. The following older indicator and integration entries are historical. See [the recovery report](orb-integration/connection-followup/REPORT.md), [68-ID ledger](orb-integration/connection-followup/COVERAGE.json) and [independent reconciliation](orb-integration/connection-followup/RECONCILIATION.json).

Reuse 14 existing handlers and expose historical research independently of trade eligibility. Limit identical discovery retries to one job per active server process. Keep Classic and adaptive policy separate. Only complete loaded sessions can drive date selection. Keep promotion restricted. New paper amendment, rejection and playbook retirement history workflows require a separate decision.

## Current indicator checkpoint - 15 December 2026

local uncommitted / 4140a9c25abc9ad0 on a447c1b9. Earlier checkpoints below are historical. Select 800 saved rows and run paper guidance for complete prior-session context when available. 126 unique entries after matching the duplicate RSI alias. Verified 119 nonempty chart payloads and 5 with no event on saved RELIANCE. All five showed markers on independent INFY history. Two disabled, TA-Lib missing and FlowScope blocked. FMFM300 skips early invalid zones until ATR exists. 46 computed, 3 no signal, 0 guidance errors. All 37 topics, browser audit, replay and 27 focused tests passed their scoped checks. See docs/fable/orb-integration/ORB_CHART_TESTS.json and outputs/indicators/REPORT.md. Restart via outputs/chart/Start-Chart.ps1. No live orders or installation. Five pattern tools display geometry only. No standalone ML scores or trading policy change.


## D03 chart update · 14 December 2026

This is the current chart checkpoint, local uncommitted / 8dbc21bbed2eb37f. Earlier sections below describe the previous version. The approved chart adapter reuses the installed Stock App HTML and calculations. The original App.tsx screen and all 37 topics remain. Only the D03 chart, replay invalidation and supporting files changed. The UI uses the selected closed bars and a validated frame bridge. Replay clears the current decision. A new run uses only complete bars at that cutoff. The original chart service was offline. Start the local adapter using outputs/chart/Start-Chart.ps1 from the project folder. Full recovery and rollback details are in outputs/chart/REPORT.md.

See docs/fable/orb-integration/ORB_CHART_TESTS.json and ORB_CHART_INDICATORS.csv. 110 original plus 17 registered-only entries. 105 selectable, 98 nonempty on this input, 7 empty and 22 disabled. Independent calculation accuracy remains unverified. The guidance si_fmfm300 failure remains open. No change to approval policy. Saved history, CSV, screen sizes, outage recovery, cursor cutoff, build, audit and isolated paper paths passed. The registry has 37 topics and 251 existing function records with chart controls and a separate per-ID catalog. Status counts now {'AMBER': 154, 'RED': 6, 'BLUE': 14, 'GREY': 68, 'GREEN': 9}. The menu manifest has a separate evidence hash. The local audit checks application and script paths only. No live orders or publication.


- The approved 37-panel sample remains a separate design reference. The live application route #orb uses real local API responses in MOCK mode. Sample figures never fill missing backend data. The nine original workspaces remain accessible. This preserves the sample while avoiding a replacement application or trading engine.
- Reuse the shared API client, source resampling, Timing Lab and replay controls. Paper entries belong to an eligible server proposal. Quantity must be entered and human confirmation is mandatory. Cancel only dismisses review. Eventual fills, outcomes, costs and price-point MAE/MFE come from the existing lifecycle. No money risk, multiplier or public expiry is invented.
- Classic reversal stops use the signal bar high or low in apps/api/app/orb/core.py around lines 314–350. Discovery uses the next open plus slippage and the opposite opening range boundary in discovery.py around lines 230–250. The guidance path calls build_orb_candidate and _entry_plan in behavior/orb_guidance.py. No parity claim or policy change. AFRE remains separate.
- Prior levels require a matching receipt and completed earlier session. CPR additionally requires shared prior-session identity. VWAP is a decision-time reference. External feeds and signed imports are not initiated. Missing freshness remains unknown. Other workspace evidence is labelled separately.
- One non-finite vendor result caused all 49 evidence rows to fail. The shared adapter now rejects only the invalid result, never substitutes zero and checks both timeframe and snapshot on cache reuse. The existing vendor calculation remains unchanged. All 49 IDs matched the selected snapshot and were denied execution. One remains invalid. Observing a value does not verify its formula.
- Registry status derives from leaves. Red distinguishes disconnected bindings from a failed runtime. Complete means only the exact tested scope. Separate status evidence is retained with hashes. The development server invalidates checked leaves on declared file drift. An offline report is frozen. External tool, market file and dependency changes are outside automatic invalidation.
- Source reviews context-review.json and research-review.json are historical diagnostics before the final receipt wiring and tests. Current status comes from ORB_FEATURE_REGISTRY.json and ORB_VERIFICATION_RESULTS.json.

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

The user approved a data-only local restart, contract and depth probes and labelled gamma estimates. A separate demo or an OHLC-only view cannot provide observed liquidity. Keep one Quantum screen for observed flow and historical candles. The stock price axis and option premium axis cannot share strike values. Show stock levels above premium candles. Use relative GEX to avoid asserting unverified dealer ownership and absolute position units. Fail closed on stale, mismatched or unavailable data. Reuse the existing feed bridge and master. No new installation, order API, commit or deployment.

## D03 candle estimates · 17 December 2026

Plain candles alone left most of the requested layers empty. Inferring historical resting orders from candle volume would misrepresent the feed. The approved middle option keeps candles selectable, derives only labelled pressure estimates for stock or premium history and gives observed depth priority. Treat current stock gamma separately from premium prices and historical replay. A count of zero means no visible candidate met the rule. Preserve the standalone demo.

## D03 market-hours check · 17 December 2026

Keep the original session and trading logic unchanged during verification. The stock uses five levels to keep price and book in one packet. A faster polling loop alone cannot correct timing errors. Proposed repair aligns the existing two-second tolerance, tracks trade and book freshness independently, avoids overlaying inconsistent quotes and coalesces drawing through the existing animation frame scheduler.


## D03 research replay and live corrections | 17 December 2026

Keep the existing single chart, use closed history for prices, and admit only matching quotes onto its price scale. A frozen price alone can conceal moving quotes. Forcing snapshots into candles would invent trades. Show independent depth receipts with gaps instead. Retain raw source observations outside Git and use a bounded read model. Use last known expiry-specific chain before each minute closes, with its age visible. Do not backdate Greeks. Stock walls and estimated gamma keep a separate axis. Across minute boundaries use only the reported last quantity up to the cumulative change. Exclude conflicting volume or out-of-range observations from replay footprints. Older cash and call sessions may be price-only. The read-only local snapshot is a fallback while the enhanced companion is awaiting reload.


## D03 automatic capture after restart | 17 December 2026

Keep a 15-second trade threshold, surface deep receipt health independently, and refresh real closed candles through the provider. Reconnecting credentials alone did not repair sparse trade reports. Polling the quote endpoint repeated the same stale trade, so it was excluded. Both deeper feeds disagreed with the Full packet in real observations. Restrict chart heat and DOM to Full and matched quotes. Keep raw observations available separately for research. Show the top 20 percent by displayed size with gaps. Use separate axes for option premium and stock GEX. Compute levels from timestamped inputs to avoid future-data leakage.
