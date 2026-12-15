/**
 * Demo candidates (part 2): non-F&O equity, commodity mismatch,
 * no-proven-playbook scenario. Same synthetic-fixture honesty rules.
 */
import type { Candidate } from "./types";
import { bollinger, clampOrWindow, genCandles, vwapSeries, WP } from "./candles";
import { CORE_CANDIDATES } from "./candidates";

const r = (k: string, v: string, note?: string) => ({ k, v, note });
const sec = (
  key: string, title: string, axes: Candidate["derivatives"]["stockSpecific"][number]["axes"], summary: string,
  rows: Candidate["derivatives"]["stockSpecific"][number]["rows"], unavailableReason?: string,
): Candidate["derivatives"]["stockSpecific"][number] => ({ key, title, axes, summary, rows, unavailableReason });

const ctx2 = (
  rows: Array<Partial<Candidate["contextMatrix"][number]> & Pick<Candidate["contextMatrix"][number], "axis" | "state" | "relevance">>,
): Candidate["contextMatrix"] =>
  rows.map((x) => ({
    horizon: "intraday",
    sourceQuality: "observed (fixture receipt)",
    applicability: "APPLIES",
    frozen: "CURRENT_DEVELOPING",
    ...x,
  })) as Candidate["contextMatrix"];

/* =====================================================================
 * CANDIDATE 5 — EPSLONFMG · non-F&O equity + incomplete confirmation
 * =================================================================== */
const epsWps: WP[] = [
  { m: 0, p: 158.9 }, { m: 3, p: 159.6 }, { m: 7, p: 157.6 }, { m: 11, p: 159.1 },
  { m: 15, p: 158.4 }, { m: 18, p: 158.9 },
];
const epsCandles = clampOrWindow(
  genCandles({ seed: 51, open: 158.9, wps: epsWps, decisionMinute: 18, baseVol: 320000, wick: 0.22, noise: 0.12 }),
  15, 157.4, 159.6, 3, 7,
);

const epsilon: Candidate = {
  id: "epsilonfmg",
  symbol: "EPSLONFMG",
  name: "Epsilon FMCG (synthetic demo instrument)",
  kind: "EQUITY", venue: "NSE", scenarioTag: "Non-F&O equity — stock derivatives NOT_APPLICABLE; confirmation incomplete",
  scope: "ONLINE_SELECTED",
  intake: {
    reasons: [{ code: "MANUAL", label: "Manual research interest", tone: "neutral" }, { code: "GAP_UP", label: "Gap-up +1.73%", tone: "pos" }],
    selectedAt: "2026-10-23 09:02 IST", source: "Manual entry (no gap/volume facts required for manual intake)",
    gapPct: 1.73, gapPctReason: null, gapRef: "vs PDC 156.20", rvol: null,
    rvolReason: "Volume screen not run for manual intake — dash, never 0.0×",
    rvolBasis: null,
    intakeValidity: "Valid — manual intake may enter study without numeric volume facts",
    orState: "Locked; no confirmation candle yet", d6Band: "WAIT",
  },
  identity: {
    exchange: "NSE", segment: "Capital Market — cash", instrumentType: "Equity (EQ series) — NOT in F&O",
    contract: null, expiry: null, tickSize: 0.05, precision: 2, currency: "INR",
    lotMultiplier: "Market lot 1 share", timezone: "Asia/Kolkata (IST)", intervals: "09:15–15:30 continuous",
    openingAnchor: "09:15 opening price", sessionClose: "15:30", calendarVersion: "NSE_EQ_CALENDAR v2026.10",
    commodityNotes: [], identityBlocker: null,
  },
  scenario: {
    sessionOpenClock: "09:15", tickSize: 0.05, decisionMinute: 18, orEndMinute: 15,
    candles: epsCandles,
    overlays: {
      orh: 159.6, orl: 157.4, orMid: 158.5, pdh: 157.2, pdl: 152.8, pdc: 156.2, settlement: null,
      cpr: { pivot: 155.4, bc: 154.1, tc: 156.7 }, structure: [],
      vwapSeries: vwapSeries(epsCandles), bollinger: bollinger(epsCandles),
    },
    events: [],
    orState: "LOCKED",
    orWidth: 2.2, orWidthAtr: 0.41, atr14: 5.4, volumeAvailable: true, barsSinceLock: 3,
  },
  prevSession: {
    date: "2026-10-22 (full completed session)", status: "AVAILABLE",
    o: 155.0, h: 157.2, l: 152.8, c: 156.2, volume: 2_900_000,
    closeVsSettlement: null, body: "+1.20 (+0.78%)", range: "4.40",
    closeLocation: "77% of range (strong close)",
    completeness: "Complete — 375/375 intervals", missingIntervals: "None",
    sourceBasis: "Official EOD close", corporateActions: "None",
    narrative: "Quiet prior session closing near highs. Today gaps up +1.73% above PDH; OR-15 locked at 09:30 but no confirmation candle has formed yet — an incomplete lifecycle is not a setup.",
    patternsAvailable: ["White Marubozu-like strong body (informational)"], patternsAbsent: ["Two/multi-bar patterns need 10-20 candle — availability limited by corpus"],
    integrityConflict: null,
  },
  priorLocation: { raw: "ABOVE_PRIOR_HIGH", interpretation: "TREND_UP", pdcTouched: false, pdcClosedBeyond: true },
  contextMatrix: ctx2([
    { axis: "Trend (5m)", state: "Mild up; OR narrow (0.41×ATR)", relevance: "SUPPORT" },
    { axis: "Signal lifecycle", state: "OR locked 3 candles ago; NO confirmation receipt — lifecycle incomplete", relevance: "UNKNOWN" },
    { axis: "Participation (RVOL)", state: "— (not measured for manual intake; dash, not 0)", relevance: "UNKNOWN", sourceQuality: "not measured" },
    { axis: "Derivatives context", state: "NOT_APPLICABLE — non-F&O stock has no stock-specific chain", relevance: "NA", applicability: "NOT_APPLICABLE" },
    { axis: "Benchmark (Nifty)", state: "Mild up — aligned", relevance: "SUPPORT" },
    { axis: "Data quality", state: "Fresh", relevance: "SUPPORT" },
  ]),
  derivatives: {
    applicability: "NON_FNO_STOCK",
    scopeNote: "Non-F&O equity: stock-specific option chain / futures are NOT_APPLICABLE — rendered as structurally not-applicable, never as 'safe/neutral'. Benchmark derivatives are context only and must not impersonate the stock chain.",
    stockSpecific: [
      sec("fut", "B · Futures — stock-specific", { impl: "UNSUPPORTED", data: "NOT_APPLICABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "This equity is not in the F&O segment — there is no stock futures to display.",
        [r("Status", "NOT_APPLICABLE (structural)"), r("Note", "This is not a data outage; no amount of refreshing will produce a stock chain")]),
      sec("chain", "C · Option chain — stock-specific", { impl: "UNSUPPORTED", data: "NOT_APPLICABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "No stock-specific option chain exists for a non-F&O instrument.",
        [r("Status", "NOT_APPLICABLE (structural)"), r("Guard", "Benchmark (NIFTY) options must never be shown as this stock's chain")]),
      sec("d", "D · IV / Greeks", { impl: "UNSUPPORTED", data: "NOT_APPLICABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "No ATM strike exists — IV/Greeks structurally not applicable.",
        [r("Status", "NOT_APPLICABLE (structural)")]),
      sec("e", "E · Advanced", { impl: "UNSUPPORTED", data: "NOT_APPLICABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "No derivatives surface to model.",
        [r("Status", "NOT_APPLICABLE (structural)")]),
    ],
    benchmark: [sec("bench", "NIFTY derivatives (context only)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
      "Benchmark context is allowed but explicitly labelled as benchmark, never as this stock's own chain.",
      [r("Nifty OI PCR", "1.02 (NIFTY's own chain)"), r("India VIX", "12.9 — market context")])],
  },
  hypotheses: {
    marketQuestion: "OR just locked narrow above PDH — is a breakout attempt forming, and what would confirm it?",
    leading: {
      id: "h-pend", role: "THESIS", lifecycle: "CANDIDATE",
      statement: "Narrow-OR expansion attempt above PDH.",
      mechanism: "Gap above prior high + narrow OR (0.41×ATR) — the V07 'narrow-OR expansion' family is a research candidate, not an active rule.",
      direction: "Long-biased research interest", horizon: "Intraday",
      requiredTruths: ["A closed confirmation candle above ORH 159.60", "Volume availability check (not yet measured)"],
      supporting: ["Narrow OR", "Gap above PDH"], opposing: ["Only 3 candles since lock", "No volume fact"],
      missingEvidence: "Confirmation candle; volume measurement.", regimeAssumption: "Post-gap continuation.",
      expectedSequence: "lock → confirmation candle → (then, and only then) lifecycle advances",
      failureSequence: "return inside OR", invalidation: "5-min close below ORL 157.40.",
      expiry: "10:30 IST if no confirmation", misreadConsequence: "Reading a locked narrow OR as a setup already.",
    },
    anti: {
      id: "h-fade5", role: "ANTITHESIS", lifecycle: "ACTIVE",
      statement: "Gap fades back toward PDC.",
      mechanism: "Small-cap gap with no measured participation; mean reversion into 156–157.",
      direction: "Short-biased research interest", horizon: "Intraday",
      requiredTruths: ["Close below ORL", "RVOL < 1 (once measured)"],
      supporting: ["Manual intake without volume facts"], opposing: ["Price holding above VWAP"],
      missingEvidence: "Volume measurement.", regimeAssumption: "Gap-fade regime.",
      expectedSequence: "stall → fade to 157.4", failureSequence: "confirmation above 159.6",
      invalidation: "Confirmed close above ORH.", expiry: "10:30 IST",
      misreadConsequence: "Assuming fade because evidence is absent.",
    },
    alternates: [],
    nextObservation: "The next closed 5-min candles: any close above 159.60 (confirmation) or below 157.40 (invalidation).",
    voiWindow: "09:35–10:30 closed candles.",
    provenanceNote: "Volume family absent (not measured) — the board runs on the price family alone.",
  },
  d6: {
    band: "WAIT", direction: null,
    asOf: "2026-10-23 09:33:00 IST", snapshot: "snap://DEMO/EPSLONFMG/2026-10-23T09:33+05:30#b19c4d2",
    strongestSupport: "Gap above PDH with a narrow locked OR (0.41×ATR).",
    strongestOpposition: "No confirmation candle exists; lifecycle incomplete — an incomplete lifecycle is not a setup.",
    dominantBlocker: "Missing confirmation receipt; volume facts not measured for manual intake.",
    criticalMissing: ["Closed confirmation candle above ORH", "Volume/RVOL measurement", "Timing fit (INSUFFICIENT_DATA for this symbol)"],
    invalidation: "5-min close below ORL 157.40.", expiry: "10:30 IST if no confirmation.",
    nextObservation: "First 5-min close above 159.60 would advance the lifecycle to 'breakout pending retest'.",
    robustness: "UNRESOLVED",
    evidenceQuality: "Price family only.", dataQuality: "Fresh but partial (volume not measured).",
    sampleSupport: "Timing matrix INSUFFICIENT_DATA (< 240 sessions).",
  },
  playbook: { status: "NONE_PROVEN", id: null, version: null, note: "No frozen playbook exists for this instrument; the generic OR-breakout family cannot be borrowed silently from another symbol." },
};

/* =====================================================================
 * CANDIDATE 6 — CRDEOIL NOV FUT · commodity roll/settlement mismatch
 * =================================================================== */
const crudeWps: WP[] = [
  { m: 0, p: 6424 }, { m: 8, p: 6431 }, { m: 16, p: 6412 }, { m: 24, p: 6427 },
  { m: 30, p: 6420 }, { m: 40, p: 6429 }, { m: 58, p: 6436, vb: 1.7 }, { m: 65, p: 6431 },
];
const crudeCandles = clampOrWindow(
  genCandles({ seed: 811, open: 6424, wps: crudeWps, decisionMinute: 65, baseVol: 4200, wick: 9, noise: 3 }),
  30, 6408, 6432, 8, 16,
);

const crude: Candidate = {
  id: "crudeoil",
  symbol: "CRDEOIL",
  name: "Crude Oil November Futures (synthetic demo contract)",
  kind: "COMMODITY_FUT", venue: "MCX", scenarioTag: "Commodity roll / settlement mismatch",
  scope: "ONLINE_SELECTED",
  intake: {
    reasons: [{ code: "GAP_UP", label: "Overnight gap +0.9% (global crude)", tone: "pos" }, { code: "OI", label: "OI migration watch (Oct→Nov)", tone: "warn" }],
    selectedAt: "2026-10-23 08:40 IST", source: "Commodity screen (demo selector v0.3)",
    gapPct: 0.9, gapPctReason: null, gapRef: "vs prior SETTLEMENT 6412 (close/settlement identity flagged)",
    rvol: 1.3, rvolReason: null, rvolBasis: "vs 20-day same-minute median (Nov contract)",
    intakeValidity: "Conditional — settlement/close conflict; front-month migration in progress",
    orState: "Breakout pending confirmation", d6Band: "WAIT",
  },
  identity: {
    exchange: "MCX", segment: "Commodity futures", instrumentType: "Futures — energy",
    contract: "CRUDEOIL 19 NOV 2026", expiry: "2026-11-16 (expiry), 2026-11-17 (tender)",
    tickSize: 1.0, precision: 0, currency: "INR", lotMultiplier: "Lot 100 barrels (₹ per barrel)",
    timezone: "Asia/Kolkata (IST)", intervals: "09:00–23:30 (Mon–Fri), breaks per MCX profile — NEVER copied from NSE clocks",
    openingAnchor: "09:00 opening price", sessionClose: "23:30 (profile-defined)",
    calendarVersion: "MCX_ENERGY_PROFILE v2026.10 (verified today)",
    commodityNotes: [
      "Raw (Nov) vs continuous-series basis: continuous is back-adjusted — do NOT mix the two in one panel",
      "Rollover policy: volume+OI based (3-day rule); Oct→Nov OI crossover 54% on 10-21 — migration in progress",
      "Front vs next: NOV is front from 10-22; OCT still carries 46% OI",
      "Close vs settlement: official settlement 6412 vs last close 6438 — mismatch flagged (see prior session)",
      "Global context: overnight WTI/Brent session is a separate, labelled context family",
    ],
    identityBlocker: "Settlement/close identity conflict + mid-rollover ambiguity (which contract the research corpus refers to) — both must resolve before stronger guidance.",
  },
  scenario: {
    sessionOpenClock: "09:00", tickSize: 1.0, decisionMinute: 65, orEndMinute: 30,
    candles: crudeCandles,
    overlays: {
      orh: 6432, orl: 6408, orMid: 6420, pdh: 6451, pdl: 6389, pdc: 6438, settlement: 6412,
      cpr: { pivot: 6426, bc: 6414, tc: 6438 }, structure: [],
      vwapSeries: vwapSeries(crudeCandles), bollinger: bollinger(crudeCandles),
    },
    events: [
      { id: "ev-brk3", kind: "BREAKOUT_LONG", minute: 58, label: "Breakout long (pending)", receipt: "10:28 — 5-min close 6436 > ORH 6432; confirmation candle not yet closed at decision time 10:05? — receipt shows PENDING status: wait for closed confirmation." },
    ],
    orState: "LOCKED",
    orWidth: 24, orWidthAtr: 0.55, atr14: 44, volumeAvailable: true, barsSinceLock: 35,
  },
  prevSession: {
    date: "2026-10-22 (full completed MCX session 09:00–23:30)", status: "SUSPECT",
    o: 6398, h: 6451, l: 6382, c: 6438, volume: 28_400,
    closeVsSettlement: "Close 6438 vs official settlement 6412 (+26 pts, +0.41%) — INTEGRITY CONFLICT shown, not averaged",
    body: "+40 — green body", range: "69",
    closeLocation: "81% of range",
    completeness: "Complete — 870/870 1-min intervals (extended session)",
    missingIntervals: "None",
    sourceBasis: "Raw NOV contract series (not continuous/back-adjusted) — labelled",
    corporateActions: "Rollover migration Oct→Nov in progress (OI crossover 54%)",
    narrative: "Prior session rallied into the close (6438) while official settlement printed 6412 — the mismatch is displayed as a conflict. Continuous-series reconstruction would show a different level by design; raw vs continuous identity is kept explicit.",
    patternsAvailable: ["Bullish Belt (single-bar)"], patternsAbsent: ["Star patterns — relations not met"],
    integrityConflict: "Close vs settlement mismatch (+0.41%) — unresolved",
  },
  priorLocation: { raw: "INSIDE_PRIOR_RANGE", interpretation: "RANGE", pdcTouched: true, pdcClosedBeyond: false },
  contextMatrix: ctx2([
    { axis: "Trend (5m/30m)", state: "Up within prior range", relevance: "SUPPORT" },
    { axis: "Session identity", state: "MCX profile 09:00–23:30 — OR-30 ended 09:30 (profile semantics, not NSE)", relevance: "SUPPORT", sourceQuality: "profile-verified" },
    { axis: "Settlement reference", state: "Settlement 6412 vs close 6438 — conflict", relevance: "OPPOSE", frozen: "PRIOR_SESSION_FROZEN" },
    { axis: "Roll status", state: "Mid-migration: OI crossover 54% — which-corpus ambiguity", relevance: "OPPOSE", frozen: "PRIOR_SESSION_FROZEN" },
    { axis: "Global context (WTI/Brent)", state: "Overnight +0.7% — separate labelled family", relevance: "SUPPORT" },
    { axis: "Data quality", state: "SUSPECT until settlement identity resolves", relevance: "OPPOSE" },
  ]),
  derivatives: {
    applicability: "COMMODITY",
    scopeNote: "Commodity derivatives context is distinct from equity/benchmark derivatives. OI-based labels remain inferred candidates.",
    stockSpecific: [
      sec("fut", "B · Futures (this contract)", { impl: "PARTIAL", data: "SUSPECT", proof: "INFORMATIONAL_UNPROVEN" },
        "Nov contract data live; settlement conflict unresolved.",
        [r("Contract", "CRUDEOIL 19 NOV 2026"), r("Price / OI", "6431 / 14,820 lots"), r("OCT OI share", "46% — migration incomplete"), r("Basis vs spot (poll)", "not shown — spot poll source unavailable")]),
      sec("opt", "C · Option chain — commodity options", { impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "Commodity options feed not wired in this prototype — no invented chain.",
        [r("Status", "UNAVAILABLE — source-readiness gap documented")]),
    ],
    benchmark: [sec("glb", "Global overnight context", { impl: "CODE_PRESENT_UNVERIFIED", data: "DEGRADED", proof: "INFORMATIONAL_UNPROVEN" },
      "WTI/Brent overnight move is context, labelled separately from MCX facts.",
      [r("WTI", "+0.7% (overnight session)"), r("Note", "Separate market, separate hours — never merged into MCX OHLC")])],
  },
  hypotheses: {
    marketQuestion: "Is the Nov contract breaking out of the overnight range — and which reference (close vs settlement) should anchor prior-session facts?",
    leading: {
      id: "h-crude-up", role: "THESIS", lifecycle: "CANDIDATE",
      statement: "Breakout above ORH 6432 with overnight support.",
      mechanism: "Global crude strength + OI migration flows into Nov.",
      direction: "Long-biased research interest", horizon: "Intraday (MCX day)",
      requiredTruths: ["Closed confirmation above 6432", "Settlement identity resolved", "OCT OI share < 45% (migration settled)"],
      supporting: ["Overnight global +0.7%", "5-min close 6436 above ORH (pending candle)"],
      opposing: ["Settlement conflict", "Roll ambiguity", "PDC 6438 directly overhead"],
      missingEvidence: "Closed confirmation + identity resolution.",
      regimeAssumption: "Trend-following commodity regime.", expectedSequence: "confirm → hold above ORH → test PDC",
      failureSequence: "rejection at PDC 6438 → return inside OR",
      invalidation: "5-min close below ORL 6408.", expiry: "13:00 IST",
      misreadConsequence: "Anchoring to the wrong reference corrupts every derived level.",
    },
    anti: {
      id: "h-crude-fade", role: "ANTITHESIS", lifecycle: "ACTIVE",
      statement: "Roll-day noise around PDC; no real breakout.",
      mechanism: "Migration flows create artificial prints around 6432–6438.",
      direction: "Neutral", horizon: "Intraday",
      requiredTruths: ["Confirmation fails", "OCT OI stays > 50%"],
      supporting: ["Roll in progress"], opposing: ["Global strength"],
      missingEvidence: "Closed candles + OI migration pace.", regimeAssumption: "Roll-day distortion regime.",
      expectedSequence: "chop around ORH into midday", failureSequence: "clean acceptance above PDC",
      invalidation: "Closed acceptance above PDC 6438.", expiry: "13:00 IST",
      misreadConsequence: "Trading roll prints as directional flow.",
    },
    alternates: [],
    nextObservation: "Closed confirmation candle above 6432 AND resolution of the settlement/close reference.",
    voiWindow: "10:35–11:00 closed candles plus the settlement reconciliation receipt.",
    provenanceNote: "Price family and identity family must both resolve; neither alone is sufficient.",
  },
  d6: {
    band: "WAIT", direction: null,
    asOf: "2026-10-23 10:05:00 IST", snapshot: "snap://DEMO/CRDEOIL-NOV/2026-10-23T10:05+05:30#d20e6aa",
    strongestSupport: "5-min close above ORH 6432 with overnight global support (pending closed confirmation).",
    strongestOpposition: "Settlement (6412) vs close (6438) identity conflict; mid-rollover corpus ambiguity; PDC 6438 overhead.",
    dominantBlocker: "Commodity identity/reference conflict — which reference the research corpus uses must resolve before any stronger band.",
    criticalMissing: ["Settlement reconciliation receipt", "Closed confirmation candle", "OCT OI share < 45%"],
    invalidation: "5-min close below ORL 6408.", expiry: "13:00 IST.",
    nextObservation: "Settlement reconciliation from the exchange file + the next closed 5-min candle.",
    robustness: "UNRESOLVED",
    evidenceQuality: "Price family present; identity family conflicting.",
    dataQuality: "SUSPECT — settlement mismatch.",
    sampleSupport: "Commodity timing corpus exists but roll-day rows are flagged CONFLICT_NEEDS_PROOF.",
  },
  playbook: { status: "BLOCKED_NEEDS_AUDIT", id: "PB-COMM-ORB", version: "v0.1.3", note: "Commodity playbook exists but is flagged BLOCKED_NEEDS_AUDIT pending settlement-reference audit — displayed, never silently applied." },
};

/* =====================================================================
 * CANDIDATE 7 — SYNVOLT · no proven playbook / insufficient timing sample
 * =================================================================== */
const synWps: WP[] = [
  { m: 0, p: 219.8 }, { m: 4, p: 220.9 }, { m: 8, p: 217.4 }, { m: 13, p: 220.2 },
  { m: 15, p: 219.1 }, { m: 22, p: 217.8 }, { m: 30, p: 222.4, vb: 2.3 }, { m: 38, p: 224.6 },
  { m: 45, p: 221.9, vb: 1.5 }, { m: 50, p: 223.8 }, { m: 55, p: 224.9 },
];
const synCandles = clampOrWindow(
  genCandles({ seed: 424, open: 219.8, wps: synWps, decisionMinute: 55, baseVol: 95000, wick: 0.4, noise: 0.18 }),
  15, 217.2, 221.0, 4, 8,
);
const synVwap = vwapSeries(synCandles);

const synvolt: Candidate = {
  id: "synvolt",
  symbol: "SYNVOLT",
  name: "SynVolt Energy (synthetic demo instrument)",
  kind: "EQUITY", venue: "NSE", scenarioTag: "No proven playbook / insufficient timing sample",
  scope: "ONLINE_SELECTED",
  intake: {
    reasons: [{ code: "GAP_UP", label: "Gap-up +2.42%", tone: "pos" }, { code: "THEME", label: "Sector theme momentum", tone: "info" }],
    selectedAt: "2026-10-23 08:55 IST", source: "Pre-market screen (demo selector v0.3)",
    gapPct: 2.42, gapPctReason: null, gapRef: "vs PDC 214.60", rvol: 1.9, rvolReason: null, rvolBasis: "vs 20-day same-minute median",
    intakeValidity: "Valid — all identity/context facts verified", orState: "Breakout confirmed; retest held", d6Band: "WAIT",
  },
  identity: {
    exchange: "NSE", segment: "Capital Market — cash (F&O listed since 2026-08)", instrumentType: "Equity (EQ series)",
    contract: null, expiry: null, tickSize: 0.05, precision: 2, currency: "INR",
    lotMultiplier: "Market lot 1 share", timezone: "Asia/Kolkata (IST)", intervals: "09:15–15:30 continuous",
    openingAnchor: "09:15 opening price", sessionClose: "15:30", calendarVersion: "NSE_EQ_CALENDAR v2026.10",
    commodityNotes: [], identityBlocker: null,
  },
  scenario: {
    sessionOpenClock: "09:15", tickSize: 0.05, decisionMinute: 55, orEndMinute: 15,
    candles: synCandles,
    overlays: {
      orh: 221.0, orl: 217.2, orMid: 219.1, pdh: 219.4, pdl: 210.2, pdc: 214.6, settlement: null,
      cpr: { pivot: 214.73, bc: 212.6, tc: 216.9 }, structure: [],
      vwapSeries: synVwap, bollinger: bollinger(synCandles),
    },
    events: [
      { id: "ev-brk4", kind: "BREAKOUT_LONG", minute: 30, label: "Breakout long", receipt: "09:45 — 5-min close 222.40 > ORH 221.00; RVOL 2.3×; closed confirmation." },
      { id: "ev-ret3", kind: "RETEST_LONG", minute: 45, label: "Retest long", receipt: "10:00 — retest low 221.90 held; closed 223.80; HELD." },
    ],
    orState: "BREAKOUT_CONFIRMED",
    orWidth: 3.8, orWidthAtr: 0.52, atr14: 7.3, volumeAvailable: true, barsSinceLock: 40,
  },
  prevSession: {
    date: "2026-10-22 (full completed session)", status: "AVAILABLE",
    o: 215.4, h: 219.4, l: 210.2, c: 214.6, volume: 5_400_000,
    closeVsSettlement: null, body: "−0.80 (−0.37%)", range: "9.20",
    closeLocation: "52% of range",
    completeness: "Complete — 375/375 intervals", missingIntervals: "None",
    sourceBasis: "Official EOD close", corporateActions: "None",
    narrative: "Range-bound prior session. Today gaps above PDH and confirms an OR breakout with a held retest — technically the cleanest candidate today, but the proof layer is too thin for a stronger band.",
    patternsAvailable: ["Inside bar (10-22)"], patternsAbsent: ["No 3-candle patterns"],
    integrityConflict: null,
  },
  priorLocation: { raw: "ABOVE_PRIOR_HIGH", interpretation: "TREND_UP", pdcTouched: false, pdcClosedBeyond: true },
  contextMatrix: ctx2([
    { axis: "Trend (5m/15m)", state: "Up", relevance: "SUPPORT" },
    { axis: "Participation (RVOL)", state: "2.3× at break, 1.5× now", relevance: "SUPPORT" },
    { axis: "Signal lifecycle", state: "Breakout confirmed + retest held — valid", relevance: "SUPPORT" },
    { axis: "Timing fit", state: "INSUFFICIENT_DATA — 96 sessions of history (< 240 required)", relevance: "OPPOSE", sourceQuality: "research corpus" },
    { axis: "Playbook", state: "No frozen playbook for this instrument; challenger exists", relevance: "OPPOSE", sourceQuality: "governance state" },
    { axis: "Memory / OOD", state: "New F&O listing — 96 sessions; OOD risk for old-regime analogs", relevance: "UNKNOWN" },
  ]),
  derivatives: {
    applicability: "FNO_STOCK",
    scopeNote: "F&O listed recently — derivatives history is short (flagged).",
    stockSpecific: [
      sec("fut", "B · Futures", { impl: "PARTIAL", data: "INSUFFICIENT_HISTORY", proof: "INFORMATIONAL_UNPROVEN" },
        "Available but only 52 sessions of OI history.",
        [r("Contract", "SYNVOLT 26OCT FUT"), r("OI history", "52 sessions — INSUFFICIENT_HISTORY for OI-pattern research")]),
      sec("chain", "C · Option chain", { impl: "CODE_PRESENT_UNVERIFIED", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" },
        "Fresh but thin: few strikes meet spread criteria.",
        [r("OI PCR", "0.81 (usable strikes only — denominator policy applied)"), r("Quote time", "10:21:55 IST — fresh")]),
      sec("adv", "E · Advanced", { impl: "PLANNED", data: "UNAVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Not computed — insufficient history.", [r("GEX", "UNPROVEN — alert-only")]),
    ],
    benchmark: [sec("bench", "NIFTY derivatives (context only)", { impl: "PARTIAL", data: "AVAILABLE", proof: "INFORMATIONAL_UNPROVEN" }, "Context only.", [r("Nifty OI PCR", "1.02")])],
  },
  hypotheses: {
    marketQuestion: "The cleanest technical setup today — so why is the band still WAIT instead of PAPER-CANDIDATE?",
    leading: {
      id: "h-syn-up", role: "THESIS", lifecycle: "STRENGTHENED",
      statement: "Textbook OR breakout continuation.",
      mechanism: "Gap above PDH, confirmed breakout, held retest, participation positive.",
      direction: "Long-biased research interest", horizon: "Intraday",
      requiredTruths: ["All technical truths are MET — the missing layer is proof, not price"],
      supporting: ["Breakout 09:45 confirmed", "Retest 10:00 held", "RVOL healthy", "Above VWAP"],
      opposing: ["No frozen playbook", "Timing fit INSUFFICIENT_DATA", "Short price history (96 sessions)"],
      missingEvidence: "Governance layer: timing fit + frozen playbook + robustness receipt.",
      regimeAssumption: "Trend day.", expectedSequence: "continuation toward measured extension",
      failureSequence: "failed retest → invalidation below ORH",
      invalidation: "5-min close below ORH 221.00.", expiry: "13:30 IST",
      misreadConsequence: "Assuming a good chart substitutes for proof — it does not; PAPER-CANDIDATE requires the full chain.",
    },
    anti: {
      id: "h-syn-fade", role: "ANTITHESIS", lifecycle: "WEAKENED",
      statement: "Low-float gap fade.",
      mechanism: "New-listing dynamics exaggerate moves; fades after 10:15.",
      direction: "Short-biased research interest", horizon: "Intraday",
      requiredTruths: ["RVOL collapse below 0.8", "Close below ORH"],
      supporting: ["Short history", "Theme momentum can be fragile"], opposing: ["Retest held", "RVOL still 1.5×"],
      missingEvidence: "Midday behaviour.", regimeAssumption: "Low-float regime.",
      expectedSequence: "stall → fade into VWAP", failureSequence: "new session highs with volume",
      invalidation: "New session high above 224.90.", expiry: "13:30 IST",
      misreadConsequence: "Fading clean setups on vibes.",
    },
    alternates: [],
    nextObservation: "Nothing on the chart is missing — watch the governance layer: timing-lab job completion for SYNVOLT.",
    voiWindow: "Research lane (offline): a completed timing job with ≥ 240 sessions would make the fit assessable.",
    provenanceNote: "Price family fully supportive; governance family is the independent blocker — exactly the case D6 exists for.",
  },
  d6: {
    band: "WAIT", direction: null,
    asOf: "2026-10-23 10:10:00 IST", snapshot: "snap://DEMO/SYNVOLT/2026-10-23T10:10+05:30#77a0c31",
    strongestSupport: "Confirmed OR breakout (09:45) + held retest (10:00) + healthy participation — all technical truths met.",
    strongestOpposition: "No frozen playbook for this instrument; timing fit INSUFFICIENT_DATA (96 < 240 sessions); short history (OOD risk).",
    dominantBlocker: "Governance/proof layer, not price. PAPER-CANDIDATE requires: frozen playbook + assessed timing fit + robustness receipt. Two of three are missing.",
    criticalMissing: ["Timing-lab job completion (≥ 240 sessions)", "Challenger playbook promotion through proof gates", "Robustness receipt from the owning engine"],
    invalidation: "5-min close below ORH 221.00 (technical) — independent of the governance blocker.",
    expiry: "13:30 IST if unresolved.",
    nextObservation: "Timing-lab job status for SYNVOLT (research lane); a technical invalidation can still occur meanwhile.",
    robustness: "UNRESOLVED",
    evidenceQuality: "Technical family complete; governance family empty.",
    dataQuality: "Fresh.", sampleSupport: "96 sessions — below the 240-session floor.",
  },
  playbook: { status: "CHALLENGER_ONLY", id: "PB-ORB-CORE", version: "v0.4.1 (scope excludes SYNVOLT)", note: "PB-ORB-CORE is scoped to proven instruments; SYNVOLT is out of scope. A challenger cannot be borrowed silently." },
};

export const MORE_CANDIDATES: Candidate[] = [epsilon, crude, synvolt];
