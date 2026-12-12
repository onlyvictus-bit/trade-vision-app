# ORB pipeline — responsibility map

Source revision: `5472e5d2585abf86398c8cd90d0da0091436446a`.

Main research, classic guidance, simulated paper and separate adaptive responsibilities at the pinned source. Internal implementation details remain in linked files. This map is not proof that every full path ran.

Open Project map → ORB full flow. Choose any box for its node inspector. The original v2 cockpit and general project map remain accessible.

## Main journeys

Research: saved candles → discovery (also called by timing research) → chronological proof → explicit eligible playbook promotion. Timing comparisons also write research exports.

Classic guidance: shared safety/snapshot and context checks → active playbook plus current ORB setup → final classic decision → Jarvis ticket → explicit human approval → simulated record → explicit later-candle observation → completed-only reliability.

Adaptive: opt-in host profile → validated inputs and situation assessments → fixed controller → session/proposal. Separate exact-policy research proof and a current signed review restrict paper permission. Explicit approval → fixed simulated position → durable session/accounting. There is no asserted automatic handoff into the classic arbiter.

## Every responsibility

### 1 Â· Research and proof

#### Read saved candle data

| Question | Easy English answer |
|---|---|
| Job | Read price and volume candles for a chosen stock and time range. |
| Reason | Every later result depends on the input dates, candle length and timestamps. |
| How it works | Choose the stock and dates.; Read saved candles and check their shape.; Return a candle series or report an input error. |
| Input | Saved candle files; Stock, dates and candle length |
| Output | Dated candle series |
| Example | Read saved BEL candles before comparing opening times. |
| Features | Saved-data input; no broker order is created |
| Folders | apps/api/app/orb |
| Work status | implemented |
| Checks | Related checks: 10 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/hstry_csv.py — line 58](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/hstry_csv.py#L58)

ORB files grouped here:
- `apps/api/app/orb/hstry_csv.py`

#### Compare strategy settings

| Question | Easy English answer |
|---|---|
| Job | Replay different settings on historical sessions and rank the results. |
| Reason | A setting should be measured before it becomes a saved trading recipe. |
| How it works | Build allowed setting combinations.; Replay each session with costs.; Rank results and keep losing results too. |
| Input | Historical candles; Setting grid and costs |
| Output | Ranked combinations; Simulated historical trades |
| Example | Compare breakout and reversal settings; the best one may still lose. |
| Features | Profit, consistency and combined ranking; Uses its own replay rules; core-rule differences need review |
| Folders | apps/api/app/orb |
| Work status | implemented |
| Checks | Related checks: 12 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/discovery.py — line 78](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/discovery.py#L78)
- [apps/api/app/orb/discovery.py — line 204](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/discovery.py#L204)

ORB files grouped here:
- `apps/api/app/orb/discovery.py`

#### Compare opening times

| Question | Easy English answer |
|---|---|
| Job | Run the discovery engine for each stock and opening window. |
| Reason | The useful opening window can differ by stock. |
| How it works | Read each stock.; Call discovery for the selected windows.; Save progress and show a comparison table. |
| Input | Saved candle data; Opening windows |
| Output | Timing leaderboard; Progress checkpoint; CSV and Markdown exports |
| Example | Compare a range ending at 09:20 with one ending at 09:30. |
| Features | Resumes completed stocks; Records stock failures separately |
| Folders | apps/api/app/orb; apps/web/src; docs/plans |
| Work status | implemented |
| Checks | Related checks: 10 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/timing_research.py — line 173](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/timing_research.py#L173)
- [apps/web/src/App.tsx — line 4936](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/web/src/App.tsx#L4936)
- [docs/plans/ORB_TIMING_RESEARCH_V197.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/docs/plans/ORB_TIMING_RESEARCH_V197.md#L1)

ORB files grouped here:
- `apps/api/app/orb/timing_research.py`

#### Check proof on later dates

| Question | Easy English answer |
|---|---|
| Job | Select settings on earlier data and test them on later data. |
| Reason | Choosing a winner using the final test dates would give a misleading result. |
| How it works | Select candidates using training dates only.; Check later dates and repeated forward checks.; Save the proof and the pass or fail reasons. |
| Input | Discovery request; Proof thresholds |
| Output | Stored proof; Eligible or rejected combination IDs |
| Example | A profitable training result can fail on the later holdout dates. |
| Features | Training-only selection; Holdout and expanding forward checks |
| Folders | apps/api/app/orb |
| Work status | implemented |
| Checks | Related checks: 14 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/proof.py — line 35](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/proof.py#L35)

ORB files grouped here:
- `apps/api/app/orb/proof.py`

#### Save an eligible playbook

| Question | Easy English answer |
|---|---|
| Job | Promote a combination only when the stored proof allows it. |
| Reason | A recipe name or client claim must not bypass the server proof. |
| How it works | Load the saved proof.; Reject a missing or ineligible combination.; Save the active playbook and retire an older active one for that stock and candle length. |
| Input | Stored proof ID; Combination ID; Explicit promotion request |
| Output | Saved active playbook |
| Example | An invented proof ID is rejected. |
| Features |  |
| Folders | apps/api/app/orb |
| Work status | implemented |
| Checks | Related checks: 14 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/proof.py — line 134](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/proof.py#L134)
- [apps/api/app/orb/proof.py — line 180](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/proof.py#L180)

ORB files grouped here:
- `apps/api/app/orb/proof.py`

#### Keep research results and failed ideas

| Question | Easy English answer |
|---|---|
| Job | Keep recorded results, costs, limitations and failed tests available. |
| Reason | A later review must see losses and negative results, not only a winner label. |
| How it works | Save summaries and exports.; Keep each run separate.; Read the limits before using its conclusion. |
| Input | Research runs; Historical test records |
| Output | Saved evidence files |
| Example | Keep the gap/CPR pretest even though it did not support the tested filter. |
| Features |  |
| Folders | apps/api/app/orb; data/orb_research; delete |
| Work status | implemented |
| Checks | Not run for this responsibility in this update |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | Saved historical result documents were not rerun as real-market studies in this update. |

Original sources:
- [apps/api/app/orb/timing_research.py — line 353](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/timing_research.py#L353)
- [data/orb_research/v197_m4_analysis.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/data/orb_research/v197_m4_analysis.md#L1)
- [delete/orb_pretest_v1.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/delete/orb_pretest_v1.md#L1)
- [delete/daytype_validation.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/delete/daytype_validation.md#L1)

ORB files grouped here:
- `apps/api/app/orb/timing_research.py`

### 2 Â· Current guidance and final decision

#### Check safety and freeze the input

| Question | Easy English answer |
|---|---|
| Job | Run the shared guidance checks and keep one fixed closed-candle snapshot. |
| Reason | ORB and the other checks must refer to the same information available at the decision time. |
| How it works | Run shared safety and data checks.; Keep the fixed snapshot identity.; Stop or keep a low decision when required information is missing. |
| Input | Guidance request; System mode and kill switch; Closed candles |
| Output | Shared guidance result; Fixed snapshot and evidence receipts |
| Example | A candle that has not closed cannot be used as a completed signal. |
| Features | The current facade delegates to the migrated shared guidance code |
| Folders | apps/api/app/behavior |
| Work status | implemented |
| Checks | Not run for this responsibility in this update |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The full application safety path is not retested by drawing this connection. |

Original sources:
- [apps/api/app/behavior/paper_guidance_spine.py — line 479](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/paper_guidance_spine.py#L479)
- [apps/api/app/behavior/orb_guidance.py — line 39](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/orb_guidance.py#L39)

#### Describe the opening situation

| Question | Easy English answer |
|---|---|
| Job | Calculate the opening gap, previous-day levels and the central price band. |
| Reason | The same breakout can occur in very different opening situations. |
| How it works | Use previous-session prices.; Calculate gap and price zones.; Mark suspicious inputs instead of inventing context. |
| Input | Previous high, low and close; Today open; Recent price-range measure |
| Output | Opening context labels |
| Example | An opening above yesterdayâ€™s high gets a different zone from an opening inside yesterdayâ€™s range. |
| Features | Gap size and direction; Previous-day zones; Central pivot range: a band calculated from the previous day |
| Folders | apps/api/app/orb; docs/plans |
| Work status | implemented |
| Checks | Related checks: 8 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | Having context labels does not prove that every proposed filter is active in classic guidance. |

Original sources:
- [apps/api/app/orb/context.py — line 82](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/context.py#L82)
- [docs/plans/ORB_CONTEXT_NATIVE_PLAN_V2.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/docs/plans/ORB_CONTEXT_NATIVE_PLAN_V2.md#L1)

ORB files grouped here:
- `apps/api/app/orb/context.py`

#### Build a current ORB setup

| Question | Easy English answer |
|---|---|
| Job | Build the opening high/low range and look for a configured breakout or reversal. |
| Reason | The opening range must finish before a later candle can form a setup. |
| How it works | Keep closed candles from the correct session.; Lock the opening range.; Check breakout or reversal rules and calculate entry, stop and target. |
| Input | Fixed closed candles; Active playbook settings |
| Output | Setup or no setup; Entry, stop, target and reason |
| Example | A closed candle above the opening high may form a long setup if the configured checks pass. |
| Features | Breakout, reversal and hybrid families; Optional volume and price-average checks; No setup when the range is not locked |
| Folders | apps/api/app/orb |
| Work status | implemented |
| Checks | Related checks: 12 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/core.py — line 23](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/core.py#L23)
- [apps/api/app/orb/core.py — line 224](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/core.py#L224)

ORB files grouped here:
- `apps/api/app/orb/core.py`

#### Read memory, price and risk checks

| Question | Easy English answer |
|---|---|
| Job | Use the shared guidance result for past evidence, other candle lengths, price structure and risk. |
| Reason | ORB supplies a setup; other evidence may block or reduce it. |
| How it works | Read the shared evidence receipts.; Check whether required confirmations are complete.; Carry missing or conflicting evidence forward as a restriction. |
| Input | Shared guidance receipts; Persisted memory and other-timeframe evidence |
| Output | Context and blockers for the final decision |
| Example | A breakout can remain blocked when required higher-timeframe evidence is missing. |
| Features | Historical memory is distinct from an AI chat memory service; Optional model support does not create order permission |
| Folders | apps/api/app/behavior |
| Work status | implemented |
| Checks | Not run for this responsibility in this update |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/behavior/paper_guidance_spine.py — line 120](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/paper_guidance_spine.py#L120)
- [apps/api/app/behavior/orb_guidance.py — line 39](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/orb_guidance.py#L39)

#### Make the final classic decision

| Question | Easy English answer |
|---|---|
| Job | Combine the proof-backed setup with the shared restrictions and final arbiter result. |
| Reason | A setup must not decide its own final permission. |
| How it works | Check the entry plan and snapshot identity.; Pass the bounded evidence into the final arbiter.; Keep blockers and cap the final guidance result. |
| Input | ORB setup; Memory, confirmation, liquidity and risk evidence |
| Output | Wait, watch or eligible paper guidance; Reasons for and against |
| Example | A good setup still cannot become a paper candidate when an important blocker remains. |
| Features | Uses deterministic code rules and scores; The classic ORB bridge supplies zero external-AI score |
| Folders | apps/api/app/behavior |
| Work status | implemented |
| Checks | Related checks: 12 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/behavior/orb_guidance.py — line 39](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/orb_guidance.py#L39)
- [apps/api/app/behavior/final_confluence_arbiter.py — line 26](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/final_confluence_arbiter.py#L26)

#### Show the Jarvis guidance ticket

| Question | Easy English answer |
|---|---|
| Job | Display the decision, opening range, entry plan and blocking reasons. |
| Reason | The operator needs an explanation and an eligible stored ticket before recording anything. |
| How it works | Build and save the guidance ticket.; Show it in ORB Paper Guidance.; Enable later actions only when the ticket permits them. |
| Input | Final guidance result |
| Output | Visible ticket and explanations |
| Example | Show WATCH and a reason when there is no active playbook. |
| Features | Existing Jarvis panel; not a new trading screen |
| Folders | apps/api/app/behavior; apps/web/src |
| Work status | implemented |
| Checks | Related checks: 12 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/behavior/orb_guidance.py — line 419](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/orb_guidance.py#L419)
- [apps/web/src/App.tsx — line 2136](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/web/src/App.tsx#L2136)

### 3 Â· Human approval and paper results

#### Require human approval

| Question | Easy English answer |
|---|---|
| Job | Require a separate approval request bound to the stored guidance ticket. |
| Reason | Showing guidance must not silently create a simulated trade. |
| How it works | Load a fresh server ticket.; Check its snapshot and eligibility.; Accept the operatorâ€™s explicit record request. |
| Input | Human approval; Guidance ID and snapshot identity; Quantity |
| Output | Validated simulated-record request |
| Example | Reject an expired ticket or a request for a different snapshot. |
| Features |  |
| Folders | apps/api/app/behavior |
| Work status | implemented |
| Checks | Related checks: 10 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/behavior/simulated_paper_ledger.py — line 19](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/simulated_paper_ledger.py#L19)

#### Save the simulated paper record

| Question | Easy English answer |
|---|---|
| Job | Save the approved plan with its proof and guidance identities. |
| Reason | Later results must be tied to the exact plan that was approved. |
| How it works | Build a stable record ID.; Save entry, stop, target and approval details.; Return the existing record for the same request instead of duplicating it. |
| Input | Validated approval and plan |
| Output | Simulated paper record |
| Example | Clicking the same approved record request twice returns one record. |
| Features | A saved intent is not a market fill |
| Folders | apps/api/app/behavior |
| Work status | implemented |
| Checks | Related checks: 10 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/behavior/simulated_paper_ledger.py — line 19](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/simulated_paper_ledger.py#L19)
- [apps/api/app/behavior/atomic_json_store.py — line 34](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/atomic_json_store.py#L34)

#### Observe later candles

| Question | Easy English answer |
|---|---|
| Job | Use an explicit later-candle observation to simulate fill, stop, target or time exit. |
| Reason | The app must not invent a fill from the original guidance alone. |
| How it works | Load the original record and ticket.; Validate later closed candles and their identities.; Calculate an outcome and preserve a completed result. |
| Input | Paper record; Explicit later candles; Observation time and cost settings |
| Output | Open or completed simulated outcome |
| Example | When stop and target are touched in the same candle, use the conservative stop-first rule. |
| Features |  |
| Folders | apps/api/app/behavior |
| Work status | implemented |
| Checks | Related checks: 32 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/behavior/orb_paper_lifecycle.py — line 30](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/orb_paper_lifecycle.py#L30)
- [apps/api/app/behavior/orb_paper_lifecycle.py — line 406](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/orb_paper_lifecycle.py#L406)

#### Review completed results

| Question | Easy English answer |
|---|---|
| Job | Count only completed outcomes with valid identities and integrity. |
| Reason | Open, broken or unrelated records should not inflate reliability. |
| How it works | Exclude invalid or orphaned outcomes.; Check sample size and results after costs.; Report low evidence, usable research evidence or a quarantine recommendation. |
| Input | Completed simulated outcomes; Original records |
| Output | Reliability report; Review or quarantine recommendation |
| Example | A small sample remains low evidence even when its few trades won. |
| Features | May support reducing risk or review; Cannot promote a playbook or raise a guidance band |
| Folders | apps/api/app/behavior |
| Work status | implemented |
| Checks | Related checks: 32 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | This report does not automatically retrain or promote a strategy. |

Original sources:
- [apps/api/app/behavior/orb_paper_feedback.py — line 38](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/orb_paper_feedback.py#L38)

### 4 Â· Separate adaptive ORB path

#### Start adaptive ORB with verified inputs

| Question | Easy English answer |
|---|---|
| Job | Use a selected policy, account limits, prior context and dated events. |
| Reason | Adaptive decisions must use a consistent policy and information available at that time. |
| How it works | Validate the candle prefix.; Check required data references.; Calculate features or stop affected decisions on bad input. |
| Input | Closed feature candles; Prior context; Policy and account limits |
| Output | Causal adaptive snapshot and features |
| Example | A missing verified event calendar keeps the related situation unavailable. |
| Features |  |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 69 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/features.py — line 27](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/features.py#L27)
- [apps/api/app/orb/adaptive/features.py — line 58](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/features.py#L58)
- [apps/api/app/orb/adaptive/adapters.py — line 78](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/adapters.py#L78)

ORB files grouped here:
- `apps/api/app/orb/adaptive/adapters.py`
- `apps/api/app/orb/adaptive/contracts.py`
- `apps/api/app/orb/adaptive/features.py`

#### Assess the named ORB situations

| Question | Easy English answer |
|---|---|
| Job | Assess every named catalogue entry from the same snapshot. |
| Reason | Different opening situations need explicit observations and clear missing-data states. |
| How it works | Check the required range and references.; Mark each situation waiting, supported, blocked or unavailable.; Keep its reason and suggested template. |
| Input | Adaptive snapshot and features |
| Output | One assessment per catalogue entry |
| Example | The expiry-day entry remains unavailable without the required verified calendar information. |
| Features | Catalogue names are expanded in this inspector; An observed setup is not paper permission |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 10 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/variants.py — line 108](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/variants.py#L108)

ORB files grouped here:
- `apps/api/app/orb/adaptive/registry.py`
- `apps/api/app/orb/adaptive/scenario_detection.py`
- `apps/api/app/orb/adaptive/source_scenarios.json`
- `apps/api/app/orb/adaptive/variants.py`

#### Choose a plan or wait

| Question | Easy English answer |
|---|---|
| Job | Follow fixed scenario rules and risk limits to choose a feasible plan or wait. |
| Reason | Several observed situations must not become several uncontrolled orders. |
| How it works | Track continuation, retest, failure, fade and reclaim situations.; Check feasible plans and any optional value model.; Return a selected plan or a reason to wait or skip. |
| Input | Adaptive snapshot; Policy and optional fixed models |
| Output | Wait/watch research decision; Selected plan if feasible |
| Example | A failed breakout can lead to waiting for a fresh rejection or reclaim. |
| Features | Fixed Python rules; no repeated AI debate or online fitting; Optional forecasts and value models are not order authority |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 71 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/controller.py — line 30](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/controller.py#L30)

ORB files grouped here:
- `apps/api/app/orb/adaptive/controller.py`
- `apps/api/app/orb/adaptive/explain.py`

#### Add optional forecast and risk context

| Question | Easy English answer |
|---|---|
| Job | Supply validated forecast, action-value and outside risk evidence when configured. |
| Reason | Unsupported probabilities or missing references must not be presented as known facts. |
| How it works | Use a fixed model with its matching policy identity.; Keep market and risk references time bounded.; Leave unsupported predictions unavailable. |
| Input | Fixed models; Risk and derivatives references |
| Output | Bounded forecasts; Candidate value annotations; Risk restrictions |
| Example | A missing model cannot be shown as a learned probability. |
| Features |  |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 22 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/forecasting.py — line 220](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/forecasting.py#L220)
- [apps/api/app/orb/adaptive/value.py — line 111](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/value.py#L111)
- [apps/api/app/orb/adaptive/risk_context.py — line 84](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/risk_context.py#L84)
- [apps/api/app/orb/adaptive/derivatives.py — line 69](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/derivatives.py#L69)

ORB files grouped here:
- `apps/api/app/orb/adaptive/derivatives.py`
- `apps/api/app/orb/adaptive/forecasting.py`
- `apps/api/app/orb/adaptive/risk_context.py`
- `apps/api/app/orb/adaptive/value.py`

#### Prove the exact adaptive policy

| Question | Easy English answer |
|---|---|
| Job | Replay the registered policy search on chronological development and later holdout dates. |
| Reason | Classic playbook proof does not automatically qualify a different adaptive controller. |
| How it works | Select policies on earlier dates only.; Evaluate later blocks and a final holdout.; Bind the report to code, models, data, universe and account limits. |
| Input | Registered controllers; Historical days; Proof thresholds |
| Output | Exact-policy proof report |
| Example | A policy with unresolved holdout outcomes cannot earn review permission. |
| Features |  |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 12 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/research.py — line 176](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/research.py#L176)

ORB files grouped here:
- `apps/api/app/orb/adaptive/datasets.py`
- `apps/api/app/orb/adaptive/research.py`

#### Check the signed proof review

| Question | Easy English answer |
|---|---|
| Job | Require a current signed review that matches the policy, code, limits and stock universe. |
| Reason | Old or changed proof must not authorize a new plan. |
| How it works | Validate the proof gates.; Check reviewer signature and expiry.; Reject changed code, policy or account limits. |
| Input | Reviewed real-data proof; Current identities |
| Output | Current proof permission or rejection |
| Example | Changing the policy after review makes the old permission unusable. |
| Features |  |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 6 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/governance.py — line 58](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/governance.py#L58)
- [apps/api/app/orb/adaptive/governance.py — line 103](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/governance.py#L103)

ORB files grouped here:
- `apps/api/app/orb/adaptive/governance.py`

#### Keep one account session

| Question | Easy English answer |
|---|---|
| Job | Process dated events, timers, decisions and a single current proposal consistently. |
| Reason | Replays and observations should follow the same state rules without resetting the allowance. |
| How it works | Update the session from available events.; Choose or cancel the current proposal.; Apply current safety and proof permission. |
| Input | Events and timers; Controller decision; Current safety and proof |
| Output | Saved session and current proposal |
| Example | A changed or expired proposal cannot be approved as if it were still current. |
| Features |  |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 24 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/runtime.py — line 214](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/runtime.py#L214)
- [apps/api/app/orb/adaptive/service.py — line 43](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/service.py#L43)
- [apps/api/app/orb/adaptive/wake.py — line 11](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/wake.py#L11)

ORB files grouped here:
- `apps/api/app/orb/adaptive/runtime.py`
- `apps/api/app/orb/adaptive/service.py`
- `apps/api/app/orb/adaptive/wake.py`

#### Approve and simulate the fixed adaptive plan

| Question | Easy English answer |
|---|---|
| Job | Require explicit approval for the current proposal, then simulate its later execution. |
| Reason | The selected plan must remain fixed after approval and within the account allowance. |
| How it works | Recheck proof and safety at approval time.; Match proposal ID, hash, quantity and approval phrase.; Track the position using later execution candles. |
| Input | Current proposal; Explicit operator approval; Later execution candles |
| Output | Simulated adaptive position and outcome |
| Example | A tampered proposal hash is rejected before a position starts. |
| Features |  |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 36 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/orb/adaptive/runtime.py — line 362](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/runtime.py#L362)
- [apps/api/app/orb/adaptive/execution.py — line 124](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/execution.py#L124)
- [apps/api/app/orb/adaptive/execution.py — line 187](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/execution.py#L187)
- [apps/api/app/orb/adaptive/service.py — line 43](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/service.py#L43)

ORB files grouped here:
- `apps/api/app/orb/adaptive/execution.py`
- `apps/api/app/orb/adaptive/runtime.py`
- `apps/api/app/orb/adaptive/service.py`

#### Control whether adaptive ORB is enabled

| Question | Easy English answer |
|---|---|
| Job | Mount the adaptive API only under its explicit profile and safety requirements. |
| Reason | Installed code does not mean the adaptive path is running or allowed to create paper activity. |
| How it works | Default to off.; Shadow mode observes without paper approval.; Exclusive paper mode requires matching proof and prevents other mutating HTTP paths. |
| Input | Explicit profile and protected local configuration |
| Output | Off, shadow or exclusive-paper service |
| Example | With the default off profile, adaptive routes are not mounted. |
| Features | Separate opt-in path; not automatically a second classic decision engine |
| Folders | apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 10 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | Actual local deployment profile is unknown.; The separate-process/account exclusion requirement still needs operational evidence. |

Original sources:
- [apps/api/app/orb/adaptive/integration.py — line 71](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/integration.py#L71)
- [apps/api/app/orb/adaptive/integration.py — line 45](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/integration.py#L45)
- [apps/api/app/orb/adaptive/api.py — line 31](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/api.py#L31)

ORB files grouped here:
- `apps/api/app/orb/__init__.py`
- `apps/api/app/orb/adaptive/__init__.py`
- `apps/api/app/orb/adaptive/api.py`
- `apps/api/app/orb/adaptive/cli.py`
- `apps/api/app/orb/adaptive/demo.py`
- `apps/api/app/orb/adaptive/integration.py`

### 5 Â· Storage and proposed upgrades

#### Preserve identities and audit records

| Question | Easy English answer |
|---|---|
| Job | Keep the classic JSON records and adaptive transactional session store distinct. |
| Reason | Lost or mixed identities can make a result look related when it is not. |
| How it works | Store guidance, proof, plan and outcome identities.; Write records safely.; Retain audit events and report failures. |
| Input | Classic record updates; Adaptive session transactions |
| Output | Saved records and audit trail |
| Example | An outcome with a missing parent record is excluded from reliability. |
| Features |  |
| Folders | apps/api/app/behavior; apps/api/app/orb/adaptive |
| Work status | implemented |
| Checks | Related checks: 51 passed, 0 skipped, 0 failed. |
| Completion limit | Code is present. Whole-path completion is not proved by this map. |
| Still unknown | The complete installed application path has not been checked from this map. |

Original sources:
- [apps/api/app/behavior/atomic_json_store.py — line 34](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/behavior/atomic_json_store.py#L34)
- [apps/api/app/orb/adaptive/store.py — line 21](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/store.py#L21)
- [apps/api/app/orb/adaptive/monitor.py — line 37](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/apps/api/app/orb/adaptive/monitor.py#L37)

ORB files grouped here:
- `apps/api/app/orb/adaptive/monitor.py`
- `apps/api/app/orb/adaptive/store.py`

#### Keep planned upgrades separate

| Question | Easy English answer |
|---|---|
| Job | Preserve proposed strategy rules, reviews and conditional build steps. |
| Reason | A detailed rule document does not prove its engine behavior is built or approved. |
| How it works | Read the original rule and version.; Locate matching code and a suitable check.; Keep conflicts and conditional work open until resolved. |
| Input | Plans, strategy memo and reviews |
| Output | Proposed rules and a review queue |
| Example | Do not mark every gap or central-band filter complete because the memo describes it. |
| Features |  |
| Folders | docs/plans |
| Work status | proposed |
| Checks | Not run for this responsibility in this update |
| Completion limit | Planned work; completion is unknown |
| Still unknown | Gap/CPR evidence limits and core/discovery stop differences remain review items.; No blanket completion claim is made for the v2 plan.; The build card says approved design, not started; the context-plan header says proposed, awaiting approval. These are preserved document claims. This audit does not independently establish milestone approval or full completion. |

Original sources:
- [docs/plans/ORB_CONTEXT_NATIVE_PLAN_V2.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/docs/plans/ORB_CONTEXT_NATIVE_PLAN_V2.md#L1)
- [docs/plans/ORB_STRATEGY_MEMORANDUM.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/docs/plans/ORB_STRATEGY_MEMORANDUM.md#L1)
- [docs/plans/ORB_V2_BUILD_PLAN.md — line 1](https://github.com/onlyvictus-bit/trade-vision-app/blob/5472e5d2585abf86398c8cd90d0da0091436446a/docs/plans/ORB_V2_BUILD_PLAN.md#L1)

## Every named situation

Catalogue names are preserved. Each explanation describes an assessment, not a profitable or approved strategy.

| ID | Original name | Easy English |
|---|---|---|
| V01 | Classic ORB-15 | Use the first 15 minutes. |
| V02 | ORB-5 micro | Use the first 5 minutes when the candle data can show them. |
| V03 | ORB-30 | Use the first 30 minutes. |
| V04 | Volume-confirmed ORB | Require enough breakout volume. |
| V05 | VWAP-filtered ORB | Check the volume-weighted average price. |
| V06 | Index-aligned ORB | Require verified index direction. |
| V07 | Narrow-OR expansion | Watch expansion from a small opening range. |
| V08 | Wide-OR reduced-risk | Assess a wide range while keeping risk bounded. |
| V09 | Gap-and-go | Look for continuation of an unfilled opening gap. |
| V10 | Gap-fade ORR | Wait for independent evidence of a gap reversal. |
| V11 | False-breakout reversal | Observe a failed breakout and a later reversal trigger. |
| V12 | Pullback/retest entry | Wait for a held retest of the range boundary. |
| V13 | Second-chance re-entry | Wait for fresh acceptance after failure. |
| V14 | Post-result ORB | Require a verified results-day calendar. |
| V15 | PDH/PDL breakout | Check a close beyond yesterdayâ€™s high or low. |
| V16 | Expiry-day ORB | Require a verified expiry calendar. |
| V17 | Afternoon range breakout | Observe the afternoon range for research; not automatically paper-approved. |
| V18 | Extension no-chase | Block chasing a price that has moved too far. |

## Every connection

| From | To | What moves or happens | Boundary |
|---|---|---|
| Read saved candle data | Compare opening times | Loads saved stock candles | source reviewed |
| Compare opening times | Compare strategy settings | Calls discovery for each stock | source reviewed |
| Read saved candle data | Compare strategy settings | Supplies historical candle input | source reviewed |
| Build a current ORB setup | Compare strategy settings | Builds the setup replayed by discovery | Discovery calls the core to find the setup, then calculates its replay entry, stop and costs. Its reversal-stop difference remains a review item. |
| Compare strategy settings | Check proof on later dates | Replays earlier and later subsets | source reviewed |
| Check proof on later dates | Save an eligible playbook | Must pass before promotion | source reviewed |
| Compare opening times | Keep research results and failed ideas | Writes comparison exports | source reviewed |
| Save an eligible playbook | Build a current ORB setup | Supplies the saved settings | source reviewed |
| Check safety and freeze the input | Build a current ORB setup | Supplies the fixed closed candles | source reviewed |
| Check safety and freeze the input | Read memory, price and risk checks | Runs shared checks first | source reviewed |
| Build a current ORB setup | Make the final classic decision | Supplies a possible entry plan | source reviewed |
| Read memory, price and risk checks | Make the final classic decision | Supplies restrictions and evidence | source reviewed |
| Make the final classic decision | Show the Jarvis guidance ticket | Builds the bounded guidance ticket | source reviewed |
| Show the Jarvis guidance ticket | Require human approval | Requires a separate operator request | source reviewed |
| Require human approval | Save the simulated paper record | Saves the validated plan | source reviewed |
| Save the simulated paper record | Observe later candles | Requires later explicit observation | source reviewed |
| Observe later candles | Review completed results | Counts completed valid outcomes | source reviewed |
| Describe the opening situation | Keep planned upgrades separate | Context foundation does not prove every planned filter | No automatic classic guidance gate is asserted for every context label. |
| Control whether adaptive ORB is enabled | Start adaptive ORB with verified inputs | Starts the configured controller | source reviewed |
| Start adaptive ORB with verified inputs | Assess the named ORB situations | Uses validated snapshot features | source reviewed |
| Assess the named ORB situations | Choose a plan or wait | Adds observations and reasons | source reviewed |
| Add optional forecast and risk context | Choose a plan or wait | Annotates when configured | source reviewed |
| Prove the exact adaptive policy | Check the signed proof review | Requires exact reviewed proof | source reviewed |
| Choose a plan or wait | Keep one account session | Updates the account session | source reviewed |
| Check the signed proof review | Keep one account session | Allows or withholds paper permission | source reviewed |
| Keep one account session | Approve and simulate the fixed adaptive plan | Requires explicit approval | source reviewed |
| Approve and simulate the fixed adaptive plan | Preserve identities and audit records | Persists session transitions | source reviewed |
| Keep one account session | Preserve identities and audit records | Persists observation events | source reviewed |
| Keep one account session | Make the final classic decision | Shared classic handoff is not established here | The adaptive bridge delegates to its own service; this is not proof of an automatic classic arbiter handoff. |

## Coverage and limits

- Source-reviewed connections are not full application runtime evidence.
- Classic and adaptive proof and account paths are different.
- Adaptive starts off by default; the actual deployment setting is unknown.
- A confirmed adaptive situation does not grant paper or live permission.
- Not every proposed context rule is established in the classic path.

All ORB file paths are grouped. Grouping is source navigation, not a claim of full semantic review. The source inventory and original hashes are saved in the project JSON and private map source archive. Installed tools do not prove native project initialization.
