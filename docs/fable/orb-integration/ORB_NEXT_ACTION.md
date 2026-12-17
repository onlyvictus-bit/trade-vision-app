# ORB next action

## Paper review update - 16 December 2026

Approved local work on 0546ea63. V01.04 requests modification and V01.05 rejects a proposal. Both require an operator and reason. Review closes the exact ticket and prevents recording. A fresh server proposal requires approval. R05.04 shows retirement time, replacement and reason for newly superseded playbooks. Older reasons remain unknown.

See ORB_VERIFICATION_RESULTS.json under ticket_review. 122 isolated tests passed with 12 warnings. TypeScript and Vite passed. Chrome verified both decisions after reload, zero simulated record writes and the saved retirement reason. Running MOCK schema and registry matched. 37 topics, 251 functions, 57 connected routes and one restricted promotion. Prior reports are historical.

Next, recheck affected evidence including the earlier 14 green functions and address the 21 disconnected items starting with account policy and matched data. Reproduce with scripts/orb-checks/review-server.py using PYTHONPATH apps/api, then review.cjs with the isolated fixture and audit.cjs against the running desk.


## Current local connection checkpoint · 15 December 2026

Main at `cc573c2321c538a2609aae21df5407d32e412abe` plus uncommitted local changes. The following older indicator and integration entries are historical. See [the recovery report](connection-followup/REPORT.md), [68-ID ledger](connection-followup/COVERAGE.json) and [independent reconciliation](connection-followup/RECONCILIATION.json).

First define the paper-ticket amendment and rejection contracts and the persisted playbook invalidation reason. Then obtain account rules and matched data, resolve the remaining evidence mappings, and complete field-specific tests. No live permission or playbook promotion.

## Earlier indicator review

FMFM300 passed cold and warm tests. Optional TA-Lib installation requires separate approval. Keep FlowScope disabled until an actual calculation is available and reviewed. See outputs/indicators/REPORT.md.

## Historical task (resolved)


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

## OPEN · ORB-DESK-01 · Restore the compact Trading desk summary

Carry this item into the next ORB build until each check below has evidence. This is a saved product reminder, not a time-based notification. Review it before treating D01 as complete. Source of the screenshot is `apps/web/src/components/orb-design/desk-strip.tsx` with fixtures from `orb-design/lib/candidates.ts`. Preserve that reference. Connected page entry is `apps/web/src/components/orb-integration/OrbDesk.tsx`.

- [ ] Restore the collapsible summary with paper and replay states, selected NSE symbol, loaded session, candle length, separately labelled opening-range window and one explicit guidance action. Use the connected selections and show the chart match. The sample symbols, saved date, example ticket ID, instrument counts and prices are fixtures.
- [ ] Verify support for 3m throughout aggregation, the indicator service, replay and paper API before enabling it. Verify independent OR-5/15/30 selection against the effective playbook rule and receipt. Test a 5m candle with OR-15. Never present a research override as approved policy.
- [ ] Opening range card from D03 and C01. Display window and anchor source, ORH, ORL, width in points, ATR(14), width/ATR, building/locked/breakout state and chart health. Show unavailable when evidence is missing.
- [ ] Plain-language card from D04/D05. Show what closed, the permitted next step, the dominant blocker and a Why drawer with matching evidence. A breakout alone grants no permission.
- [ ] Strategy and proposal card from D06/D07/R05. Include verified playbook/version, Classic vs adaptive policy, supplied direction vs ticket side, quantity and sizing source, stop risk and server expiry. No invented direction, expiry, float or allowance.
- [ ] Current paper record from V01. Match the exact stock, decision and ticket. Separate plan, observed fill and outcome. Test missing, stale, blocked, expired, pending approval, insufficient allowance and duplicate prevention cases. Check desktop and mobile with real receipts.

## Combined Order Flow · 17 December 2026

- [ ] During a regular NSE session compare a liquid stock and the selected option against independent displayed timestamps, prices, spreads and populated 5/20/200 rows. Check stale recovery, pull and stack changes, the 180-sample heatmap and the captured-volume window. Verify same-day expiry only when actually listed. Do not promote partial statuses from after-hours checks or synthetic fixtures.

## D03 candle estimates · 17 December 2026

- [x] Test D03 history estimates, including stock, option, neutral volume, populated and empty pattern counts and replay isolation.
- [ ] After reconnection, compare the observed stock and option books during market hours. Keep historical pressure distinct from measured depth and check the transition to a fresh selected feed.

## D03 market-hours check · 17 December 2026

- [ ] Check planned timing fix and quote divergence guard before enabling deep-book analysis. Compare a fresh trade and book with a separate reference. Verify delayed options, GEX visibility and absorption on genuine events. See DHAN_LIVE_MARKET_CHECK.json.


## D03 research replay and live corrections | 17 December 2026

- [x] Verify stored call and cash replay, date controls, actual depth heatmap and export without future chain data.
- [ ] At the next permitted service reload verify sustained automatic Greek capture and fresh option trades against the updated companion. Check archive drop counts and stock restoration. See DHAN_RESEARCH_CHECK.json.


## D03 automatic capture after restart | 17 December 2026

- [x] Restart local companion, observe actual automatic chains and check 1m live and saved option views.
- [ ] Reconcile deep feed discrepancies with independent exchange evidence before treating unmatched depth as reliable. Keep order entry disabled. The selected call remains active for the requested live chart.
