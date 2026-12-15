/**
 * Research & review zone fixtures — global (not per-candidate unless noted).
 * All values are deterministic synthetic examples labelled DEMO in the UI.
 * Historical measures (SKIP_DAY etc.) are paper-policy semantics, never
 * order commands. No fabricated GREEN/LOCKED badges anywhere.
 */
import type {
  AuditTicket, BuildStage, DepEdge, DepNode, EvidenceCard, ExplorerSource,
  FlowBox, NetExpectation, ObservationWindow, RuleRow, SavedRun, SourceHealthRow,
  Ticket, TimingCell, VariantRow,
} from "./types";

/* ---------- BUILD-5 timing lab ---------- */
export const TIMING_OR_VALUES = [5, 10, 15, 20, 30] as const;
export const TIMING_TF_VALUES = [1, 3, 5, 15] as const;

const t = (
  or: number, tf: TimingCell["tf"], sample: number | null,
  netR: number | null, winRate: number | null, pf: number | null,
  verdict: TimingCell["verdict"],
): TimingCell => ({ or, tf, sample, netR, winRate, pf, verdict });

export const TIMING_MATRIX: TimingCell[] = [
  t(5, 1, 1184, 0.06, 54.1, 1.09, "OK"),
  t(5, 3, 1184, 0.09, 55.8, 1.14, "OK"),
  t(5, 5, 1184, 0.11, 57.2, 1.19, "OK"),
  t(5, 15, 1184, 0.07, 54.9, 1.10, "OK"),
  t(10, 1, 1184, 0.08, 55.2, 1.12, "OK"),
  t(10, 3, 1184, 0.12, 56.9, 1.18, "OK"),
  t(10, 5, 1184, 0.14, 58.1, 1.22, "OK"),
  t(10, 15, 1184, 0.10, 55.6, 1.13, "OK"),
  t(15, 1, 1184, 0.10, 55.9, 1.15, "OK"),
  t(15, 3, 1184, 0.15, 58.4, 1.24, "OK"),
  t(15, 5, 1184, 0.17, 59.2, 1.28, "OK"),
  t(15, 15, 912, 0.12, 56.1, 1.16, "OK"),
  t(20, 1, 902, 0.07, 54.2, 1.08, "OK"),
  t(20, 3, 902, 0.11, 56.3, 1.15, "OK"),
  t(20, 5, 902, 0.12, 56.8, 1.17, "OK"),
  t(20, 15, 690, null, null, null, "INSUFFICIENT_DATA"),
  t(30, 1, 655, 0.04, 52.4, 1.04, "OK"),
  t(30, 3, 655, 0.06, 53.5, 1.07, "OK"),
  t(30, 5, 655, 0.05, 53.0, 1.05, "OK"),
  t(30, 15, null, null, null, null, "UNSUPPORTED"),
];

export const TIMING_VERDICT = {
  state: "CONTEXT_DEPENDENT",
  note: "No single OR/TF pair dominates after multiple-testing control; the 15/5 and 10/5 cells lead exploratory rank but are NOT a frozen fit. A frozen CLOCK_TF_FIT requires the proof pipeline, not this explorer.",
  legacy: [
    { name: "v1.97 legacy clocks", detail: "OR-end 09:20 / 09:30 / 09:35 / 09:40 — kept for compatibility, never merged with the advanced matrix" },
    { name: "Layer A grid", detail: "OR-end 09:20 / 09:25 / 09:30 / 09:40 × 3m / 5m / 15m confirmation — separate profile" },
    { name: "Anchor semantics", detail: "For a 09:15 uninterrupted anchor, OR-30 ends 09:45 — duration and end-clock are constrained by anchor/interval semantics, not independent sliders" },
  ],
  job: {
    id: "job_timing_2026-10-23_d7f3a1",
    state: "COMPLETED",
    requested: 12, completed: 12, errors: 0,
    determinism: "run identity hash d7f3a1 (seeded, replayable)",
    note: "Cancel/resume endpoints are NOT invented — only states the backend declares.",
  },
};

/* ---------- BUILD-6-adjacent: variant library (V01–V18) ----------
 * paperEligible is fail-closed: TRUE only when implementation is VERIFIED_WIRED,
 * data AVAILABLE and proof PROMOTED. Everything else shows an explicit reason.
 */
export const VARIANTS: VariantRow[] = [
  { id: "V01", name: "Classic ORB-15", purpose: "Breakout of the 15-min opening range (baseline family)", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "PROMOTED", missingInputs: [], paperEligible: true, paperBlockReason: "" },
  { id: "V02", name: "ORB-5 micro", purpose: "Micro 5-min range for fast sessions", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", missingInputs: ["eligible proof attached to exact 5-min settings"], paperEligible: false, paperBlockReason: "proof is research-candidate, not promoted" },
  { id: "V03", name: "ORB-30", purpose: "Wider 30-min range, fewer false breaks", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", missingInputs: ["eligible proof attached to exact 30-min settings"], paperEligible: false, paperBlockReason: "proof is research-candidate, not promoted" },
  { id: "V04", name: "Volume-confirmed", purpose: "Breakout requires RVOL threshold", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "PROOF_ELIGIBLE", missingInputs: ["verification wiring for the RVOL threshold path"], paperEligible: false, paperBlockReason: "implementation unverified — proof eligible, wiring not" },
  { id: "V05", name: "VWAP-filtered", purpose: "Only breakouts on the VWAP side", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "REJECTED_NO_VALUE", missingInputs: [], paperEligible: false, paperBlockReason: "rejected: no incremental value (−0.01R vs baseline)" },
  { id: "V06", name: "Index-aligned", purpose: "Require Nifty alignment", impl: "PARTIAL", data: "DEGRADED", proof: "RESEARCH_CANDIDATE", missingInputs: ["verified index-direction feed", "index data feed healthy"], paperEligible: false, paperBlockReason: "partial implementation + degraded index data" },
  { id: "V07", name: "Narrow-OR expansion", purpose: "Trade expansion out of a narrow OR", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", missingInputs: ["narrow-range classification threshold proven"], paperEligible: false, paperBlockReason: "implementation unverified" },
  { id: "V08", name: "Wide-OR reduced", purpose: "Reduce size when OR is wide", impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN", missingInputs: ["risk-reduction rule proven on wide-OR sample"], paperEligible: false, paperBlockReason: "informational, unproven" },
  { id: "V09", name: "Gap-and-go", purpose: "Continuation through gap days", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", missingInputs: ["gap-day sample proof"], paperEligible: false, paperBlockReason: "implementation unverified" },
  { id: "V10", name: "Gap-fade / ORR", purpose: "Fade extended gaps back into range", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", missingInputs: ["separately confirmed fade trigger proof"], paperEligible: false, paperBlockReason: "implementation unverified" },
  { id: "V11", name: "False-breakout reversal / trap", purpose: "Trade the failure of a break", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "PROOF_ELIGIBLE", missingInputs: ["verification wiring", "later reversal trigger confirmation rule"], paperEligible: false, paperBlockReason: "implementation unverified — reversal stop math fix (E3) pending" },
  { id: "V12", name: "Pullback retest", purpose: "Enter on retest after break", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "PROMOTED", missingInputs: [], paperEligible: true, paperBlockReason: "" },
  { id: "V13", name: "Second-chance re-entry", purpose: "Re-entry after a failed first attempt", impl: "PARTIAL", data: "AVAILABLE", proof: "PROOF_ELIGIBLE", missingInputs: ["fresh-acceptance rule after first failure", "current restrictions review"], paperEligible: false, paperBlockReason: "partial implementation" },
  { id: "V14", name: "Post-result", purpose: "Result-day specific behaviour", impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN", missingInputs: ["verified company-results calendar"], paperEligible: false, paperBlockReason: "planned only; verified results-day data unavailable" },
  { id: "V15", name: "PDH/PDL breakout", purpose: "Prior-day level breaks", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", missingInputs: ["PDH/PDL family proof (planned M4 of context-native plan)"], paperEligible: false, paperBlockReason: "implementation unverified" },
  { id: "V16", name: "Expiry-day", purpose: "Weekly expiry behaviour", impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN", missingInputs: ["verified expiry calendar"], paperEligible: false, paperBlockReason: "planned only; verified expiry data unavailable" },
  { id: "V17", name: "Afternoon range breakout", purpose: "Separate afternoon range/stats — never reuses stale morning levels", impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN", missingInputs: ["separate afternoon range statistics"], paperEligible: false, paperBlockReason: "planned only; recorded assessment is research-only" },
  { id: "V18", name: "Extension no-chase", purpose: "Continue trends without chasing extensions", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", missingInputs: ["extension-threshold proof"], paperEligible: false, paperBlockReason: "implementation unverified" },
];

/* ---------- adaptive ORB operating mode ----------
 * The saved records do not establish a deployed profile, so the honest state is
 * shadow observation: the 18 entries are named assessments, not 18 approved strategies.
 */
export const ADAPTIVE_ORB_MODE = {
  mode: "SHADOW_OBSERVE" as "OFF" | "SHADOW_OBSERVE" | "PAPER_PROFILE",
  label: "Shadow — observing only",
  note: "These are 18 named assessments, not 18 proven and approved strategies. The saved records do not establish a deployed adaptive profile; shadow observation cannot offer paper tickets.",
};

/* ---------- six setup templates (adaptive investigation paths · docs/afre) ----------
 * Templates are the supported ways to investigate/form a candidate. They are a
 * DIFFERENT thing from the 18 assessments (which describe situations).
 */
export const SETUP_TEMPLATES: { id: string; plain: string }[] = [
  { id: "FIRST_BREAK", plain: "the first confirmed break of the opening range" },
  { id: "ACCEPTANCE", plain: "price holding accepted beyond the broken level" },
  { id: "RETEST_HOLD", plain: "a retest of the broken level that holds" },
  { id: "GAP_FADE", plain: "a separately confirmed move back against the opening gap" },
  { id: "RECLAIM", plain: "a failed break reclaimed in the opposite direction" },
  { id: "PD_LEVEL_BREAK", plain: "a close beyond the prior day's high or low" },
];

/* ---------- adaptive policy restrictions (fixed · docs/afre/OPERATIONS) ---------- */
export const ADAPTIVE_POLICY = {
  reEntry: "No re-entry — a second-chance assessment describes the situation; it never grants another paper trade.",
  note: "Fixed adaptive-policy restrictions apply regardless of assessment outcome. A detected setup is not permission.",
};

/* ---------- paper desk: quantity & sizing (repo sends quantity: 1) ---------- */
export const SIZING_NOTE = {
  quantity: 1,
  basis: "fixed quantity 1 — automatic sizing is not implemented; risk basis stays with the stop-distance model and simulated float",
  planned: "capital-based sizing, partial profit-taking and trailing exits remain PLANNED — shown, never implied active",
};

/* ---------- saved research runs & export (Timing Lab v1.97 family) ---------- */
export const SAVED_RUNS: SavedRun[] = [
  { id: "run-2026-11-18-041", scope: "7 fixtures · OR family", window: "09:20 / 15m", dates: "2024-01-02 → 2026-10-30", status: "COMPLETED", netR: 1.84, note: "after-cost net; best run still below promotion threshold", exportPath: "GET /api/v1/orb/timing-research/runs/run-2026-11-18-041/export.csv" },
  { id: "run-2026-11-12-033", scope: "ALPHAMOT · OR-15 × 1m", window: "09:20 / 15m", dates: "2024-01-02 → 2026-10-30", status: "COMPLETED", netR: -0.42, note: "after-cost net — ranks below baseline; negative findings kept, not deleted", exportPath: "GET /api/v1/orb/timing-research/runs/run-2026-11-12-033/export.csv" },
  { id: "run-2026-11-05-027", scope: "CRDEOIL · OR-30 × 5m", window: "09:30 / 30m", dates: "2024-01-02 → 2026-10-30", status: "PARTIAL", netR: null, note: "insufficient completed outcomes — net not computed; rerun when sample matures", exportPath: "GET /api/v1/orb/timing-research/runs/run-2026-11-05-027/export.csv" },
  { id: "run-2026-10-28-019", scope: "BETASTL · gap-fade ORR", window: "09:25 / 15m", dates: "2024-01-02 → 2026-10-30", status: "FAILED", netR: -1.31, note: "failed idea — kept with exact sample/settings tested; do not re-test blindly", exportPath: "GET /api/v1/orb/timing-research/runs/run-2026-10-28-019/export.csv" },
];

/* ---------- Understand ORB — 9-box simple flow (docs/ORB_SIMPLE_FLOW.md) ---------- */
export const HELP_FLOW: FlowBox[] = [
  { n: 1, box: "Data in", plain: "Read saved stock price files (CSV) → candles", status: "BUILT" },
  { n: 2, box: "Data check", plain: "9 safety checks; bad data → WAIT", status: "BUILT" },
  { n: 3, box: "Study market", plain: "Indicators + ORB + levels + trend (49/94 live)", status: "PARTIAL" },
  { n: 4, box: "Check memory", plain: "Seen before? What happened last time? (needs 30 outcomes to mature)", status: "PARTIAL" },
  { n: 5, box: "Ask other brains", plain: "Kronos forecast + Gemini/Grok review — advice only", status: "BUILT" },
  { n: 6, box: "Find disagreements", plain: "Votes conflict? → reduce confidence", status: "BUILT" },
  { n: 7, box: "Safety check", plain: "Entry/stop/target sensible? Enough proof?", status: "BUILT" },
  { n: 8, box: "Show result", plain: "WAIT / WATCH / PAPER-CANDIDATE on screen", status: "BUILT" },
  { n: 9, box: "Human decides", plain: "You approve → paper trade recorded (needs usage)", status: "BUILT" },
];

/* ---------- why a rule exists (original reasoning, kept visible) ---------- */
export const WHY_RULES = [
  { rule: "G1 — identity & session gate", why: "Commodity roll/settlement mismatches once produced a phantom setup; identity is now verified before anything else (see CRDEOIL fixture)." },
  { rule: "G2 — frozen data snapshot", why: "Decisions must be reproducible: the candle set is frozen and fingerprinted (D2) so later replay cannot rewrite what was seen." },
  { rule: "G3 — closed candles only", why: "Forming candles once produced premature breakouts; only completed candles count as evidence." },
  { rule: "G4 — proof before paper", why: "A ticket without eligible historical proof is gambling with extra steps; proof folds gate the paper offer." },
  { rule: "G5 — costs before ranking", why: "A result can rank first and still lose after spread + slippage + impact + brokerage (see cost strip)." },
  { rule: "G6 — reduce-only arbiter", why: "Engines used to print competing finals; the D6 arbiter can only reduce, never inflate, a band." },
  { rule: "G7 — human approval", why: "No automated order path exists by design; research-only envelope is enforced at the capability layer, not by UI promise." },
];

/* ---------- archived decision rules (1–50) ---------- */
const F = {
  vix: "Volatility regime", or: "Opening range", gap: "Gap / open", index: "Benchmark & flow",
  time: "Time / calendar", deriv: "Derivatives", micro: "Market structure",
};
export const RULES: RuleRow[] = [
  { id: 1, family: F.vix, condition: "VIX coma", threshold: "< 12", requiredFeed: "Official VIX", disposition: "ARCHIVED", proof: "no incremental value (2025 audit)" },
  { id: 2, family: F.vix, condition: "VIX normal", threshold: "12–20", requiredFeed: "Official VIX", disposition: "ARCHIVED", proof: "baseline regime row" },
  { id: 3, family: F.vix, condition: "VIX elevated", threshold: "20–25", requiredFeed: "Official VIX", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 4, family: F.vix, condition: "VIX high", threshold: "25–32", requiredFeed: "Official VIX", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 5, family: F.vix, condition: "VIX kill-zone", threshold: "32–35 & rising", requiredFeed: "Official VIX", disposition: "CONFLICT_NEEDS_PROOF", proof: "two docs disagree" },
  { id: 6, family: F.vix, condition: "VIX crisis", threshold: "> 35", requiredFeed: "Official VIX", disposition: "ARCHIVED", proof: "harmful (2025 audit)" },
  { id: 7, family: F.vix, condition: "Volatility shock", threshold: "ΔVIX > +15% d/d", requiredFeed: "Official VIX", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 8, family: F.or, condition: "OR too wide", threshold: "> 2.0× ATR14", requiredFeed: "Candles", disposition: "ARCHIVED", proof: "no incremental value" },
  { id: 9, family: F.or, condition: "OR wide", threshold: "1.5–2.0× ATR14", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 10, family: F.or, condition: "OR normal", threshold: "0.8–1.5× ATR14", requiredFeed: "Candles", disposition: "ARCHIVED", proof: "baseline row" },
  { id: 11, family: F.or, condition: "OR narrow", threshold: "< 0.6× ATR14", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 12, family: F.or, condition: "OR compression", threshold: "NR7-OR overlap", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 13, family: F.or, condition: "First-bar anomaly", threshold: "range > 3× median bar", requiredFeed: "Candles", disposition: "CONFLICT_NEEDS_PROOF", proof: "docs conflict" },
  { id: 14, family: F.or, condition: "OR straddling PDC", threshold: "PDC inside OR", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 15, family: F.gap, condition: "Extreme gap up/down", threshold: "|gap| > 3%", requiredFeed: "PDC reference", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 16, family: F.gap, condition: "Moderate gap", threshold: "1–3%", requiredFeed: "PDC reference", disposition: "ARCHIVED", proof: "baseline row" },
  { id: 17, family: F.gap, condition: "Flat open", threshold: "|gap| < 0.3%", requiredFeed: "PDC reference", disposition: "ARCHIVED", proof: "no incremental value" },
  { id: 18, family: F.gap, condition: "GIFT-open divergence", threshold: "GIFT move vs NSE open sign", requiredFeed: "GIFT index feed", disposition: "BLOCKED_NEEDS_AUDIT", proof: "feed readiness gap" },
  { id: 19, family: F.gap, condition: "Extreme index gap", threshold: "|Nifty gap| > 0.8%", requiredFeed: "Index open", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 20, family: F.gap, condition: "Ex-dividend day", threshold: "amount > 0.5% close", requiredFeed: "Corporate actions", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 21, family: F.index, condition: "Nifty aligned", threshold: "same sign as stock OR break", requiredFeed: "Index candles", disposition: "ARCHIVED", proof: "baseline row" },
  { id: 22, family: F.index, condition: "Nifty conflict", threshold: "opposite sign", requiredFeed: "Index candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 23, family: F.index, condition: "Nifty mid-range", threshold: "inside own OR", requiredFeed: "Index candles", disposition: "ARCHIVED", proof: "no incremental value" },
  { id: 24, family: F.index, condition: "Sector divergence", threshold: "|Δ| > 1% vs stock", requiredFeed: "Sector index", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 25, family: F.index, condition: "Volume pass", threshold: "RVOL ≥ 1.5 at break", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "proof-eligible via V04 (proof-bound)" },
  { id: 26, family: F.index, condition: "Volume fail", threshold: "RVOL < 1.0 at break", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 27, family: F.index, condition: "Climax w/o follow-through", threshold: "RVOL > 3 & close weak", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 28, family: F.index, condition: "Post-break dry-up", threshold: "RVOL < 0.7 within 5 bars", requiredFeed: "Candles", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 29, family: F.time, condition: "Early window", threshold: "entry < 09:30", requiredFeed: "Clock", disposition: "ARCHIVED", proof: "no incremental value" },
  { id: 30, family: F.time, condition: "Prime window", threshold: "09:30–10:30", requiredFeed: "Clock", disposition: "ARCHIVED", proof: "baseline row" },
  { id: 31, family: F.time, condition: "Late window", threshold: "10:30–12:00", requiredFeed: "Clock", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 32, family: F.time, condition: "Past cutoff", threshold: "> 14:30", requiredFeed: "Clock", disposition: "ARCHIVED", proof: "policy row (paper semantics)" },
  { id: 33, family: F.time, condition: "Time-stop", threshold: "15:00 flat", requiredFeed: "Clock", disposition: "ARCHIVED", proof: "policy row (paper semantics)" },
  { id: 34, family: F.time, condition: "Result day", threshold: "earnings today", requiredFeed: "Event calendar", disposition: "RESEARCH_CANDIDATE", proof: "unproven; gates D6 (see DELTACEM)" },
  { id: 35, family: F.time, condition: "Result D-1", threshold: "earnings tomorrow", requiredFeed: "Event calendar", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 36, family: F.time, condition: "RBI policy day", threshold: "policy at 10:00", requiredFeed: "Event calendar", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 37, family: F.time, condition: "Budget / election", threshold: "special session", requiredFeed: "Event calendar", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 38, family: F.time, condition: "Weekly expiry", threshold: "Thu (weekly)", requiredFeed: "Calendar", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 39, family: F.time, condition: "Monthly expiry", threshold: "last Tue", requiredFeed: "Calendar", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 40, family: F.deriv, condition: "PCR extreme", threshold: "> 1.3 or < 0.7 (scope-labelled)", requiredFeed: "Option chain", disposition: "CONFLICT_NEEDS_PROOF", proof: "denominator policies conflict" },
  { id: 41, family: F.deriv, condition: "Max-pain proximity", threshold: "< 0.25% from max pain", requiredFeed: "Option chain", disposition: "RESEARCH_CANDIDATE", proof: "unproven; max pain ≠ magnet" },
  { id: 42, family: F.deriv, condition: "OI wall at target", threshold: "OI max at target strike", requiredFeed: "Option chain", disposition: "RESEARCH_CANDIDATE", proof: "concentration ≠ S/R" },
  { id: 43, family: F.deriv, condition: "Basis extreme", threshold: "|basis| > 75 bps", requiredFeed: "Futures", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 44, family: F.deriv, condition: "FII crowding", threshold: "FII OI proxy > p90", requiredFeed: "Participant files", disposition: "BLOCKED_NEEDS_AUDIT", proof: "EOD-lag feed" },
  { id: 45, family: F.deriv, condition: "F&O ban", threshold: "ban list member", requiredFeed: "Exchange file", disposition: "ARCHIVED", proof: "policy row" },
  { id: 46, family: F.micro, condition: "ASM / GSM / T2T", threshold: "stage ≥ 1", requiredFeed: "Exchange file", disposition: "ARCHIVED", proof: "policy row" },
  { id: 47, family: F.micro, condition: "Narrow circuit", threshold: "band ≤ 5%", requiredFeed: "Exchange file", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 48, family: F.micro, condition: "Illiquidity", threshold: "ADV < ₹5cr", requiredFeed: "Candles", disposition: "ARCHIVED", proof: "policy row" },
  { id: 49, family: F.micro, condition: "Chop", threshold: "ADX(14) < 15", requiredFeed: "Candles (derived)", disposition: "RESEARCH_CANDIDATE", proof: "unproven" },
  { id: 50, family: F.micro, condition: "Edge decay / sample weakness", threshold: "rolling expectancy < 0 & n < 100", requiredFeed: "Proof store", disposition: "RESEARCH_CANDIDATE", proof: "monitored" },
];

/* ---------- BUILD-7 / BUILD-10 playbook & parameters ---------- */
export const PLAYBOOK = {
  id: "PB-ORB-CORE", version: "v0.4.1", status: "ACTIVE_FROZEN",
  scope: "F&O equity · OR-breakout family (V01/V12) · NSE cash-session profile",
  selectorDependency: "Requires the historical selector that produced the shortlist for backtests (shortlist-conditioned)",
  timingFit: "15/5 & 10/5 lead exploratory rank — CONTEXT_DEPENDENT, not frozen",
  supportedSignals: ["Breakout long/short (closed confirmation)", "Retest long/short"],
  favorable: "Trend-day regime: gap + participation + benchmark aligned",
  hostile: "Compression regime; VIX kill-zone (research candidate); result day (gated)",
  proofHashes: "config#b41d… · data#e07f… · code#a9c3… (fixture receipts)",
  proofPeriods: "2024-01 → 2026-06 (train/validation/WF), holdout 2026-07 → 2026-09 untouched",
  knownFailures: "Failed-break cascades on narrow-circuit days; roll-week basis noise (commodity excluded from this scope)",
  drift: "Rolling 60-session expectancy −0.02R vs proof-period +0.17R — inside tolerance, monitored",
  lifecycle: ["research", "challenger", "proof-eligible", "promoted", "active", "degraded", "retired", "invalidated"],
  params: [
    { k: "Entry method", v: "Stop-order at ORH/ORL + buffer" },
    { k: "Buffer", v: "0.05% of price (2 ticks min)" },
    { k: "Close requirement", v: "5-min close beyond level (no wick-only triggers)" },
    { k: "Volume requirement", v: "RVOL ≥ 1.5 at trigger (proof-bound via V04)" },
    { k: "VWAP requirement", v: "None (V05 rejected: no incremental value)" },
    { k: "Retest window", v: "≤ 45 min after break; one retest" },
    { k: "Stop model", v: "Structure stop: OR midpoint / invalidation level" },
    { k: "Targets", v: "T1 = 1R (50% off, paper-policy), T2 = trail 1×ATR(14,5m)" },
    { k: "Risk:Reward", v: "Planned 1:1.5 at entry; realised net expectancy +0.17R (proof period)" },
    { k: "No-chase", v: "Skip if price > 0.3% beyond level at signal time" },
    { k: "Cutoff", v: "No new entries after 14:30" },
    { k: "Signal expiry", v: "Untriggered orders lapse after 15 min" },
    { k: "Holding / flat", v: "Time-stop 15:00 — always flat (paper-policy semantic)" },
    { k: "Max re-entry", v: "1 (second-chance playbook governs the re-entry)" },
    { k: "Costs / slippage", v: "0.06% round-trip + 1 tick slippage assumption (simulation)" },
    { k: "Liquidity assumption", v: "Fill ≤ 25% of 1-min bar volume" },
  ],
  metricsUniverse: "POST_E3_FIX metric identity — PRE_E3_FIX rows are shown separately and never merged",
};

/* ---------- BUILD-8 proof ---------- */
export const PROOF = {
  folds: [
    { name: "Train", period: "2024-01 → 2025-06", netR: 0.21, trades: 1104 },
    { name: "Validation", period: "2025-07 → 2025-12", netR: 0.15, trades: 512 },
    { name: "Walk-forward (6 folds)", period: "2026-01 → 2026-06", netR: 0.13, trades: 598 },
    { name: "Holdout (untouched)", period: "2026-07 → 2026-09", netR: 0.11, trades: 291 },
  ],
  searchSize: 4096,
  multipleTesting: "Deflated Sharpe + White reality-check applied; surviving configs: 9 of 4096",
  concentration: "Top-decile days contribute 31% of net R — outlier risk flagged",
  censored: "38 outcomes censored (halt/illiquidity) — kept censored, not dropped",
  versions: "dataset v2026.09 · profile NSE_EQ v2026.10 · code a9c3f2",
  ablations: [
    { feature: "Volume-confirm (V04)", delta: "+0.06R vs baseline", verdict: "incremental" },
    { feature: "VWAP filter (V05)", delta: "−0.01R vs baseline", verdict: "no value (rejected)" },
    { feature: "Narrow-CPR gate", delta: "insufficient source", verdict: "NO-GO result stands — never rewritten as 'narrow CPR guarantees expansion'" },
  ],
  lane: "Discover → Prove → Playbook → Decide → Paper (distinct stages; display ≠ validation)",
};

/* ---------- BUILD-9 analogs ---------- */
export const ANALOGS = {
  rawNeighbors: 47,
  independentEpisodes: 12,
  corpusCutoff: "2026-09-30 (manifest #m9f2)",
  note: "Similarity is NOT a probability. Sparse/OOD states are prominent; failures retained.",
  cases: [
    { date: "2026-08-19", inst: "DEMO-A", context: "Gap +3.8% into weekly high; RVOL 2.0", match: "gap, RVOL, OR width", mismatch: "benchmark opposed", sim: 0.81, regime: "trend", outcome: "+1.8R (matured)" },
    { date: "2026-07-02", inst: "DEMO-B", context: "Gap +4.4% into H1; RVOL 2.4", match: "gap, RVOL", mismatch: "no opposing level", sim: 0.74, regime: "trend", outcome: "−1.0R (matured)" },
    { date: "2026-05-27", inst: "DEMO-C", context: "Gap +3.1% mid; RVOL 1.8", match: "gap size", mismatch: "compression regime", sim: 0.69, regime: "range", outcome: "mixed (2 legs)" },
    { date: "2026-04-14", inst: "DEMO-D", context: "Gap +2.9%; RVOL 1.6", match: "gap", mismatch: "RVOL lower, no level", sim: 0.55, regime: "unclear", outcome: "censored (halt)" },
  ],
};

/* ---------- advisors + BUILD-12 ML ---------- */
export const ADVISORS = [
  { name: "Kronos", status: "NOT_RUN", note: "Not run this session — honest absence, not an error" },
  { name: "Gemini", status: "MOCK", note: "MOCK review output: 'OR break vs H1 tension is the live question.' Mock outputs never look like real independent votes." },
  { name: "Grok", status: "UNAVAILABLE", note: "Adapter present; provider unreachable in DEMO (no credentials in prototype)" },
  { name: "Twin", status: "NOT_REGISTERED", note: "Not registered in the repository registry — no fabricated row" },
];

export const ML_PANEL = {
  model: "ORB-FAIL-PROBE", version: "v0.3",
  target: "P(failed break within 60 min | confirmed breakout) — named event/horizon",
  promoted: false,
  brier: 0.241, baselineBrier: 0.252,
  logLoss: 0.512, support: 1842,
  ranges: { train: "2024-01→2025-12", calib: "2026-01→2026-05", test: "2026-06→2026-09" },
  calibration: "Reliability bins within ±0.04 of diagonal on test (fixture receipt)",
  drift: "Input drift watch: RVOL distribution shifted p10→p18 since 2026-09 (monitor)",
  ood: "OOD guard: gap > 4.5% days excluded from training — flagged at inference",
  verdict: "NOT PROMOTED — champion/challenger is offline governance; header shows NO confidence gauge by design",
};

/* ---------- BUILD-13 paper tickets ---------- */
export const TICKETS: Ticket[] = [
  { id: "PT-2041", symbol: "DEMO-A", state: "MATURED_WIN", snapshot: "snap#1c9f", approvedBy: "human:analyst-1 (explicit)", entry: 1019.6, exit: 1033.4, costs: 0.06, netR: 1.4, mae: -0.3, mfe: 1.6, horizon: "+6 candles", maturity: "matured 10-22", note: "Outcome recorded against the ORIGINAL snapshot — never rewritten." },
  { id: "PT-2043", symbol: "DEMO-B", state: "MATURED_LOSS", snapshot: "snap#2b71", approvedBy: "human:analyst-1 (explicit)", entry: 493.8, exit: 488.2, costs: 0.06, netR: -1.0, mae: -1.2, mfe: 0.2, horizon: "+6 candles", maturity: "matured 10-22", note: "Failure retained in reliability corpus." },
  { id: "PT-2044", symbol: "DEMO-C", state: "NO_FILL", snapshot: "snap#3e02", approvedBy: "human:analyst-2 (explicit)", entry: 746.2, exit: null, costs: null, netR: null, mae: null, mfe: null, horizon: "—", maturity: "closed unfilled", note: "No-fill is NOT no-setup; nothing was learned about the plan itself." },
  { id: "PT-2046", symbol: "DEMO-A", state: "PENDING", snapshot: "snap#4aa7", approvedBy: "human:analyst-1 (explicit)", entry: null, exit: null, costs: null, netR: null, mae: null, mfe: null, horizon: "+3/+6/+12 candles", maturity: "pending (not a win or loss)", note: "Pending outcomes are neither wins nor losses." },
  { id: "PT-2039", symbol: "DEMO-D", state: "EXPIRED_BLOCKED", snapshot: "snap#0f31", approvedBy: "—", entry: null, exit: null, costs: null, netR: null, mae: null, mfe: null, horizon: "—", maturity: "ticket expired 10:05", note: "Recording blocked: expired ticket + stale server state. Duplicate submissions prevented." },
];

/* ---------- BUILD-14 / source health ---------- */
export const SOURCES: SourceHealthRow[] = [
  { provider: "Exchange feed (demo)", category: "Equity 1-min candles", mode: "REALTIME", fields: "OHLCV", quality: "good", freshness: "10:22:04 (18s)", pit: "n/a (realtime)", gap: "none", affected: "chart, context, events", data: "AVAILABLE" },
  { provider: "EOD store", category: "Prior-session equity EOD", mode: "EOD_RECONSTRUCTED", fields: "OHLCV, settlement", quality: "good", freshness: "yesterday 16:10", pit: "as-known-then preserved", gap: "none", affected: "prev-session, CPR, PDH/PDL", data: "AVAILABLE" },
  { provider: "Options feed", category: "NSE option chain", mode: "REALTIME", fields: "quotes/OI/IV", quality: "degraded (stale cells marked)", freshness: "10:14:32 (8 min stale)", pit: "historical chain UNAVAILABLE", gap: "no historical chain source — verified historical Greeks impossible", affected: "IV/Greeks history, advanced GEX", data: "STALE" },
  { provider: "FII flow file", category: "Participant positioning", mode: "EOD_RECONSTRUCTED", fields: "participant OI", quality: "unknown", freshness: "T-1", pit: "EOD only", gap: "source-readiness gap (rule 44 BLOCKED)", affected: "FII-crowding rule", data: "UNAVAILABLE" },
  { provider: "MCX settlement file", category: "Commodity settlement", mode: "EOD_RECONSTRUCTED", fields: "settlement, OI", quality: "conflict flagged", freshness: "yesterday 23:55", pit: "revision-tracked", gap: "close vs settlement mismatch unresolved (CRDEOIL)", affected: "commodity identity, commodity playbook", data: "SUSPECT" },
  { provider: "Event calendar", category: "Earnings / macro", mode: "HISTORICAL_PIT", fields: "scheduled events", quality: "good", freshness: "08:30 today", pit: "publication-time aware", gap: "unverified news chatter NOT an event source", affected: "event context, D6 gates", data: "AVAILABLE" },
];

export const NETWORK_NOTE =
  "On network loss: panels retain last-known content visibly STALE with timestamps; simulated writes are blocked while disconnected. Refresh/revision creates a NEW snapshot — AS_KNOWN_THEN is never overwritten by AS_REVISED_NOW.";

/* ---------- BUILD-0..14 explorer ---------- */
export const STAGES: BuildStage[] = [
  { id: "BUILD-0", title: "Baseline / regression lock", plain: "What must not break.", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "PROMOTED", owner: "platform core", upstream: "requirements ledger", consumers: "CI, every stage", missing: "—", authority: "read-only audit" },
  { id: "BUILD-1", title: "Candidate intake / provenance", plain: "What to study and why.", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "PROMOTED", owner: "intake producer", upstream: "selectors, manual entry, Trendforge adapter (labelled)", consumers: "identity, everything downstream", missing: "Trendforge integration is a labelled adapter, not a verified button", authority: "shortlist ≠ trade list" },
  { id: "BUILD-2", title: "Instrument / session / contract", plain: "Which market identity applies.", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "PROMOTED", owner: "identity resolver", upstream: "intake, calendars, commodity profiles", consumers: "all panels", missing: "—" , authority: "profiles, never inferred expiry" },
  { id: "BUILD-3", title: "Previous completed session", plain: "Reconstruct trusted prior facts.", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "PROMOTED", owner: "session reconstructor", upstream: "EOD store, calendars", consumers: "context, chart overlays, D6", missing: "conflict path exercised (GAMMAPHARM)", authority: "conflicts shown, never averaged" },
  { id: "BUILD-4", title: "Context / hypotheses", plain: "Understand the situation and alternatives.", impl: "PARTIAL", data: "DEGRADED", proof: "RESEARCH_CANDIDATE", owner: "context engine + AFRE-D6", upstream: "identity, prior session, feeds", consumers: "D6, hypothesis board", missing: "historical chains (D), advanced inference (E)", authority: "facts ≠ inference ≠ hypothesis", submodules: ["D0 lock", "A sources/events", "B futures", "C option chain", "D IV/Greeks", "E advanced inference", "F context/deliberation", "LOCK"] },
  { id: "BUILD-5", title: "Timing / clock / TF research", plain: "Compare supported opening & confirmation choices.", impl: "CODE_PRESENT_UNVERIFIED", data: "INSUFFICIENT_HISTORY", proof: "RESEARCH_CANDIDATE", owner: "timing lab", upstream: "historical candles, session profiles", consumers: "playbook compiler", missing: "per-instrument fit (SYNVOLT: 96 sessions)", authority: "CONTEXT_DEPENDENT states allowed" },
  { id: "BUILD-6", title: "Boundary / pattern / signal lifecycle", plain: "Identify what happened.", impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "PROMOTED", owner: "signal engine", upstream: "identity, OR state, confirmations", consumers: "chart receipts, D6", missing: "forming candles never evidence", authority: "closed-candle confirmation only" },
  { id: "BUILD-7", title: "Parameters / invalidation / paper-risk", plain: "Match a proven plan.", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "PROOF_ELIGIBLE", owner: "parameter research", upstream: "timing fit, signal family", consumers: "playbook compiler, D6", missing: "what-if isolation wired, UI drafts only", authority: "no slider mutates a frozen playbook" },
  { id: "BUILD-8", title: "Discovery / backtest / WF / holdout", plain: "Test whether findings survive.", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "PROOF_ELIGIBLE", owner: "discovery pipeline", upstream: "selector reconstruction, costs", consumers: "playbook compiler", missing: "frontend display is not validation", authority: "negative results retained" },
  { id: "BUILD-9", title: "Combination / analogs / memory", plain: "Compare independent historical situations.", impl: "PARTIAL", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", owner: "memory engine", upstream: "context vectors, corpus manifest", consumers: "D6 robustness", missing: "raw neighbors ≠ independent episodes (both shown)", authority: "similarity ≠ probability" },
  { id: "BUILD-10", title: "Frozen playbook compiler / lifecycle", plain: "Govern proven recipes.", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "PROMOTED", owner: "playbook compiler", upstream: "proof store", consumers: "D6, paper lifecycle", missing: "no one-click promotion from a good-looking backtest", authority: "frozen = immutable at runtime" },
  { id: "BUILD-11", title: "Evidence package / AFRE-D6", plain: "Present traceable arguments.", impl: "CODE_PRESENT_UNVERIFIED", data: "DEGRADED", proof: "RESEARCH_CANDIDATE", owner: "AFRE-D6 arbiter", upstream: "all evidence families", consumers: "decision column", missing: "robustness receipts partial", authority: "D6 owns final band" },
  { id: "BUILD-12", title: "Optional calibrated ML", plain: "Only proven additional predictive evidence.", impl: "PARTIAL", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", owner: "ML governance", upstream: "proof store, calibration", consumers: "advisory only", missing: "champion NOT promoted (legitimate state)", authority: "no fabricated confidence gauges" },
  { id: "BUILD-13", title: "Paper outcomes / feedback", plain: "Learn after outcomes mature.", impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "PROOF_ELIGIBLE", owner: "paper lifecycle", upstream: "approved simulated tickets", consumers: "reliability, offline eval", missing: "pending ≠ win/loss; no-fill ≠ no-setup", authority: "cannot auto-promote a playbook" },
  { id: "BUILD-14", title: "Adversarial / replay / CI / shadow", plain: "Verify integrated behavior.", impl: "PARTIAL", data: "AVAILABLE", proof: "RESEARCH_CANDIDATE", owner: "verification", upstream: "replay engine, CI", consumers: "audit section", missing: "test counts NOT invented here", authority: "no invented GREEN/LOCKED badges" },
];

export const AUDIT = {
  branch: "m4-d6-orchestration-redesign",
  headInspected: "29e9e12 (reference at brief time — VERIFY the current head; neither SHA claims to be the head)",
  manifest: "Read/coverage manifest: PARTIAL — navigation index + named specs inspected; never 'all files read'",
  tests: "Test/CI evidence: NOT INSPECTED in this prototype — no fabricated counts or badges",
  replayHash: "replay determinism receipt: fixture-seeded (demo)",
  blockers: ["Historical option-chain source absent (blocks D + E history)", "Commodity settlement audit open", "Timing per-instrument fits incomplete"],
  rollbacks: "Rollback capability: not inspected in this prototype",
};

/* ================= capability explorer additions ================= */

/** Stage-level warnings shown in the inline inspector (mock/demo caveats). */
export const STAGE_ALERTS: Record<string, string> = {
  "BUILD-11": "Not verified against production D6 authority (mock integration — MOCK_D6). Decision vocabulary is exercised, but no repository arbiter run is behind these receipts.",
  "BUILD-4": "Historical option chains absent — submodules D/E are design coverage, not wired capability.",
  "BUILD-12": "Champion model is deliberately NOT PROMOTED — a legitimate governance state, not a failure.",
  "BUILD-14": "No invented GREEN/LOCKED badges: CI evidence is not inspected in this prototype.",
};

/** Compact freshness board inside the capability explorer (maps repo source roles). */
export const EXPLORER_SOURCES: ExplorerSource[] = [
  { name: "TRENDFORGE", role: "Signed research intake (adapter)", freshness: "5s", freshnessPct: 96, status: "AVAILABLE", note: "Labelled adapter in prototype — not a verified button." },
  { name: "NSE_PRICE_FEED", role: "Equity 1-min OHLCV (realtime)", freshness: "18s", freshnessPct: 88, status: "DEGRADED", note: "Single-feed demo: degraded latency flagged, panels stay usable." },
  { name: "OPTIONS_CHAIN_PIT", role: "Historical point-in-time option chain", freshness: "2y+ stale (no source)", freshnessPct: 0, status: "UNAVAILABLE", note: "No historical chain source exists — IV/Greeks history stays explicitly unavailable, never silently zero." },
  { name: "COMMODITY_FUTURES", role: "MCX futures + settlement", freshness: "T-1 settlement, conflict open", freshnessPct: 42, status: "DEGRADED", note: "Close-vs-settlement mismatch (CRDEOIL) unresolved — commodity playbook BLOCKED_NEEDS_AUDIT." },
  { name: "BUDGET_CALENDAR", role: "Event / earnings calendar (PIT)", freshness: "08:30 today", freshnessPct: 91, status: "AVAILABLE", note: "Publication-time aware; unverified news chatter is not an event source." },
];

/** System dependency graph nodes (SVG layout coordinates, viewBox 960×340). */
export const DEP_NODES: DepNode[] = [
  { id: "trendforge", label: "TRENDFORGE", sub: "signed research intake", x: 24, y: 40, w: 168, health: "OK", detail: "Intake adapter: supplies candidate/research evidence with a signature. In this prototype it is a labelled adapter — the integration is not a verified button." },
  { id: "derivatives", label: "DERIVATIVES SERVICE", sub: "futures + option chain", x: 24, y: 150, w: 168, health: "DEGRADED", detail: "Futures feed fresh; option chain stale (8 min) and historical PIT chain unavailable. Its four metrics are one evidence family, not four confirmations." },
  { id: "budget", label: "BUDGET CALENDAR", sub: "events · publication-time aware", x: 24, y: 260, w: 168, health: "OK", detail: "Scheduled earnings/macro events with publication timestamps. Blocks result-day gates (e.g. DELTACEM SKIP_DAY research policy)." },
  { id: "signal", label: "SIGNAL ENGINE", sub: "OR boundary · pattern lifecycle", x: 400, y: 96, w: 176, health: "OK", detail: "Closed-candle confirmation only. Forming candles are never evidence; breakout/retest/reclaim receipts carry clock + values." },
  { id: "timing", label: "TIMING LAB / PROOF", sub: "offline lane · WF + holdout", x: 400, y: 232, w: 176, health: "DEGRADED", detail: "Walk-forward and holdout receipts per OR×TF cell. INSUFFICIENT_HISTORY cells are honest states (SYNVOLT: 96 sessions)." },
  { id: "d6", label: "AFRE / D6", sub: "authority decision arbiter", x: 688, y: 40, w: 168, health: "MOCK", detail: "Sole final-band authority (WAIT / WATCH / PAPER-CANDIDATE). In this prototype D6 runs as MOCK_D6: vocabulary and receipt shape only — never a production arbiter run." },
  { id: "paper", label: "PAPER OUTCOMES", sub: "audited lifecycle ledger", x: 688, y: 190, w: 168, health: "OK", detail: "Human-approved simulated tickets only. Outcomes mature later against the ORIGINAL snapshot; reliability is completed-only and reduce-only." },
];

export const DEP_EDGES: DepEdge[] = [
  { from: "trendforge", to: "signal", label: "signed candidates", health: "OK" },
  { from: "budget", to: "d6", label: "event gates", health: "OK" },
  { from: "derivatives", to: "signal", label: "context families", health: "DEGRADED" },
  { from: "signal", to: "d6", label: "evidence package", health: "OK" },
  { from: "timing", to: "d6", label: "frozen playbook / proof", health: "DEGRADED" },
  { from: "d6", to: "paper", label: "approval-gated write", health: "MOCK" },
];

/* ================= audited paper lifecycle (BUILD-13) ================= */
/* SHA-256-style receipts below are DETERMINISTIC FIXTURE STRINGS, not real hashes. */

export const AUDIT_TICKETS: AuditTicket[] = [
  {
    id: "PT-2051", symbol: "DEMO-A", name: "Alpha Motors Ltd (demo)", direction: "LONG", instrument: "NSE · EQ",
    inTime: "09:47:05 IST", outTime: "10:33:40 IST", orderType: "LIMIT", limitPrice: 1019.60, capital: "₹25,000 simulated float",
    evidenceHash: "0x89ab…cd01 · full: 9f2c4e8ab71d03ff5c2d9e14a6b80d7c3e5f129988aabbccddeeff0011223344",
    snapshotHash: "snap#1c9f · sha256:4c1d…88aa", approvalHash: "apr#7d20 · sha256:b19e…55c3",
    approval: "APPROVED", approvedBy: "human:analyst-1 (explicit)", state: "MATURED_WIN",
    netR: 1.4, mae: -0.3, mfe: 1.6, maturityPct: 100, horizon: "+6 candles", maturity: "matured 10-22",
    note: "Outcome recorded against the ORIGINAL snapshot — never rewritten.",
    steps: [
      { label: "Strategy validation", state: "DONE", detail: "PB-ORB-CORE v0.4.1 covers OR-breakout family; params frozen; scope includes F&O equity." },
      { label: "Risk model confirmation", state: "DONE", detail: "Stop 0.35×ATR below entry; size from simulated float; costs 0.06R modelled." },
      { label: "Execution snapshot", state: "DONE", detail: "D2 closed-candle snapshot snap#1c9f minted at decision time; snapshot_hash bound." },
      { label: "Human approval", state: "DONE", detail: "Explicit approval by human:analyst-1 (approval receipt apr#7d20)." },
      { label: "Simulated paper execution", state: "DONE", detail: "Local simulated fill recorded; no broker route exists anywhere in the graph." },
    ],
  },
  {
    id: "PT-2052", symbol: "DEMO-B", name: "Beta Steel Works (demo)", direction: "SHORT", instrument: "NSE · EQ",
    inTime: "09:41:10 IST", outTime: "10:12:30 IST", orderType: "LIMIT", limitPrice: 493.80, capital: "₹25,000 simulated float",
    evidenceHash: "0x77c1…9a04 · full: 1a55d9e02c7b4f8aa3d91c0e5b6277f4d8c90a1b2c3d4e5f60718293a4b5c6d7e",
    snapshotHash: "snap#2b71 · sha256:0e5f…31bc", approvalHash: "apr#8e11 · sha256:c27a…90d4",
    approval: "APPROVED", approvedBy: "human:analyst-1 (explicit)", state: "MATURED_LOSS",
    netR: -1.0, mae: -1.2, mfe: 0.2, maturityPct: 100, horizon: "+6 candles", maturity: "matured 10-22",
    note: "Failure retained in the reliability corpus — losses are never hidden.",
    steps: [
      { label: "Strategy validation", state: "DONE", detail: "PB-ORB-2ND-CHANCE v0.2.0-rc (challenger — proof-eligible, not promoted)." },
      { label: "Risk model confirmation", state: "DONE", detail: "Short-side stop above ORH; asymmetric size for challenger status." },
      { label: "Execution snapshot", state: "DONE", detail: "snap#2b71 minted; breakdown receipt 09:41 attached." },
      { label: "Human approval", state: "DONE", detail: "Explicit approval by human:analyst-1." },
      { label: "Simulated paper execution", state: "DONE", detail: "Simulated short recorded; stop-first conservative outcome ordering applied." },
    ],
  },
  {
    id: "PT-2053", symbol: "DEMO-A", name: "Alpha Motors Ltd (demo)", direction: "LONG", instrument: "NSE · EQ",
    inTime: null, outTime: null, inTimeReason: "awaiting approval — no fill clock exists yet", orderType: "LIMIT", limitPrice: 1021.20, capital: "₹25,000 simulated float",
    evidenceHash: "0x5d3e…f1b2 · full: 8b02f4c6a91d7e35b0c8a2f46d19e7b3c5a081d2e3f405162738495a6b7c8d9e0",
    snapshotHash: "snap#4aa7 · sha256:77b1…02ef", approvalHash: null,
    approval: "PENDING_APPROVAL", approvedBy: null, state: "PENDING",
    netR: null, mae: null, mfe: null, maturityPct: 75, horizon: "+3/+6/+12 candles", maturity: "pending (not a win or loss)",
    note: "Approval actions below are SIMULATED LOCAL actions on fixture data — no backend write exists.",
    steps: [
      { label: "Strategy validation", state: "DONE", detail: "PB-ORB-CORE v0.4.1; retest-long family; params frozen." },
      { label: "Risk model confirmation", state: "DONE", detail: "Stop below retest low; target schema +3/+6/+12 evaluation." },
      { label: "Execution snapshot", state: "DONE", detail: "snap#4aa7 minted; decision receipt bound to snapshot_hash." },
      { label: "Human approval", state: "PENDING", detail: "Awaiting explicit human decision: approve / request modification / reject." },
      { label: "Simulated paper execution", state: "BLOCKED", detail: "Blocked until approval completes — fail-closed by design." },
    ],
  },
  {
    id: "PT-2054", symbol: "DELTACEM", name: "Delta Cements (demo)", direction: "LONG", instrument: "NSE · EQ · F&O",
    inTime: null, outTime: null, inTimeReason: "rejected before fill — no fill clock exists", orderType: "LIMIT", limitPrice: 3922.00, capital: "₹25,000 simulated float",
    evidenceHash: "0x2f90…6e77 · full: 3d81a0c5e2f74b69d0c3a815f27e94b6a1d0c8e7f2345a6b7c8d9e0f1a2b3c4d5",
    snapshotHash: "snap#9c04 · sha256:aa30…71d9", approvalHash: null,
    approval: "REJECTED", approvedBy: "human:analyst-2 (explicit rejection)", state: "EXPIRED_BLOCKED",
    netR: null, mae: null, mfe: null, maturityPct: 0, horizon: "—", maturity: "closed rejected",
    note: "Result-day event gate: rejection recorded with reason — a rejection is research information too.",
    steps: [
      { label: "Strategy validation", state: "DONE", detail: "PB-ORB-CORE (event-gated) matched breakout family." },
      { label: "Risk model confirmation", state: "DONE", detail: "Standard sizing; result-day gate checked." },
      { label: "Execution snapshot", state: "DONE", detail: "snap#9c04 minted with event context attached." },
      { label: "Human approval", state: "BLOCKED", detail: "Reviewer invoked result-day gate: SKIP_DAY research policy — rejected." },
      { label: "Simulated paper execution", state: "SKIPPED", detail: "Never executed — pipeline stopped at approval (fail-closed)." },
    ],
  },
  {
    id: "PT-2055", symbol: "DEMO-C", name: "Gamma Pharma (demo)", direction: "LONG", instrument: "NSE · EQ",
    inTime: null, outTime: null, inTimeReason: "no fill — limit never touched", orderType: "LIMIT", limitPrice: 746.20, capital: "₹25,000 simulated float",
    evidenceHash: "0x01ab…83cd · full: 6c93e1a7d5b02f48c9a6e3d17b54f0829a6c5e4d3b2a1908f7e6d5c4b3a29180f",
    snapshotHash: "snap#3e02 · sha256:5d9c…b0a7", approvalHash: "apr#1f68 · sha256:e34b…72aa",
    approval: "APPROVED", approvedBy: "human:analyst-2 (explicit)", state: "NO_FILL",
    netR: null, mae: null, mfe: null, maturityPct: 100, horizon: "—", maturity: "closed unfilled",
    note: "No-fill is NOT no-setup; nothing was learned about the plan itself.",
    steps: [
      { label: "Strategy validation", state: "DONE", detail: "OR-breakout family; limit placed at plan price." },
      { label: "Risk model confirmation", state: "DONE", detail: "Standard sizing; costs reserved at approval." },
      { label: "Execution snapshot", state: "DONE", detail: "snap#3e02 minted." },
      { label: "Human approval", state: "DONE", detail: "Explicit approval by human:analyst-2." },
      { label: "Simulated paper execution", state: "SKIPPED", detail: "Limit never touched during horizon — closed unfilled, honestly labelled." },
    ],
  },
  {
    id: "PT-2056", symbol: "SYNVOLT", name: "SynVolt Energy (demo)", direction: "LONG", instrument: "NSE · EQ · non-F&O",
    inTime: null, outTime: null, inTimeReason: "modification requested — clock frozen", orderType: "LIMIT", limitPrice: 222.40, capital: "₹25,000 simulated float",
    evidenceHash: "0xb472…10de · full: 2b7d94a1c3e65f08b1a2d4c6e8f03759a4b6c8d0e2f4a6b8c0d2e4f6a8b0c2d4",
    snapshotHash: "snap#6b58 · sha256:c81e…94f2", approvalHash: null,
    approval: "MODIFY_REQUESTED", approvedBy: null, state: "PENDING",
    netR: null, mae: null, mfe: null, maturityPct: 40, horizon: "+3/+6/+12 candles", maturity: "modification requested",
    note: "Reviewer requested a wider stop (insufficient timing sample: 96 sessions). Ticket re-enters approval, not auto-execution.",
    steps: [
      { label: "Strategy validation", state: "DONE", detail: "No proven playbook covers SYNVOLT (out of PB-ORB-CORE scope) — challenger draft only." },
      { label: "Risk model confirmation", state: "PENDING", detail: "Reviewer flagged stop too tight for 96-session history — modification requested." },
      { label: "Execution snapshot", state: "DONE", detail: "snap#6b58 minted." },
      { label: "Human approval", state: "PENDING", detail: "Modification request open: ticket cannot be approved as-is." },
      { label: "Simulated paper execution", state: "BLOCKED", detail: "Blocked until a revised ticket passes approval." },
    ],
  },
  {
    id: "PT-2039", symbol: "DEMO-D", name: "Delta Cements (demo, stale)", direction: "LONG", instrument: "NSE · EQ · F&O",
    inTime: null, outTime: null, inTimeReason: "ticket expired before approval", orderType: "LIMIT", limitPrice: null, capital: "₹25,000 simulated float",
    evidenceHash: "0x00d4…a9f3 · full: 5e2a8c0b6d3f1947a8c5e1b04d9f2736a5c8e0b1d2f3a4b5c6d7e8f9a0b1c2d3",
    snapshotHash: "snap#0f31 · sha256:19aa…c04e", approvalHash: null,
    approval: "PENDING_APPROVAL", approvedBy: null, state: "EXPIRED_BLOCKED",
    netR: null, mae: null, mfe: null, maturityPct: 0, horizon: "—", maturity: "ticket expired 10:05",
    note: "Recording blocked: expired ticket + stale server state. Duplicate submissions prevented.",
    steps: [
      { label: "Strategy validation", state: "DONE", detail: "Playbook matched at intake time." },
      { label: "Risk model confirmation", state: "DONE", detail: "Sizing computed at intake time." },
      { label: "Execution snapshot", state: "BLOCKED", detail: "Server state went stale before snapshot mint — fail-closed." },
      { label: "Human approval", state: "BLOCKED", detail: "Expired eligibility: approval disabled by the store, not hidden." },
      { label: "Simulated paper execution", state: "BLOCKED", detail: "Never reachable — expiry precedes approval." },
    ],
  },
];

/* ================= hypothesis board pro (BUILD-4 F) ================= */

export const EVIDENCE_CARDS: Record<string, EvidenceCard[]> = {
  alphamot: [
    { id: "ec-1", title: "Technical alignment (long)", family: "Structure / MTF", leaning: "LONG", status: "GOOD", weight: "3 supporting · 0 opposing", detail: "Closed 5-min close above ORH with RVOL 2.1×; HTF trend intact; retest held." },
    { id: "ec-2", title: "Bullish momentum", family: "Momentum", leaning: "LONG", status: "GOOD", weight: "2 supporting · 1 opposing", detail: "Follow-through closes above ORH; late lagging MACD cross excluded from votes (lag vote)." },
    { id: "ec-3", title: "Derivatives positioning", family: "Futures / OI", leaning: "LONG", status: "MIXED", weight: "1 supporting · 1 opposing", detail: "Futures basis supportive; option chain stale (8 min) — chain cells marked, not hidden." },
    { id: "ec-4", title: "Historical analog mismatch", family: "Memory / 9C", leaning: "CONFLICT", status: "WEAK", weight: "analogs disagree", detail: "Two similar shapes resolved up, one down with volatility-OOD — similarity is not probability." },
    { id: "ec-5", title: "Macro / event uncertainty", family: "Events", leaning: "NEUTRAL", status: "UNRESOLVED", weight: "no scheduled event in window", detail: "No publication-time event inside the observation window; unverified chatter excluded." },
  ],
  betastl: [
    { id: "ec-1", title: "Failed breakdown (short case hurt)", family: "Structure", leaning: "CONFLICT", status: "WEAK", weight: "breakdown FAILED receipt", detail: "3 consecutive closes back above ORL invalidated the short; trap hypothesis strengthened." },
    { id: "ec-2", title: "Reclaim momentum", family: "Momentum", leaning: "LONG", status: "GOOD", weight: "2 supporting · 0 opposing", detail: "Reclaim close above ORH 501.60 with RVOL; second-chance challenger playbook applies." },
    { id: "ec-3", title: "Prior-session overhead", family: "Context", leaning: "SHORT", status: "MIXED", weight: "1 supporting · 1 opposing", detail: "PDL reclaim is supportive; PDH overhead still caps structure." },
    { id: "ec-4", title: "Analog memory", family: "Memory / 9C", leaning: "NEUTRAL", status: "UNRESOLVED", weight: "insufficient independent episodes", detail: "Neighbors share a source family — not independent confirmations." },
    { id: "ec-5", title: "Event calendar", family: "Events", leaning: "NEUTRAL", status: "GOOD", weight: "no result-day in window", detail: "Calendar clean through the observation window." },
  ],
  gammapharm: [
    { id: "ec-1", title: "Volume spike (unusual volume)", family: "Intake", leaning: "LONG", status: "MIXED", weight: "1 supporting · 1 opposing", detail: "RVOL high but prior-session source SUSPECT — one leg of the story is flagged." },
    { id: "ec-2", title: "OR breakout attempt", family: "Structure", leaning: "LONG", status: "UNRESOLVED", weight: "confirmation incomplete", detail: "Price near ORH but decision falls inside confirmation window; no closed proof yet." },
    { id: "ec-3", title: "Prior-session integrity conflict", family: "Prior session", leaning: "CONFLICT", status: "WEAK", weight: "two sources disagree", detail: "Conflict shown side-by-side, never averaged into one candle." },
    { id: "ec-4", title: "Analog memory", family: "Memory / 9C", leaning: "NEUTRAL", status: "NOT_APPLICABLE", weight: "corpus cutoff excludes this shape", detail: "No comparable episode — abstention is a first-class output." },
    { id: "ec-5", title: "Event calendar", family: "Events", leaning: "NEUTRAL", status: "GOOD", weight: "no scheduled event", detail: "Clean calendar; chatter excluded by policy." },
  ],
  deltacem: [
    { id: "ec-1", title: "Technical alignment (long)", family: "Structure", leaning: "LONG", status: "GOOD", weight: "2 supporting · 0 opposing", detail: "Breakout and retest receipts both closed and bound to snapshots." },
    { id: "ec-2", title: "Result-day gate", family: "Events", leaning: "CONFLICT", status: "WEAK", weight: "event blocks stronger guidance", detail: "Scheduled result inside window: D6 caps at WATCH; paper policy SKIP_DAY." },
    { id: "ec-3", title: "Derivatives positioning", family: "Futures / OI", leaning: "LONG", status: "MIXED", weight: "chain stale", detail: "Futures OK; chain staleness flagged on dependent cells." },
    { id: "ec-4", title: "Timing fit", family: "Timing lab", leaning: "LONG", status: "GOOD", weight: "OR-30 × 5-min cell supported", detail: "Timing matrix cell has sample support for this instrument family." },
    { id: "ec-5", title: "Macro uncertainty", family: "Events", leaning: "NEUTRAL", status: "UNRESOLVED", weight: "sector print pending", detail: "Monthly sector print not yet published — listed as watchpoint, not a vote." },
  ],
  epsilonfmg: [
    { id: "ec-1", title: "OR state", family: "Structure", leaning: "NEUTRAL", status: "UNRESOLVED", weight: "confirmation incomplete", detail: "Non-F&O stock: breakout receipt exists but confirmation cycle incomplete at decision time." },
    { id: "ec-2", title: "Derivatives intelligence", family: "Futures / OI", leaning: "NEUTRAL", status: "NOT_APPLICABLE", weight: "no F&O segment", detail: "Stock-specific derivatives N/A — rendered as dash with reason, never zeros." },
    { id: "ec-3", title: "Prior session", family: "Prior session", leaning: "LONG", status: "GOOD", weight: "1 supporting", detail: "Closing strength carried into today's open." },
    { id: "ec-4", title: "Analog memory", family: "Memory / 9C", leaning: "NEUTRAL", status: "WEAK", weight: "thin comparable set", detail: "Few episodes; abstention preferred over a fabricated read." },
    { id: "ec-5", title: "Event calendar", family: "Events", leaning: "NEUTRAL", status: "GOOD", weight: "clean window", detail: "No scheduled publication in the window." },
  ],
  crudeoil: [
    { id: "ec-1", title: "Breakout (pending close)", family: "Structure", leaning: "LONG", status: "UNRESOLVED", weight: "PENDING confirmation", detail: "Close above ORH seen intrabar; the confirmation candle had not closed at decision time." },
    { id: "ec-2", title: "Settlement reference mismatch", family: "Commodity identity", leaning: "CONFLICT", status: "WEAK", weight: "audit open", detail: "Close vs settlement mismatch unresolved — commodity playbook BLOCKED_NEEDS_AUDIT." },
    { id: "ec-3", title: "Overnight global cues", family: "Benchmark", leaning: "LONG", status: "MIXED", weight: "1 supporting · 1 opposing", detail: "Overnight strength supportive; session-anchor differences handled by commodity profile." },
    { id: "ec-4", title: "OI migration", family: "Futures / OI", leaning: "NEUTRAL", status: "MIXED", weight: "roll in progress", detail: "Contract roll: OI migration tracked; continuous-series caution labelled." },
    { id: "ec-5", title: "Event calendar", family: "Events", leaning: "NEUTRAL", status: "GOOD", weight: "no inventory print in window", detail: "No scheduled commodity report inside the window." },
  ],
  synvolt: [
    { id: "ec-1", title: "Breakout + retest (long)", family: "Structure", leaning: "LONG", status: "GOOD", weight: "2 supporting · 0 opposing", detail: "Closed breakout at 09:45 and held retest at 10:00 — receipts attached." },
    { id: "ec-2", title: "Playbook coverage", family: "Governance", leaning: "CONFLICT", status: "WEAK", weight: "out of proven scope", detail: "PB-ORB-CORE scope excludes SYNVOLT; a challenger cannot be borrowed silently." },
    { id: "ec-3", title: "Timing sample", family: "Timing lab", leaning: "CONFLICT", status: "WEAK", weight: "96 sessions only", detail: "INSUFFICIENT_HISTORY on the relevant OR×TF cells — no timing proof to borrow." },
    { id: "ec-4", title: "Volume profile", family: "Intake", leaning: "LONG", status: "MIXED", weight: "1 supporting · 1 opposing", detail: "RVOL supportive; liquidity depth unverified for non-F&O." },
    { id: "ec-5", title: "Event calendar", family: "Events", leaning: "NEUTRAL", status: "GOOD", weight: "clean window", detail: "No scheduled event; chatter excluded." },
  ],
};

export const NET_EXPECTATION: Record<string, NetExpectation> = {
  alphamot: { long: 0.8, short: -0.5, basis: "Conditional expectation sketch over required truths + failure sequences — a fixture label, NOT a forecast or probability." },
  betastl: { long: 0.4, short: -0.9, basis: "Failed-breakdown receipt flips the balance toward the reclaim thesis." },
  gammapharm: { long: 0.2, short: -0.2, basis: "Prior-session conflict keeps both sides thin — near-zero spread is the honest read." },
  deltacem: { long: 0.6, short: -0.4, basis: "Structure supportive; event gate caps how far the long side may carry." },
  epsilonfmg: { long: null, short: null, basis: "Not scored — confirmation incomplete and no derivatives family (dash + reason, never a invented number)." },
  crudeoil: { long: 0.3, short: -0.6, basis: "Pending confirmation + settlement audit cap the long side." },
  synvolt: { long: 0.5, short: -0.7, basis: "Structure long, governance short: scope + timing sample cap the long case." },
};

/** Shared 3-day observation template; {SYMBOL} is replaced per candidate. */
export const DEFAULT_OBSERVATION_WINDOWS: ObservationWindow[] = [
  {
    date: "2026-10-26 (Mon)", theme: "ORH retest & follow-through", window: "09:15–11:00 IST",
    watchpoints: [
      "First closed 5-min candle back inside OR after {SYMBOL} open — retest HELD or LOST",
      "RVOL on the retest candle vs breakout candle (≥0.7× supports continuation)",
      "Closed reclaim above ORH within first 30 min",
    ],
    invalidations: [
      "Two consecutive closed 5-min candles below ORL → long thesis invalidated",
      "Volatility-OOD flag fires (ATR above historical p90)",
    ],
  },
  {
    date: "2026-10-27 (Tue)", theme: "Confirmation cycle & memory", window: "09:15–10:30 IST",
    watchpoints: [
      "Confirmation-candle close vs ORH buffer (closed proof, not wick breach)",
      "Second retest holds above ORH → thesis STRENGTHENED",
      "Analog episode: log today's shape for the memory corpus (research lane)",
    ],
    invalidations: [
      "Failed break receipt: 3 consecutive closes back inside OR → bearish alternative takes lead",
      "Trap hypothesis confirmed by closed reclaim against direction",
    ],
  },
  {
    date: "2026-10-28 (Wed)", theme: "Outcome maturity & review", window: "09:15–15:30 IST (full session)",
    watchpoints: [
      "Pending paper tickets reach +3/+6/+12 candle evaluation marks",
      "Reliability corpus update (completed-only, reduce-only)",
      "Source-health drift on feeds used by the decision path",
    ],
    invalidations: [
      "Matured outcome against the ORIGINAL snapshot → thesis WEAKENED in review lane",
      "Any integrity conflict between sources → conflict shown, decision frozen",
    ],
  },
];

export const ALPHAMOT_OBSERVATION_WINDOWS: ObservationWindow[] = [
  {
    date: "2026-10-26 (Mon)", theme: "Earnings-confirmation window", window: "14:00–16:00 IST (post-result check)",
    watchpoints: [
      "Result publication timestamp vs decision snapshot (PIT guard)",
      "ORH breakout follow-through on closed 5-min candles",
      "Futures basis reaction to guidance language",
    ],
    invalidations: [
      "Gap-through-ORL on result open → long thesis invalidated at open",
      "Guidance cut flagged by the event source (publication-time aware)",
    ],
  },
  ...DEFAULT_OBSERVATION_WINDOWS.slice(1),
];

export function observationWindowsFor(candidateId: string, symbol: string): ObservationWindow[] {
  const base = candidateId === "alphamot" ? ALPHAMOT_OBSERVATION_WINDOWS : DEFAULT_OBSERVATION_WINDOWS;
  return base.map((w) => ({
    ...w,
    watchpoints: w.watchpoints.map((p) => p.replaceAll("{SYMBOL}", symbol)),
    invalidations: w.invalidations.map((p) => p.replaceAll("{SYMBOL}", symbol)),
  }));
}
