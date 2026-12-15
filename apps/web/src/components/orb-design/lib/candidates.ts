/**
 * Deterministic demo candidates. Every symbol is a SYNTHETIC fixture
 * ("DEMO" instruments) — real-looking but example-only, per the brief.
 * No named real instrument is implied to have any illustrated edge.
 */
import type {
  Candidate, ChartEvent, ChartScenario, ContextRow, D6Guidance, DerivativesSection,
  Hypothesis, HypothesisBoard, OverlayLevels,
} from "./types";
import { bollinger, clampOrWindow, clockOf, genCandles, vwapSeries, WP } from "./candles";

const r = (k: string, v: string, note?: string) => ({ k, v, note });
const sec = (
  key: string, title: string, axes: DerivativesSection["axes"], summary: string,
  rows: DerivativesSection["rows"], unavailableReason?: string,
): DerivativesSection => ({ key, title, axes, summary, rows, unavailableReason });

const ctx = (
  rows: Array<Partial<ContextRow> & Pick<ContextRow, "axis" | "state" | "relevance">>,
): ContextRow[] =>
  rows.map((x) => ({
    horizon: "intraday",
    sourceQuality: "observed (fixture receipt)",
    applicability: "APPLIES",
    frozen: "CURRENT_DEVELOPING",
    ...x,
  })) as ContextRow[];

/* =====================================================================
 * CANDIDATE 1 — ALPHAMOT · gap-up breakout approaching opposing level
 * =================================================================== */
const alphaWps: WP[] = [
  { m: 0, p: 1012.4 }, { m: 2, p: 1015.9 }, { m: 4, p: 1016.8 }, { m: 6, p: 1011.0 },
  { m: 9, p: 1008.2 }, { m: 13, p: 1013.4 }, { m: 15, p: 1011.6 }, { m: 20, p: 1009.8 },
  { m: 25, p: 1013.0 }, { m: 30, p: 1014.2 }, { m: 32, p: 1019.6, vb: 3.1 }, { m: 36, p: 1022.8 },
  { m: 42, p: 1025.4 }, { m: 47, p: 1026.2 }, { m: 50, p: 1025.8 }, { m: 52, p: 1017.4, vb: 1.9 },
  { m: 55, p: 1021.5 }, { m: 60, p: 1027.0 }, { m: 65, p: 1029.8 }, { m: 67, p: 1030.4 },
];
const alphaCandles = clampOrWindow(
  genCandles({ seed: 20261023, open: 1012.4, wps: alphaWps, decisionMinute: 67, baseVol: 62000, wick: 0.9, noise: 0.35 }),
  15, 1008.2, 1016.8, 4, 9,
);
const alphaVwap = vwapSeries(alphaCandles);

const alphaScenario: ChartScenario = {
  sessionOpenClock: "09:15", tickSize: 0.05, decisionMinute: 67, orEndMinute: 15,
  candles: alphaCandles,
  overlays: {
    orh: 1016.8, orl: 1008.2, orMid: 1012.5, pdh: 984.6, pdl: 955.4, pdc: 971.5, settlement: null,
    cpr: { pivot: 970.5, bc: 966.8, tc: 974.2 },
    structure: [{ key: "H1", price: 1031.8, note: "Validated prior swing high (daily structure) — opposing level 0.14% above last close" }],
    vwapSeries: alphaVwap,
    bollinger: bollinger(alphaCandles),
  },
  events: [
    { id: "ev-brk", kind: "BREAKOUT_LONG", minute: 32, label: "Breakout long", receipt: "09:47 — 5-min close 1019.60 > ORH 1016.80; RVOL 2.1×; buffer +2.80 (0.20×ATR); closed confirmation (not wick breach)." },
    { id: "ev-ret", kind: "RETEST_LONG", minute: 52, label: "Retest long", receipt: "10:07 — retest of ORH zone; low 1017.40 held (ORH ±0.06%); closed 1021.30; retest status: HELD." },
  ],
  orState: "BREAKOUT_CONFIRMED",
  orWidth: 8.6, orWidthAtr: 0.62, atr14: 13.9, volumeAvailable: true, barsSinceLock: 52,
};

const alphaD6: D6Guidance = {
  band: "WATCH",
  direction: null,
  asOf: "2026-10-23 10:22:00 IST",
  snapshot: "snap://DEMO/ALPHAMOT/2026-10-23T10:22+05:30#9f31c2a",
  strongestSupport: "Closed 5-min close above ORH 1016.80 at 09:47 with RVOL 2.1×; ORH retest at 10:07 held (low 1017.40, closed 1021.30).",
  strongestOpposition: "Validated structure resistance H1 1031.80 — last close 1030.40, signed distance −1.40 (−0.14%, ~28 ticks); approach decelerating.",
  dominantBlocker: "Acceptance above H1 1031.80 is unconfirmed; no-chase rule blocks chase-entries while within 0.5×ATR of an opposing level.",
  criticalMissing: [
    "Closed 5-min candle at/after 10:25 (current candle still forming — not evidence)",
    "RVOL persistence reading after 10:15",
    "Option-chain change-in-OI PCR refresh (quote stale since 10:14)",
  ],
  invalidation: "A 5-min close back below ORH 1016.80, or a failed retest closing below 1016.80.",
  expiry: "If neither acceptance nor invalidation is observed, guidance expires 11:30 IST.",
  nextObservation: "Next closed 5-min candle (10:25): a close > 1031.80 with RVOL ≥ 1.2 distinguishes acceptance from a sweep; a close < 1016.80 confirms failure.",
  robustness: "FRAGILE",
  evidenceQuality: "3 fact-backed receipts; 2 derive from the same candle series (one evidence family, not independent).",
  dataQuality: "Equity candles fresh as of 10:22; option-chain quote 10:14 (stale).",
  sampleSupport: "Timing fit CONTEXT_DEPENDENT for this instrument; active playbook covers the OR-breakout family.",
};

const alphaHyp: HypothesisBoard = {
  marketQuestion: "Is the gap-up OR breakout being accepted above the range — or is this a run into validated resistance H1 that fails?",
  leading: {
    id: "h-acc", role: "THESIS", lifecycle: "STRENGTHENED",
    statement: "Acceptance and continuation above H1 1031.80.",
    mechanism: "Gap +4.2% opened above the entire prior session; OR breakout with 2.1× participation; ORH retest held — buyers are defending the value area; acceptance above H1 would confirm continuation.",
    direction: "Long-biased research interest (not an order)", horizon: "Intraday — decision expiry 11:30 IST",
    requiredTruths: ["5-min closes hold above ORH 1016.80", "RVOL ≥ 1.2 persists through 10:35", "Closed acceptance above H1 1031.80"],
    supporting: [
      "Breakout candle 09:47 closed above ORH with RVOL 2.1×",
      "Retest 10:07 held at 1017.40 (within 0.06% of ORH)",
      "Price above session VWAP continuously since 09:47",
      "Nifty above its own OR midpoint (benchmark aligned)",
    ],
    opposing: [
      "Approach to H1 decelerating — 3-candle avg range 2.1 → 1.3 pts",
      "Upper wick 1030.80 on the 10:19 candle",
      "RVOL fading 2.1 → 1.4 → 1.1",
      "Option-chain positioning receipt stale since 10:14",
    ],
    missingEvidence: "No confirmation independent of the price series; derivatives receipt is stale.",
    regimeAssumption: "Trend-day regime (gap + participation). Would not apply in a compression regime.",
    expectedSequence: "hold above ORH → retest holds → acceptance above H1 → participation persists",
    failureSequence: "rejection wick at H1 → return inside OR → close below ORH → failed-break confirmation",
    invalidation: "5-min close below 1016.80.", expiry: "11:30 IST",
    misreadConsequence: "Reading an approach-to-resistance as acceptance overstates support for continuation.",
  },
  anti: {
    id: "h-trap", role: "ANTITHESIS", lifecycle: "ACTIVE",
    statement: "Failed break / liquidity trap at H1 1031.80.",
    mechanism: "ORH breakout runs into a validated swing high; late longs are trapped above VWAP; a sweep of 1030+ stops precedes rejection.",
    direction: "Short-biased research interest (not an order)", horizon: "Intraday — decision expiry 11:30 IST",
    requiredTruths: ["Rejection wick ≥ 0.4×ATR at H1", "5-min close back below ORH 1016.80", "Participation dries on the reclaim attempt"],
    supporting: ["Decelerating approach into H1", "RVOL fading 2.1 → 1.1", "Upper wick 1030.80 on 10:19"],
    opposing: ["No rejection wick ≥ 0.4×ATR yet", "Price still above session VWAP", "ORH retest held"],
    missingEvidence: "Needs the 10:25/10:30 closed candles to confirm or dismiss.",
    regimeAssumption: "Range/regression regime inside a gap day.",
    expectedSequence: "rejection at H1 → return inside range → failure confirmation",
    failureSequence: "acceptance above H1 with persistent RVOL",
    invalidation: "Closed acceptance above 1031.80.", expiry: "11:30 IST",
    misreadConsequence: "Treating every stall as a trap — a stall is not a trap without failure confirmation.",
  },
  alternates: [
    {
      id: "h-comp", role: "ALTERNATE", lifecycle: "WEAKENED",
      statement: "Sideways compression between ORH and H1.",
      mechanism: "Participation fades; price oscillates in the 1017–1031 band while neither side confirms.",
      direction: "Directionless", horizon: "Intraday",
      requiredTruths: ["Width of 1017–1031 band holds for ≥ 6 candles", "RVOL < 1.0"],
      supporting: ["RVOL fading toward 1.0"], opposing: ["Band not yet 6 candles old"],
      missingEvidence: "Needs more closed candles.", regimeAssumption: "Post-gap digestion.",
      expectedSequence: "narrowing overlap candles near VWAP",
      failureSequence: "either leading hypothesis confirms and this expires",
      invalidation: "Any confirmed break of 1016.80 or 1031.80.", expiry: "11:30 IST",
      misreadConsequence: "Chasing mid-band moves with no edge.",
    },
  ],
  nextObservation: "Next useful observation: the closed 5-min candles in the 10:25–10:35 window.",
  voiWindow: "An acceptance close > 1031.80 or an invalidating close < 1016.80 distinguishes the two leading hypotheses. Closes inside that band are uninformative for this question.",
  provenanceNote: "Argument graph: 4 supporting facts share one candle-series source — one evidence family, not four confirmations. Option-chain metrics would be independent but are stale.",
};

const alpha: Candidate = {
  id: "alphamot",
  symbol: "ALPHAMOT",
  name: "Alpha Motors Ltd (synthetic demo instrument)",
  kind: "EQUITY", venue: "NSE", scenarioTag: "Supportive gap-up with an opposing nearby level",
  scope: "ONLINE_SELECTED",
  intake: {
    reasons: [
      { code: "GAP_UP", label: "Major gap-up +4.2%", tone: "pos" },
      { code: "VOL", label: "Unusual volume (RVOL 2.1×)", tone: "info" },
      { code: "MANUAL", label: "Manual research interest", tone: "neutral" },
    ],
    selectedAt: "2026-10-23 08:47 IST", source: "Pre-market screen (demo selector v0.3) + manual",
    gapPct: 4.2, gapPctReason: null, gapRef: "vs PDC 971.50 (official close, unadjusted)",
    rvol: 2.1, rvolReason: null, rvolBasis: "vs 20-day same-minute median volume",
    intakeValidity: "Valid — identity resolved, reference close verified, no duplicates",
    orState: "Breakout confirmed (closed)", d6Band: "WATCH",
  },
  identity: {
    exchange: "NSE", segment: "Capital Market — cash", instrumentType: "Equity (EQ series)",
    contract: null, expiry: null, tickSize: 0.05, precision: 2, currency: "INR",
    lotMultiplier: "Market lot 1 share", timezone: "Asia/Kolkata (IST, UTC+5:30)",
    intervals: "09:15–15:30 continuous, no lunch break", openingAnchor: "09:15 opening price (pre-open auction order)", sessionClose: "15:30 (closing reference = last 30-min VWAP close, labelled separately)",
    calendarVersion: "NSE_EQ_CALENDAR v2026.10 (trading day verified)",
    commodityNotes: [], identityBlocker: null,
  },
  scenario: alphaScenario,
  prevSession: {
    date: "2026-10-22 (full completed session)", status: "AVAILABLE",
    o: 962.1, h: 984.8, l: 955.6, c: 971.5, volume: 4_210_000,
    closeVsSettlement: null,
    body: "+9.40 (+0.98%) — small green body", range: "29.20 (3.0% of close)",
    closeLocation: "54.5% of range (mid-range close)",
    completeness: "Complete — 375/375 one-minute intervals present",
    missingIntervals: "None",
    sourceBasis: "Official EOD close (basis: last traded price; settlement N/A for cash equity)",
    corporateActions: "None in the last 5 sessions",
    narrative: "Prior session opened flat, faded to 955.60 by 11:05, recovered through the afternoon and closed near mid-range at 971.50. Today opens +4.2% above the entire prior session — this candle is yesterday's completed exchange session, not its last intraday bar.",
    patternsAvailable: [
      "Bullish Harami (2-bar, completed 10-21 → 10-22) — historical priority 0.61, NOT a win probability",
      "Doji (10-22) — single-bar, informational only",
    ],
    patternsAbsent: [
      "Engulfing / Morning / Evening Star — 3-candle relations not present",
      "Kicker — required gap relation absent",
      "Hammer / Shooting Star — wick proportions not met",
    ],
    integrityConflict: null,
  },
  priorLocation: { raw: "ABOVE_PRIOR_HIGH", interpretation: "TREND_UP", pdcTouched: false, pdcClosedBeyond: true },
  contextMatrix: ctx([
    { axis: "Trend (5m / 15m / daily)", state: "Up on 5m & 15m; above daily structure mid", relevance: "SUPPORT", frozen: "CURRENT_DEVELOPING" },
    { axis: "Momentum (ROC 10×5m)", state: "+0.9% over 10 candles, decelerating", relevance: "SUPPORT", frozen: "CURRENT_DEVELOPING" },
    { axis: "Compression / expansion", state: "Expansion (OR width 0.62×ATR → post-break range growth)", relevance: "SUPPORT" },
    { axis: "ATR / volatility (14d)", state: "ATR 13.90; realised 5m vol above median", relevance: "UNKNOWN", sourceQuality: "derived, single family" },
    { axis: "Bollinger (20,2) 5m", state: "Riding upper band; width widening", relevance: "SUPPORT", frozen: "CURRENT_DEVELOPING" },
    { axis: "Participation (RVOL)", state: "2.1× at break → 1.1 now (fading)", relevance: "OPPOSE", frozen: "CURRENT_DEVELOPING" },
    { axis: "CPR location", state: "Price far above CPR (pivot 970.50) — out of play today", relevance: "SUPPORT", frozen: "PRIOR_SESSION_FROZEN" },
    { axis: "VWAP acceptance", state: "Above session VWAP since 09:47 (accepted)", relevance: "SUPPORT", frozen: "CURRENT_DEVELOPING" },
    { axis: "Canonical structure", state: "H1 1031.80 directly overhead — opposing", relevance: "OPPOSE", frozen: "COMPLETED_WEEK", sourceQuality: "validated level (proof-bound receipt)" },
    { axis: "Sweeps / traps", state: "No failed-break fact yet; trap is hypothesis only", relevance: "UNKNOWN" },
    { axis: "Benchmark (Nifty)", state: "Above own OR midpoint — aligned", relevance: "SUPPORT" },
    { axis: "Sector (auto)", state: "Sector index +1.1% — supportive", relevance: "SUPPORT" },
    { axis: "Event context", state: "Earnings in 9 sessions; RBI 10-29 — not today blockers", relevance: "UNKNOWN", sourceQuality: "event feed degraded" },
    { axis: "Derivatives / OI", state: "Futures OI +6.2% (inferred participation); chain quote stale 10:14", relevance: "UNKNOWN", sourceQuality: "mixed: futures fresh, chain stale" },
    { axis: "Data quality", state: "Candles fresh; chain stale; prior-session verified", relevance: "UNKNOWN" },
    { axis: "Memory / OOD", state: "Gap-days with RVOL>2 near H1: 12 independent episodes — sparse", relevance: "UNKNOWN", sourceQuality: "memory corpus cutoff 2026-09-30" },
  ]),
  derivatives: {
    applicability: "FNO_STOCK",
    scopeNote: "Stock-specific, benchmark and commodity derivatives are kept separate. Missing event data is not 'no event'.",
    stockSpecific: [
      sec("a", "A · Sources & events", { impl: "CODE_PRESENT_UNVERIFIED", data: "DEGRADED", proof: "INFORMATIONAL_UNPROVEN" },
        "Event feed partially wired; forward events flagged from the EOD calendar.",
        [r("Source mode", "EOD-only for history; realtime quotes where wired"), r("Earnings", "Q2 results 2026-11-03 (event-risk window)"), r("Macro", "RBI policy 2026-10-29 (market-wide)"), r("Ex-dividend", "None in the next 10 sessions"), r("Honesty note", "A feed gap is recorded as a gap — missing event data is not 'no event'")]),
      sec("b", "B · Futures (exact contract)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "Contract-level OI available; joint price/OI labels are inferred participation candidates, not ownership proof.",
        [r("Contract", "ALPHAMOT 26OCT FUT"), r("Futures / spot", "1027.90 vs 1023.80"), r("Volume", "1.84M"), r("Open interest", "24.6M (+6.2% d/d)"), r("Basis", "+4.10 (+36.9 bps)"), r("Roll status", "OCT front 78% OI share; NOV 22% — no rollover stress"), r("Classification", "Price↑ + OI↑ ⇒ 'long buildup' is an inferred candidate label, not trader-ownership proof")]),
      sec("c", "C · Option chain (expiry-scoped)", { impl: "CODE_PRESENT_UNVERIFIED", data: "STALE", proof: "INFORMATIONAL_UNPROVEN" },
        "Chain received; last quote 10:14 — 8 min stale at decision time; stale cells are marked, not silently refreshed.",
        [r("Expiry", "30 Oct 2026 (weekly)"), r("Strikes", "ATM ±10 (21 × CE/PE)"), r("Max call OI", "1040 CE — positioning concentration, not automatic resistance"), r("Max put OI", "1000 PE — positioning concentration, not automatic support"), r("OI PCR", "0.94 (denominator: full chain OI)"), r("Change-in-OI PCR", "1.12 (denominator: ATM ±5 only)"), r("Volume PCR", "0.87"), r("Quote time", "10:14:32 IST — STALE at 10:22"), r("Spreads", "ATM 0.35% usable; wings >1.2% unusable")]),
      sec("d", "D · IV / Greeks", { impl: "PARTIAL", data: "DEGRADED", proof: "INFORMATIONAL_UNPROVEN" },
        "Local model converges on fresh quotes; provider Greeks unavailable — verified historical Greeks cannot be displayed without a historical chain source.",
        [r("ATM IV", "18.4% (local model v0.9.2, bid-mid)"), r("IV rank / percentile", "62% / 58% (lookback 252 sessions, provider history partial)"), r("Delta / Gamma", "0.51 / 0.0018 (ATM, local model)"), r("Vega / Theta / Rho", "0.92 / −4.2 /day / 0.03"), r("Solver", "Converged in 12 iterations (fresh chain); non-convergence would stay ERROR, not zero"), r("Provider Greeks", "UNAVAILABLE — historical option-chain source absent")]),
      sec("e", "E · Advanced (model-dependent)", { impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "GEX / zero-gamma references need inspectable dealer-sign assumptions plus historical chains — shown as unproven, alert-only.",
        [r("Gamma concentration", "Cannot compute — historical chain source unavailable"), r("Signed dealer GEX", "Model-dependent hypothesis — dealer sign assumption inspectable; UNPROVEN"), r("Zero gamma", "Model-dependent reference — not displayed as a level"), r("Max pain", "1020 — reference only, not a guaranteed magnet"), r("Expected move", "±1.1% to weekly expiry (method: ATM straddle mid — method-labelled)"), r("Experimental", "Charm / vanna / participant-flow: unproven, alert-only until proof")]),
    ],
    benchmark: [
      sec("bench", "NIFTY derivatives (context only)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "Benchmark chain is context and must never impersonate the stock-specific chain.",
        [r("Nifty OI PCR", "1.02 (full chain)"), r("Nifty max pain", "25150 — reference"), r("India VIX", "12.8 — context, not an independent confirmation of stock IV metrics")]),
    ],
  },
  hypotheses: alphaHyp,
  d6: alphaD6,
  playbook: { status: "ACTIVE_FROZEN", id: "PB-ORB-CORE", version: "v0.4.1", note: "Covers the OR-breakout signal family for F&O equity. Parameters in the Research zone; what-if edits create isolated research drafts, never live changes." },
};

/* =====================================================================
 * CANDIDATE 2 — BETASTL · gap-down failed break / reclaim
 * =================================================================== */
const betaWps: WP[] = [
  { m: 0, p: 497.3 }, { m: 4, p: 500.9 }, { m: 8, p: 496.2 }, { m: 12, p: 499.8 },
  { m: 15, p: 497.9 }, { m: 20, p: 496.4 }, { m: 26, p: 494.2, vb: 2.4 }, { m: 30, p: 493.2 },
  { m: 36, p: 496.0 }, { m: 42, p: 499.4 }, { m: 48, p: 501.9, vb: 1.8 }, { m: 54, p: 504.1 },
  { m: 60, p: 505.8 }, { m: 67, p: 504.9 },
];
const betaCandles = clampOrWindow(
  genCandles({ seed: 7, open: 497.3, wps: betaWps, decisionMinute: 67, baseVol: 88000, wick: 0.55, noise: 0.22 }),
  15, 495.1, 501.6, 4, 8,
);
const betaVwap = vwapSeries(betaCandles);

const beta: Candidate = {
  id: "betastl",
  symbol: "BETASTL",
  name: "Beta Steel Works (synthetic demo instrument)",
  kind: "EQUITY", venue: "NSE", scenarioTag: "Gap-down failed break / reclaim",
  scope: "ONLINE_SELECTED",
  intake: {
    reasons: [
      { code: "GAP_DOWN", label: "Major gap-down −2.87%", tone: "neg" },
      { code: "SECTOR", label: "Sector-wide weakness (metals)", tone: "warn" },
    ],
    selectedAt: "2026-10-23 08:51 IST", source: "Pre-market screen (demo selector v0.3)",
    gapPct: -2.87, gapPctReason: null, gapRef: "vs PDC 512.00 (official close)",
    rvol: 1.6, rvolReason: null, rvolBasis: "vs 20-day same-minute median",
    intakeValidity: "Valid — identity resolved, no duplicates", orState: "Breakdown attempted → failed → reclaim", d6Band: "WATCH",
  },
  identity: {
    exchange: "NSE", segment: "Capital Market — cash (F&O listed)", instrumentType: "Equity (EQ series)",
    contract: null, expiry: null, tickSize: 0.05, precision: 2, currency: "INR",
    lotMultiplier: "Market lot 1 share", timezone: "Asia/Kolkata (IST)", intervals: "09:15–15:30 continuous",
    openingAnchor: "09:15 opening price", sessionClose: "15:30", calendarVersion: "NSE_EQ_CALENDAR v2026.10",
    commodityNotes: [], identityBlocker: null,
  },
  scenario: {
    sessionOpenClock: "09:15", tickSize: 0.05, decisionMinute: 67, orEndMinute: 15,
    candles: betaCandles,
    overlays: {
      orh: 501.6, orl: 495.1, orMid: 498.35, pdh: 519.2, pdl: 505.6, pdc: 512.0, settlement: null,
      cpr: { pivot: 512.27, bc: 508.9, tc: 515.6 }, structure: [],
      vwapSeries: betaVwap, bollinger: bollinger(betaCandles),
    },
    events: [
      { id: "ev-bdn", kind: "BREAKDOWN_SHORT", minute: 26, label: "Breakdown short", receipt: "09:41 — 5-min close 493.60 < ORL 495.10; RVOL 2.4×; closed confirmation." },
      { id: "ev-fbd", kind: "FAILED_BREAK_SHORT", minute: 38, label: "Failed break (short)", receipt: "09:53 — no follow-through below ORL; price returned inside the range; breakdown FAILED. Failure receipt: 3 consecutive closes back above 495.10." },
      { id: "ev-rev", kind: "REVERSAL_LONG", minute: 48, label: "Reversal / reclaim long", receipt: "10:03 — reclaim: 5-min close 501.90 > ORH 501.60; trap hypothesis receipt attached to the 09:41 breakdown." },
    ],
    orState: "FAILED_BREAK",
    orWidth: 6.5, orWidthAtr: 0.71, atr14: 9.2, volumeAvailable: true, barsSinceLock: 52,
  },
  prevSession: {
    date: "2026-10-22 (full completed session)", status: "AVAILABLE",
    o: 516.4, h: 521.0, l: 504.8, c: 512.0, volume: 6_050_000,
    closeVsSettlement: null, body: "−4.40 (−0.85%) — red body", range: "16.20",
    closeLocation: "44% of range (below mid)",
    completeness: "Complete — 375/375 intervals", missingIntervals: "None",
    sourceBasis: "Official EOD close", corporateActions: "None",
    narrative: "Prior session held a 504.8–521.0 range and closed below mid at 512.00. Today gaps down −2.87% to 497.30 — inside the prior range (not below PDL 505.60? — note: open is below PDL, hence raw location BELOW_PRIOR_LOW).",
    patternsAvailable: ["Bearish Engulfing candidate REJECTED at integrity check — wick relation not met on inspection (fact shown, not averaged)"],
    patternsAbsent: ["Morning Star", "Three Inside"],
    integrityConflict: null,
  },
  priorLocation: { raw: "BELOW_PRIOR_LOW", interpretation: "TREND_DOWN", pdcTouched: false, pdcClosedBeyond: false },
  contextMatrix: ctx([
    { axis: "Trend (5m / 15m)", state: "Down then reversing up on reclaim", relevance: "UNKNOWN" },
    { axis: "Participation (RVOL)", state: "2.4× at breakdown, 1.8× on reclaim", relevance: "SUPPORT" },
    { axis: "Prior-session location", state: "Opened BELOW_PRIOR_LOW; interpretation TREND_DOWN ≠ automatic gap-fill", relevance: "UNKNOWN", frozen: "PRIOR_SESSION_FROZEN" },
    { axis: "VWAP acceptance", state: "Reclaimed session VWAP at 10:01", relevance: "SUPPORT" },
    { axis: "Canonical structure", state: "No validated level within 2×ATR", relevance: "NA", applicability: "NOT_APPLICABLE" },
    { axis: "Benchmark (Nifty)", state: "Nifty −0.6% — aligned down", relevance: "OPPOSE" },
    { axis: "Memory / OOD", state: "Gap-down failed-break episodes: 21 independent — adequate", relevance: "SUPPORT", sourceQuality: "memory corpus, cutoff 2026-09-30" },
  ]),
  derivatives: {
    applicability: "FNO_STOCK",
    scopeNote: "Kept separate from benchmark and commodity derivatives.",
    stockSpecific: [
      sec("fut", "B · Futures (exact contract)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "Futures context available; OI labels are inferred candidates only.",
        [r("Contract", "BETASTL 26OCT FUT"), r("Open interest", "31.2M (−1.8% d/d)"), r("Basis", "−3.2 (−61.6 bps) — dislocation"), r("Classification", "Price↓ + OI↓ = 'long liquidation' inferred candidate, not proof")]),
      sec("chain", "C · Option chain", { impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "Fresh chain; PCR scopes labelled.",
        [r("OI PCR", "1.24 (full chain)"), r("Change-in-OI PCR", "0.9 (ATM ±5)"), r("Quote time", "10:21:40 IST — fresh")]),
      sec("adv", "E · Advanced", { impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "Not computed — needs historical chains and inspectable dealer-sign assumptions.",
        [r("GEX / zero gamma", "UNPROVEN — alert-only")]),
    ],
    benchmark: [sec("bench", "NIFTY derivatives (context only)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Context only.", [r("Nifty OI PCR", "1.02"), r("India VIX", "13.4 — context")])],
  },
  hypotheses: {
    marketQuestion: "After the failed breakdown and reclaim, is this a valid trap-reversal — or a relief rally back into resistance?",
    leading: {
      id: "h-trap2", role: "THESIS", lifecycle: "STRENGTHENED",
      statement: "Failed-break trap → second-chance long validity.",
      mechanism: "Breakdown below ORL swept stops, failed to extend (3 closes back inside), then reclaimed ORH — classic trap-reversal mechanics.",
      direction: "Long-biased research interest", horizon: "Intraday",
      requiredTruths: ["Close above ORH held for ≥ 2 candles", "Reclaim RVOL ≥ 1.3", "No fresh lower low below 493.20"],
      supporting: ["Failed-break receipt 09:53", "Reclaim receipt 10:03 with RVOL 1.8×", "VWAP reclaimed"],
      opposing: ["Nifty still weak (−0.6%)", "PDC 512.00 overhead within 1.5%"],
      missingEvidence: "Persistence of the reclaim beyond 10:10.",
      regimeAssumption: "Gap-day regression regime.", expectedSequence: "failed break → reclaim → second-chance re-entry window",
      failureSequence: "reclaim fails → close back below ORL → invalidation",
      invalidation: "5-min close below 495.10 (ORL).", expiry: "12:00 IST",
      misreadConsequence: "Assuming every reclaim is a valid second chance — the playbook requires its own receipt.",
    },
    anti: {
      id: "h-relief", role: "ANTITHESIS", lifecycle: "ACTIVE",
      statement: "Relief rally into PDC 512.00 that fails.",
      mechanism: "Dead-cat bounce within a down gap day; sellers defend PDC/PDH zone.",
      direction: "Short-biased research interest", horizon: "Intraday",
      requiredTruths: ["Approach slows near 510–512", "RVOL fades below 1.0", "Rejection candle at PDC"],
      supporting: ["PDC 512.00 overhead"], opposing: ["Reclaim momentum still positive"],
      missingEvidence: "Behaviour near 510+.", regimeAssumption: "Downtrend continuation day.",
      expectedSequence: "fade toward 512 → rejection", failureSequence: "acceptance above 512",
      invalidation: "Closed acceptance above PDC 512.00.", expiry: "12:00 IST",
      misreadConsequence: "Shorting the reclaim prematurely.",
    },
    alternates: [],
    nextObservation: "Whether the reclaim holds two more closed 5-min candles above ORH 501.60.",
    voiWindow: "10:25–10:40 closed candles: hold above 501.60 strengthens the trap-thesis; a close below 495.10 invalidates.",
    provenanceNote: "Support facts share the candle-series source (one family); memory analogs add an independent family.",
  },
  d6: {
    band: "WATCH", direction: null,
    asOf: "2026-10-23 10:22:00 IST", snapshot: "snap://DEMO/BETASTL/2026-10-23T10:22+05:30#c41d8e0",
    strongestSupport: "Failed-break receipt (09:53) followed by a valid reclaim of ORH 501.60 at 10:03 with RVOL 1.8×.",
    strongestOpposition: "PDC 512.00 overhead (1.4% above); Nifty aligned down.",
    dominantBlocker: null,
    criticalMissing: ["Two further closed candles holding above ORH", "Second-chance playbook receipt check"],
    invalidation: "5-min close below ORL 495.10.", expiry: "12:00 IST if unresolved.",
    nextObservation: "Reclaim persistence: two closed 5-min candles above 501.60 → second-chance re-entry research window.",
    robustness: "UNRESOLVED",
    evidenceQuality: "2 receipts (candle family) + memory analog family.",
    dataQuality: "All feeds fresh.", sampleSupport: "21 independent analog episodes; second-chance playbook in challenger state.",
  },
  playbook: { status: "CHALLENGER", id: "PB-ORB-2ND-CHANCE", version: "v0.2.0-rc", note: "Challenger playbook — proof-eligible, not promoted. No live authority." },
};

/* =====================================================================
 * CANDIDATE 3 — GAMMAPHARM · high volume, missing prior-session evidence
 * =================================================================== */
const gammaWps: WP[] = [
  { m: 0, p: 742.1 }, { m: 5, p: 745.9, vb: 2.8 }, { m: 10, p: 739.8 }, { m: 15, p: 742.6 },
  { m: 22, p: 744.9 }, { m: 30, p: 741.2 }, { m: 40, p: 743.8 },
];
const gammaCandles = clampOrWindow(
  genCandles({ seed: 31, open: 742.1, wps: gammaWps, decisionMinute: 40, baseVol: 210000, wick: 1.3, noise: 0.5 }),
  15, 738.5, 745.9, 5, 10,
);
const gammaVwap = vwapSeries(gammaCandles);

const gamma: Candidate = {
  id: "gammapharm",
  symbol: "GAMMAPHARM",
  name: "Gamma Pharmaceuticals (synthetic demo instrument)",
  kind: "EQUITY", venue: "NSE", scenarioTag: "High volume but missing prior-session evidence",
  scope: "ONLINE_SELECTED",
  intake: {
    reasons: [{ code: "VOL", label: "Unusual volume (RVOL 2.3×)", tone: "info" }, { code: "NEWS", label: "Unverified news chatter", tone: "warn" }],
    selectedAt: "2026-10-23 08:58 IST", source: "Volume screen (demo selector v0.3)",
    gapPct: 2.1, gapPctReason: null, gapRef: "vs PDC 726.80 — reference close UNVERIFIED (source conflict)",
    rvol: 2.3, rvolReason: null, rvolBasis: "vs 20-day same-minute median",
    intakeValidity: "Conditional — prior-session reconstruction FAILED; gap reference unverified", orState: "Locked, no confirmed signal", d6Band: "WAIT",
  },
  identity: {
    exchange: "NSE", segment: "Capital Market — cash", instrumentType: "Equity (EQ series)",
    contract: null, expiry: null, tickSize: 0.05, precision: 2, currency: "INR",
    lotMultiplier: "Market lot 1 share", timezone: "Asia/Kolkata (IST)", intervals: "09:15–15:30 continuous",
    openingAnchor: "09:15 opening price", sessionClose: "15:30", calendarVersion: "NSE_EQ_CALENDAR v2026.10",
    commodityNotes: [], identityBlocker: null,
  },
  scenario: {
    sessionOpenClock: "09:15", tickSize: 0.05, decisionMinute: 40, orEndMinute: 15,
    candles: gammaCandles,
    overlays: {
      orh: 745.9, orl: 738.5, orMid: 742.2, pdh: null, pdl: null, pdc: null, settlement: null,
      cpr: null, structure: [],
      vwapSeries: gammaVwap, bollinger: bollinger(gammaCandles),
    },
    events: [],
    orState: "LOCKED",
    orWidth: 7.4, orWidthAtr: 0.83, atr14: 8.9, volumeAvailable: true, barsSinceLock: 25,
  },
  prevSession: {
    date: "2026-10-22", status: "UNAVAILABLE",
    unavailableReason: "Prior-session reconstruction REFUSED: EOD source returned an integrity conflict (missing 14:05–15:29 intervals; a second source disagrees by 0.4%). A current live chain cannot reconstruct the past session — shown as a conflict, never averaged.",
    o: null, h: null, l: null, c: null, volume: null, closeVsSettlement: null,
    body: null, range: null, closeLocation: null,
    completeness: "INCOMPLETE — 261/375 intervals (missing 14:05–15:29)", missingIntervals: "14:05–15:29 (84 min)",
    sourceBasis: "Two EOD sources conflict by 0.4% on close — integrity conflict displayed, not averaged",
    corporateActions: "Unknown (source unavailable)",
    narrative: "Prior-session story is UNAVAILABLE, so OR context, CPR, PDH/PDL and Layer-B prior-location facts are all blocked — dash-style with reason, never zero.",
    patternsAvailable: [], patternsAbsent: [], integrityConflict: "Close conflict: 726.80 vs 729.70 across sources — unresolved",
  },
  priorLocation: { raw: "UNKNOWN", interpretation: "UNKNOWN", pdcTouched: false, pdcClosedBeyond: false },
  contextMatrix: ctx([
    { axis: "Participation (RVOL)", state: "2.3× — the only strong fact available", relevance: "SUPPORT" },
    { axis: "Prior-session location", state: "UNKNOWN — prior session unavailable (not 'inside range')", relevance: "UNKNOWN", applicability: "APPLIES", sourceQuality: "unavailable" },
    { axis: "CPR / PDH / PDL", state: "NOT COMPUTABLE — depends on unavailable prior session", relevance: "NA", applicability: "NOT_APPLICABLE" },
    { axis: "Pattern story", state: "UNAVAILABLE — pattern availability ≠ pattern absence", relevance: "NA", applicability: "NOT_APPLICABLE" },
    { axis: "Event context", state: "Unverified news chatter — feed degraded; missing data ≠ no event", relevance: "UNKNOWN", sourceQuality: "degraded" },
    { axis: "Data quality", state: "BLOCKED for D6: prior-session identity unrecoverable", relevance: "OPPOSE" },
  ]),
  derivatives: {
    applicability: "FNO_STOCK",
    scopeNote: "Kept separate from benchmark derivatives.",
    stockSpecific: [
      sec("chain", "C · Option chain", { impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Fresh chain available.", [r("OI PCR", "1.41 (full chain)"), r("Quote time", "10:20:11 IST — fresh")]),
      sec("adv", "E · Advanced", { impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Not computed — no historical chain source.", [r("GEX", "UNPROVEN — alert-only")]),
    ],
    benchmark: [sec("bench", "NIFTY derivatives (context only)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Context only.", [r("Nifty OI PCR", "1.02")])],
  },
  hypotheses: {
    marketQuestion: "Volume is 2.3× normal — is this accumulation worth studying even though prior-session context is unrecoverable?",
    leading: {
      id: "h-acc2", role: "THESIS", lifecycle: "CANDIDATE",
      statement: "Volume-led interest with unresolved context.",
      mechanism: "Unusual participation suggests informed activity; but OR/CPR/prior-location facts cannot be built without the prior session.",
      direction: "Neutral — study only", horizon: "Today",
      requiredTruths: ["Verified prior-session close", "A confirmed OR event receipt"],
      supporting: ["RVOL 2.3× sustained"], opposing: ["No confirmed OR event", "Reference close unverified"],
      missingEvidence: "Everything depending on the prior session.",
      regimeAssumption: "None declared.", expectedSequence: "context repair → re-evaluation",
      failureSequence: "stays WAIT all day", invalidation: "None derivable without context.", expiry: "15:30 today",
      misreadConsequence: "Trading volume alone treats participation as proof of direction.",
    },
    anti: {
      id: "h-noise", role: "ANTITHESIS", lifecycle: "ACTIVE",
      statement: "Volume spike without directional edge.",
      mechanism: "Block/auction prints or news-chaser flow inflate RVOL without a repeatable OR event.",
      direction: "Neutral", horizon: "Today",
      requiredTruths: ["No OR event by 10:30", "RVOL decays below 1.5"],
      supporting: ["No confirmed event by 09:55"], opposing: ["RVOL still 2.1×"],
      missingEvidence: "Rest of session.", regimeAssumption: "Noise regime.",
      expectedSequence: "RVOL decay into midday", failureSequence: "confirmed OR breakout appears",
      invalidation: "A confirmed OR event receipt.", expiry: "15:30 today",
      misreadConsequence: "Ignoring genuine accumulation because context is missing.",
    },
    alternates: [],
    nextObservation: "Source-repair status of the prior-session EOD feed; a confirmed OR event receipt would reopen study.",
    voiWindow: "10:30 closed candle: still no OR event → noise hypothesis strengthens.",
    provenanceNote: "Only one evidence family exists (volume); everything else is blocked upstream.",
  },
  d6: {
    band: "WAIT", direction: null,
    asOf: "2026-10-23 09:55:00 IST", snapshot: "snap://DEMO/GAMMAPHARM/2026-10-23T09:55+05:30#a07b3f9",
    strongestSupport: "RVOL 2.3× sustained through the opening range.",
    strongestOpposition: "Prior-session evidence UNAVAILABLE — OR context, CPR, PDH/PDL and Layer-B location cannot be trusted.",
    dominantBlocker: "Prior-session reconstruction failed with an integrity conflict; D6 refuses guidance without trusted identity/context.",
    criticalMissing: ["Verified prior-session close", "Conflict resolution between the two EOD sources", "A confirmed OR event receipt"],
    invalidation: "Not derivable without trusted context.", expiry: "15:30 IST today.",
    nextObservation: "Watch the source-health panel for prior-session repair; then re-run identity verification before any re-evaluation.",
    robustness: "UNRESOLVED",
    evidenceQuality: "Single family (volume).", dataQuality: "BLOCKED — prior session integrity conflict.",
    sampleSupport: "Not assessable while context is blocked.",
  },
  playbook: { status: "NOT_APPLICABLE", id: null, version: null, note: "No playbook can apply while identity/context trust fails — WAIT is structural, not discretionary." },
};

/* =====================================================================
 * CANDIDATE 4 — DELTACEM · valid breakout blocked by event evidence
 * =================================================================== */
const deltaWps: WP[] = [
  { m: 0, p: 3901.0 }, { m: 4, p: 3912.2 }, { m: 9, p: 3890.4 }, { m: 14, p: 3906.8 },
  { m: 15, p: 3902.0 }, { m: 24, p: 3895.2 }, { m: 35, p: 3921.6, vb: 2.2 }, { m: 44, p: 3928.4 },
  { m: 50, p: 3917.2, vb: 1.6 }, { m: 55, p: 3926.0 }, { m: 60, p: 3930.8 },
];
const deltaCandles = clampOrWindow(
  genCandles({ seed: 97, open: 3901.0, wps: deltaWps, decisionMinute: 60, baseVol: 14000, wick: 3.2, noise: 1.1 }),
  15, 3888.0, 3914.4, 4, 9,
);
const deltaVwap = vwapSeries(deltaCandles);

const delta: Candidate = {
  id: "deltacem",
  symbol: "DELTACEM",
  name: "Delta Cements (synthetic demo instrument)",
  kind: "EQUITY", venue: "NSE", scenarioTag: "Valid breakout blocked by event / quality / identity evidence",
  scope: "ONLINE_SELECTED",
  intake: {
    reasons: [{ code: "GAP_UP", label: "Gap-up +1.52%", tone: "pos" }, { code: "EVENT", label: "Results day (Q2 at 14:00)", tone: "warn" }],
    selectedAt: "2026-10-23 08:44 IST", source: "Pre-market screen (demo selector v0.3)",
    gapPct: 1.52, gapPctReason: null, gapRef: "vs PDC 3842.50", rvol: 1.4, rvolReason: null, rvolBasis: "vs 20-day same-minute median",
    intakeValidity: "Valid — event calendar flag attached", orState: "Breakout confirmed (closed)", d6Band: "WAIT",
  },
  identity: {
    exchange: "NSE", segment: "Capital Market — cash (F&O listed)", instrumentType: "Equity (EQ series)",
    contract: null, expiry: null, tickSize: 0.05, precision: 2, currency: "INR",
    lotMultiplier: "Market lot 1 share", timezone: "Asia/Kolkata (IST)", intervals: "09:15–15:30 continuous",
    openingAnchor: "09:15 opening price", sessionClose: "15:30", calendarVersion: "NSE_EQ_CALENDAR v2026.10",
    commodityNotes: [], identityBlocker: null,
  },
  scenario: {
    sessionOpenClock: "09:15", tickSize: 0.05, decisionMinute: 60, orEndMinute: 15,
    candles: deltaCandles,
    overlays: {
      orh: 3914.4, orl: 3888.0, orMid: 3901.2, pdh: 3936.0, pdl: 3821.6, pdc: 3842.5, settlement: null,
      cpr: { pivot: 3866.7, bc: 3854.2, tc: 3879.2 }, structure: [{ key: "PDH", price: 3936.0, note: "Prior-day high — next opposing level above" }],
      vwapSeries: deltaVwap, bollinger: bollinger(deltaCandles),
    },
    events: [
      { id: "ev-brk2", kind: "BREAKOUT_LONG", minute: 35, label: "Breakout long", receipt: "09:50 — 5-min close 3921.60 > ORH 3914.40; RVOL 2.2×; closed confirmation." },
      { id: "ev-ret2", kind: "RETEST_LONG", minute: 50, label: "Retest long", receipt: "10:05 — retest low 3917.20 held above ORH; closed 3926.00; HELD." },
    ],
    orState: "BREAKOUT_CONFIRMED",
    orWidth: 26.4, orWidthAtr: 0.68, atr14: 38.8, volumeAvailable: true, barsSinceLock: 45,
  },
  prevSession: {
    date: "2026-10-22 (full completed session)", status: "AVAILABLE",
    o: 3852.0, h: 3936.0, l: 3821.6, c: 3842.5, volume: 1_120_000,
    closeVsSettlement: null, body: "−9.50 (−0.25%) — small red body", range: "114.4 (wide)",
    closeLocation: "18% of range (weak close)",
    completeness: "Complete — 375/375 intervals", missingIntervals: "None",
    sourceBasis: "Official EOD close", corporateActions: "None",
    narrative: "Prior session was wide (114 pts) and closed weak near the lows. Today gaps up +1.52% and the OR breakout confirmed at 09:50 — but a scheduled event blocks guidance.",
    patternsAvailable: ["Hammer (single-bar, informational)"], patternsAbsent: ["Engulfing relations not met"],
    integrityConflict: null,
  },
  priorLocation: { raw: "INSIDE_PRIOR_RANGE", interpretation: "RANGE", pdcTouched: false, pdcClosedBeyond: true },
  contextMatrix: ctx([
    { axis: "Trend (5m/15m)", state: "Up post-breakout", relevance: "SUPPORT" },
    { axis: "Participation (RVOL)", state: "2.2× at break, 1.4× now", relevance: "SUPPORT" },
    { axis: "Canonical structure", state: "PDH 3936.00 overhead (0.13% above)", relevance: "OPPOSE", frozen: "PRIOR_SESSION_FROZEN" },
    { axis: "Event context", state: "Q2 results TODAY 14:00 — scheduled event in guidance horizon", relevance: "OPPOSE", sourceQuality: "event calendar (verified source)" },
    { axis: "Memory / OOD", state: "Result-day OR breakouts: 9 independent episodes — sparse", relevance: "UNKNOWN" },
    { axis: "Data quality", state: "All feeds fresh", relevance: "SUPPORT" },
  ]),
  derivatives: {
    applicability: "FNO_STOCK",
    scopeNote: "Kept separate from benchmark derivatives.",
    stockSpecific: [
      sec("ev", "A · Sources & events", { impl: "VERIFIED_WIRED", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Event calendar verified — this is the blocking family.", [r("Earnings", "Q2 results TODAY 14:00 IST (board-approved schedule)"), r("Effect", "Pre-event guidance restricted by D6 policy — result-day rules are research candidates")]),
      sec("fut", "B · Futures", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Available.", [r("Contract", "DELTACEM 26OCT FUT"), r("OI", "+3.1% d/d"), r("Basis", "+18.6 bps")]),
      sec("adv", "E · Advanced", { impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Not computed.", [r("GEX", "UNPROVEN — alert-only")]),
    ],
    benchmark: [sec("bench", "NIFTY derivatives (context only)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Context only.", [r("Nifty OI PCR", "1.02")])],
  },
  hypotheses: {
    marketQuestion: "The breakout is technically valid — why is guidance still WAIT, and what would the 14:00 event change?",
    leading: {
      id: "h-brk3", role: "THESIS", lifecycle: "ACTIVE",
      statement: "Valid OR breakout toward PDH 3936.00.",
      mechanism: "Standard OR-breakout continuation with retest held.",
      direction: "Long-biased research interest", horizon: "Until 14:00 event",
      requiredTruths: ["Holds above ORH", "RVOL ≥ 1.2", "Acceptance above PDH"],
      supporting: ["Breakout receipt 09:50", "Retest held 10:05"], opposing: ["PDH 0.13% overhead", "Event at 14:00"],
      missingEvidence: "Nothing technical — the blocker is policy/event, not evidence.",
      regimeAssumption: "Pre-event drift regime.", expectedSequence: "grind toward PDH into the event",
      failureSequence: "fade back into OR", invalidation: "5-min close below ORH 3914.40.",
      expiry: "14:00 IST (results)", misreadConsequence: "Treating policy WAIT as a technical rejection — it is not one.",
    },
    anti: {
      id: "h-event3", role: "ANTITHESIS", lifecycle: "ACTIVE",
      statement: "Pre-event positioning unwind into 14:00.",
      mechanism: "Result-day gamma/positioning flattens drift; breakouts routinely fail pre-event.",
      direction: "Neutral-to-short research interest", horizon: "Until 14:00",
      requiredTruths: ["RVOL decay", "Failure of PDH approach"],
      supporting: ["Result-day analogs: breakout failure dominant in 9 episodes (research candidate)"], opposing: ["Retest held", "RVOL still ≥ 1.2"],
      missingEvidence: "More pre-event candles.", regimeAssumption: "Result-day regime.",
      expectedSequence: "drift fades into 13:30", failureSequence: "acceptance above PDH before 14:00",
      invalidation: "Closed acceptance above PDH 3936.00 with RVOL.", expiry: "14:00 IST",
      misreadConsequence: "Overriding the event blocker on a good-looking chart.",
    },
    alternates: [],
    nextObservation: "PDH approach behaviour into 13:45 — acceptance above PDH would still not lift the event blocker before results.",
    voiWindow: "11:00–13:45: PDH acceptance vs fade distinguishes the pair.",
    provenanceNote: "Event family (calendar) is independent of the price family — the blocker is genuine, not a display artifact.",
  },
  d6: {
    band: "WAIT", direction: null,
    asOf: "2026-10-23 10:15:00 IST", snapshot: "snap://DEMO/DELTACEM/2026-10-23T10:15+05:30#e5520b7",
    strongestSupport: "Confirmed OR breakout (09:50) with held retest (10:05) — technically valid.",
    strongestOpposition: "Q2 results TODAY at 14:00 inside the guidance horizon; PDH 3936.00 overhead.",
    dominantBlocker: "Scheduled event evidence — result-day guidance restricted by D6 policy. This is a policy blocker, not a technical rejection.",
    criticalMissing: ["Post-event re-evaluation (after 14:00)", "Result-day rule proof (currently research candidate)"],
    invalidation: "5-min close below ORH 3914.40 (technical), independent of the event blocker.",
    expiry: "Blocker stands until post-event re-evaluation.",
    nextObservation: "PDH acceptance behaviour before 13:45; after results, a fresh snapshot — never a mutated one.",
    robustness: "FRAGILE",
    evidenceQuality: "Technical receipts valid; event family independent and verified.",
    dataQuality: "All feeds fresh.", sampleSupport: "Result-day analogs sparse (9 independent episodes).",
  },
  playbook: { status: "ACTIVE_FROZEN (event-gated)", id: "PB-ORB-CORE", version: "v0.4.1", note: "Playbook itself has a result-day gate: SKIP_DAY is a research/paper-policy semantic here — never an order command." },
};

export const CORE_CANDIDATES: Candidate[] = [alpha, beta, gamma, delta];
export { alphaCandles as _alphaCandles };
export const alphaClock = clockOf;
