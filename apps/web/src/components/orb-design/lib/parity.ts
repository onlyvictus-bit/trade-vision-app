/**
 * ORB Command Center — repo-parity fixtures (Task 4).
 * Features verified against the trade-vision-app frontend (branch
 * m4-d6-orchestration-redesign, head 29e9e12) that the 27-section brief did
 * not require but the real app ships: Trader Decision Brief, risk/order-path
 * guard, MarketDNA fusion, Kronos prior, Twin arbiter, indicator reliability
 * v1.83 + result cache, ORB timing leaderboard v1.97, paper reliability/store
 * integrity + execution costs, seeded-replay evidence, AI credential vault,
 * persistent storage/observability, knowledge graph, capability manifest and
 * the 9-workspace parity map.
 * ALL VALUES are deterministic demo fixtures — never backend contracts.
 */
import type { Disagreement, DocGuideRow, RecoveryState, ReviewWarnings } from "./types";

/* ---------- 1. Trader Decision Brief (repo: Jarvis "Trader Decision Brief") ---------- */
export interface BriefCell {
  label: string;
  value: string;
  sub: string;
}

/* ---------- 2. MarketDNA / microstructure (repo: MarketDNA workspace) ---------- */
export interface MarketDnaRow {
  symbol: string;
  status: "MOCK" | "PENDING";
  scores: { price: number | null; volatility: number | null; options: number | null; breadth: number | null; events: number | null; flow: number | null };
  calibrated: { breakout: number | null; failure: number | null; note: string };
  micro: { obi: string | null; absorption: number | null; spoofWarnings: number | null; status: string };
}

/* ---------- 3. Kronos forecast prior (repo: "Kronos Forecast Engine") ---------- */
export interface KronosState {
  serviceStatus: "RESERVED" | "MOCK_FALLBACK" | "SERVICE_READY";
  mode: string;
  modelName: string | null;
  inputValidation: { passed: boolean; candleCount: number; futureCandleRejected: boolean; granularityMismatchRejected: boolean; blockers: string[] };
  sampledPath: { trend: string; expectedReturnPct: number | null; expectedMoveAtr: number | null } | null;
  uncertainty: { score: number | null; discardedForHighUncertainty: boolean; validUntil: string | null };
  isolation: { dependencyIsolated: boolean; heavyMlInMainApi: boolean };
  note: string;
}

/* ---------- 4. Twin Machine arbiter (repo: "Twin Machine Arbiter/Dashboard") ---------- */
export interface TwinState {
  behaviorDecision: string;
  kronosDirection: string;
  agreementState: "AGREE" | "DISAGREE" | "KRONOS_UNKNOWN" | "PENDING";
  agreementScore: number | null;
  arbiterAction: "WAIT" | "NO_TRADE" | "REVIEW";
  tradeAllowed: boolean;
  orderRoutingEnabled: boolean;
  conflictReasons: string[];
  evidenceHash: string;
  twinAgreementHash: string | null;
}

/* ---------- 5. Indicator reliability drilldown v1.83 + result cache ---------- */
export interface IndicatorReliability {
  indicatorId: string;
  historySource: string;
  persistedRows: number;
  countedSamples: number;
  pendingRows: number;
  lagWeight: number;
  reliabilityMultiplier: number;
  fixtureFallback: boolean;
  latestLabels: { label: string; when: string; counted: boolean }[];
}
export interface IndicatorCacheRow {
  symbol: string;
  timeframe: string;
  status: "FRESH" | "STALE" | "MISSING";
  artifactVersion: string;
  hash: string;
  savedAt: string | null;
}

/* ---------- 6. ORB timing leaderboard v1.97 ---------- */
export interface TimingLeaderboardEntry {
  symbol: string;
  verdict: "OK" | "INSUFFICIENT_DATA" | "UNSUPPORTED_CONFIG";
  bestWindow: [string, string] | null;
  topCompositeScore: number | null;
  compositeSpread: number | null;
  sessionDays: number;
}
export interface TimingLeaderboard {
  runId: string;
  state: string;
  defaultWindows: string[];
  entries: TimingLeaderboardEntry[];
  windowWinCounts: Record<string, number>;
  exportUrl: string | null;
  note: string;
}

/* ---------- 7. Paper reliability / store integrity / execution costs (v1.93-1.94) ---------- */
export interface PaperStoreState {
  reliability: { state: string; completedSampleCount: number; minimumSampleCount: number; bayesianWinRate: number | null; note: string };
  storeIntegrity: { integrityPassed: boolean; paperRecordCount: number; completedOutcomeCount: number; orphanOutcomeCount: number; note: string };
  costBreakdown: { spreadR: number; slippageR: number; impactR: number; brokerageR: number; totalR: number; note: string };
  replayReservation: { timeframes: string[]; directions: string[]; horizons: number[]; reservedBars: number; note: string };
}

/* ---------- 8. Replay evidence extras (repo: Replay workspace) ---------- */
export interface ReplayExtras {
  guide: { shows: string; doesNotShow: string; whereChart: string; whyItMatters: string };
  seededReplay: { seed: number; state: string; events: number; watermark: string; note: string };
  executionSimulation: { slippagePct: number; partialFillProbability: number; adverseSelectionRisk: string; note: string };
  replayArchive: { scenarioId: string; seed: number; eventCount: number; deterministic: boolean }[];
  pitSnapshots: { symbol: string; seed: number; payloadHash: string; immutable: boolean }[];
  featureRegistry: { name: string; pipelineVersion: string; featureHash: string }[];
}

/* ---------- 9. AI credential vault (repo: System workspace) ---------- */
export interface AiVaultState {
  vaultLocked: boolean;
  secretKeyConfigured: boolean;
  secretKeySource: string | null;
  localSecretKeyPath: string;
  vaultPath: string;
  geminiConfiguredSlots: number;
  geminiTotalSlots: number;
  geminiActiveSlot: string | null;
  grokConfigured: boolean;
  liveTradingBlocked: boolean;
  note: string;
}

/* ---------- 10. Persistent storage / observability / audit chain ---------- */
export interface SystemOpsState {
  storage: { label: string; count: number }[];
  dbPath: string;
  observability: { logFormat: string; requestCount: number; errorCount: number; p95LatencyMs: number; requiredFields: number };
  workspaceLayout: { workspaceId: string; version: number; panelCount: number; updatedAt: string };
  auditChain: { chainValid: boolean; eventCount: number; hashedEventCount: number; headHash: string; algorithm: string };
}

/* ---------- 11. Knowledge graph (repo: Knowledge workspace) ---------- */
export interface KnowledgeGraphState {
  root: string;
  generatedAt: string;
  domains: Record<string, number>;
  nodeCount: number;
  note: string;
}

/* ---------- 12. Capability manifest (repo: Implementation workspace) ---------- */
export interface CapabilityManifestRow {
  name: string;
  status: "IMPLEMENTED" | "PARTIAL" | "PLANNED";
  uiModule: string;
}

/* ---------- 13. Workspace parity map (repo: 9 workspaces) ---------- */
export interface ParityMapRow {
  workspace: string;
  repoPanels: number;
  representation: "FULL" | "REPRESENTED" | "ABBREVIATED" | "NOT_IN_PAGE";
  where: string;
  note: string;
}

/* ---------- 14. Risk / order-path guard (repo: Cockpit safety panels) ---------- */
export interface RiskGuardState {
  portfolioGovernor: { grossExposurePct: number; sectorConcentrationPct: number; correlationClusterRisk: string; badge: string };
  riskPanel: { hypotheticalExposure: string; maxDrawdownSimulated: number; var95: number; disclaimer: string };
  orderPathGuard: {
    simulationOnly: boolean;
    liveOrderRoutingEnabled: boolean;
    brokerCredentialsConfigured: boolean;
    killSwitchState: string;
    acceptsSimulatedOrders: boolean;
    blocksReason: string;
  };
  integrity: { dataSource: string; disclaimer: string; assumptions: string[] };
}

/* ================================================================== */
/* ============================ FIXTURES ============================ */
/* ================================================================== */

import type { Candidate } from "./types";

/* ---------- Trader Decision Brief — derived per candidate ---------- */
export function traderBriefFor(c: Candidate): BriefCell[] {
  const d = c.d6;
  const s = c.scenario;
  const orh = s.overlays.orh;
  const orl = s.overlays.orl;
  const entry =
    s.orState !== "BUILDING" && orh !== null
      ? `${(orh + s.tickSize).toFixed(2)} (ORH + 1 tick stop-entry)`
      : null;
  const stop =
    entry !== null && orl !== null
      ? `${orl.toFixed(2)} (ORL − buffer)`
      : null;
  const target =
    entry !== null && orh !== null && orl !== null
      ? `${(orh + (orh - orl)).toFixed(2)} (1R structure)` : null;
  const lastEvent = s.events[s.events.length - 1];
  const patternNow = lastEvent && s.orState !== "BUILDING"
    ? lastEvent.kind.replace(/_/g, " ").toLowerCase()
    : "pending (OR building)";
  return [
    { label: "Decision", value: d.band, sub: d.direction ? `direction supplied: ${d.direction}` : "direction not supplied by D6" },
    { label: "Entry", value: entry ?? "—", sub: entry ? "trigger level — not a fill" : "OR not locked — no entry derivable" },
    { label: "Stop", value: stop ?? "—", sub: stop ? (d.invalidation || "invalidation owned by D6 card") : "requires locked OR" },
    { label: "Target", value: target ?? "—", sub: target ? "1R structural reference" : "requires locked OR" },
    { label: "Invalid", value: d.invalidation || "—", sub: "D6-owned invalidation" },
    { label: "MTF", value: "BLOCKED", sub: "5m/15m/1H build requires backend closed-candle run (prototype: not run)" },
    { label: "Pattern now", value: patternNow, sub: "from last closed-candle event receipt" },
    { label: "Indicator memory", value: "not loaded", sub: "backend sequence memory not wired in prototype" },
    { label: "Similar history", value: "0 used", sub: `${c.symbol} analogs live in Research zone — not fused here` },
    { label: "AI one-line", value: "MOCK", sub: "advisors are mock-labelled; no provider request exists" },
    { label: "Kronos", value: "RESERVED", sub: "forecast prior only — see Kronos panel" },
    { label: "Safety", value: "GATES OPEN→WAIT", sub: "blocking gates shown in D6 card; live routing disabled" },
  ];
}

/* ---------- MarketDNA per candidate ---------- */
export const MARKET_DNA: Record<string, MarketDnaRow> = {
  alphamot: { symbol: "ALPHAMOT", status: "MOCK",
    scores: { price: 62, volatility: 58, options: null, breadth: 44, events: 71, flow: null },
    calibrated: { breakout: 0.31, failure: 0.26, note: "calibration set frozen 2026-09; thin support — context only" },
    micro: { obi: "+0.18", absorption: 3, spoofWarnings: 1, status: "MOCK" } },
  betastl: { symbol: "BETASTL", status: "MOCK",
    scores: { price: 38, volatility: 66, options: null, breadth: 41, events: 52, flow: null },
    calibrated: { breakout: 0.22, failure: 0.41, note: "failed-break/reclaim day shape weights" },
    micro: { obi: "-0.09", absorption: 5, spoofWarnings: 0, status: "MOCK" } },
  gammapharm: { symbol: "GAMMAPHARM", status: "MOCK",
    scores: { price: 47, volatility: 35, options: 49, breadth: 55, events: 88, flow: null },
    calibrated: { breakout: null, failure: null, note: "event-blocked session — calibration suppressed" },
    micro: { obi: null, absorption: null, spoofWarnings: null, status: "PENDING — feed not simulated" } },
  deltacem: { symbol: "DELTACEM", status: "MOCK",
    scores: { price: 41, volatility: 44, options: null, breadth: 39, events: 24, flow: null },
    calibrated: { breakout: 0.18, failure: 0.35, note: "blocked breakout window; priors unrefreshed" },
    micro: { obi: "+0.04", absorption: 1, spoofWarnings: 0, status: "MOCK" } },
  epslonymg: { symbol: "EPSLONFMG", status: "MOCK",
    scores: { price: 33, volatility: 52, options: null, breadth: 61, events: 47, flow: null },
    calibrated: { breakout: null, failure: null, note: "non-F&O — options/flow inputs absent by design" },
    micro: { obi: null, absorption: null, spoofWarnings: null, status: "NOT_APPLICABLE — no derivatives depth feed" } },
  crdeoil: { symbol: "CRDEOIL", status: "MOCK",
    scores: { price: 56, volatility: 73, options: 61, breadth: null, events: 40, flow: 58 },
    calibrated: { breakout: 0.27, failure: 0.29, note: "commodity roll/settlement mismatch under review" },
    micro: { obi: "+0.11", absorption: 2, spoofWarnings: 2, status: "MOCK" } },
  synvolt: { symbol: "SYNVOLT", status: "MOCK",
    scores: { price: 44, volatility: 49, options: null, breadth: 50, events: 55, flow: null },
    calibrated: { breakout: 0.24, failure: 0.28, note: "no proven playbook — priors informational only" },
    micro: { obi: "-0.02", absorption: 0, spoofWarnings: 1, status: "MOCK" } },
};

/* ---------- Kronos per candidate (research-only forecast prior) ---------- */
export const KRONOS: Record<string, KronosState> = {
  alphamot: { serviceStatus: "MOCK_FALLBACK", mode: "forecast prior only", modelName: "kronos-mock-v0.46",
    inputValidation: { passed: true, candleCount: 67, futureCandleRejected: true, granularityMismatchRejected: true, blockers: [] },
    sampledPath: { trend: "UP", expectedReturnPct: 0.34, expectedMoveAtr: 0.62 },
    uncertainty: { score: 0.58, discardedForHighUncertainty: false, validUntil: "10:52 IST" },
    isolation: { dependencyIsolated: true, heavyMlInMainApi: false },
    note: "Mock fallback in prototype. Kronos receives point-in-time candle context; it cannot execute orders, override no-trade, or override risk." },
  betastl: { serviceStatus: "MOCK_FALLBACK", mode: "forecast prior only", modelName: "kronos-mock-v0.46",
    inputValidation: { passed: true, candleCount: 67, futureCandleRejected: true, granularityMismatchRejected: true, blockers: [] },
    sampledPath: { trend: "DOWN", expectedReturnPct: -0.21, expectedMoveAtr: 0.55 },
    uncertainty: { score: 0.66, discardedForHighUncertainty: false, validUntil: "10:52 IST" },
    isolation: { dependencyIsolated: true, heavyMlInMainApi: false },
    note: "Direction conflicts with reclaim observation — Twin arbiter reduces action, never upgrades." },
  gammapharm: { serviceStatus: "RESERVED", mode: "reserved", modelName: null,
    inputValidation: { passed: false, candleCount: 0, futureCandleRejected: false, granularityMismatchRejected: false, blockers: ["event-blocked session — no forecast requested"] },
    sampledPath: null, uncertainty: { score: null, discardedForHighUncertainty: false, validUntil: null },
    isolation: { dependencyIsolated: true, heavyMlInMainApi: false },
    note: "No forecast consumed on event-blocked days in the reference build." },
  deltacem: { serviceStatus: "MOCK_FALLBACK", mode: "forecast prior only", modelName: "kronos-mock-v0.46",
    inputValidation: { passed: true, candleCount: 67, futureCandleRejected: true, granularityMismatchRejected: true, blockers: [] },
    sampledPath: { trend: "UP", expectedReturnPct: 0.12, expectedMoveAtr: 0.44 },
    uncertainty: { score: 0.74, discardedForHighUncertainty: true, validUntil: null },
    isolation: { dependencyIsolated: true, heavyMlInMainApi: false },
    note: "Sampled path DISCARDED for high uncertainty — panel shows the discard honestly." },
  epslonymg: { serviceStatus: "RESERVED", mode: "reserved", modelName: null,
    inputValidation: { passed: false, candleCount: 0, futureCandleRejected: false, granularityMismatchRejected: false, blockers: ["confirmation incomplete — forecast not requested"] },
    sampledPath: null, uncertainty: { score: null, discardedForHighUncertainty: false, validUntil: null },
    isolation: { dependencyIsolated: true, heavyMlInMainApi: false },
    note: "Reserved state shown rather than an invented number." },
  crdeoil: { serviceStatus: "MOCK_FALLBACK", mode: "forecast prior only", modelName: "kronos-mock-v0.46",
    inputValidation: { passed: false, candleCount: 61, futureCandleRejected: true, granularityMismatchRejected: true, blockers: ["settlement/roll mismatch — granularity guard tripped"] },
    sampledPath: null, uncertainty: { score: null, discardedForHighUncertainty: false, validUntil: null },
    isolation: { dependencyIsolated: true, heavyMlInMainApi: false },
    note: "Input guard BLOCKED the request — the guard working is the feature." },
  synvolt: { serviceStatus: "RESERVED", mode: "reserved", modelName: null,
    inputValidation: { passed: true, candleCount: 67, futureCandleRejected: true, granularityMismatchRejected: true, blockers: [] },
    sampledPath: { trend: "FLAT", expectedReturnPct: 0.04, expectedMoveAtr: 0.31 },
    uncertainty: { score: 0.69, discardedForHighUncertainty: false, validUntil: "10:52 IST" },
    isolation: { dependencyIsolated: true, heavyMlInMainApi: false },
    note: "Flat prior with no playbook — never acts as a proxy setup." },
};

/* ---------- Twin machine per candidate ---------- */
export const TWIN: Record<string, TwinState> = {
  alphamot: { behaviorDecision: "WATCH (developing)", kronosDirection: "UP", agreementState: "AGREE", agreementScore: 0.72, arbiterAction: "REVIEW", tradeAllowed: false, orderRoutingEnabled: false,
    conflictReasons: ["agreement is NOT permission — band remains D6-owned"], evidenceHash: "twinev:9f41c2a8", twinAgreementHash: "twinh:5c02bb31" },
  betastl: { behaviorDecision: "WATCH (reclaim)", kronosDirection: "DOWN", agreementState: "DISAGREE", agreementScore: 0.31, arbiterAction: "WAIT", tradeAllowed: false, orderRoutingEnabled: false,
    conflictReasons: ["Kronos prior down vs reclaim observation", "conflict reduces action to WAIT — never upgrades unsafe setups"], evidenceHash: "twinev:77d0e410", twinAgreementHash: "twinh:1a93fe05" },
  gammapharm: { behaviorDecision: "WAIT (event)", kronosDirection: "UNKNOWN", agreementState: "KRONOS_UNKNOWN", agreementScore: null, arbiterAction: "WAIT", tradeAllowed: false, orderRoutingEnabled: false,
    conflictReasons: ["no forecast consumed on event-blocked day"], evidenceHash: "twinev:b2648fa9", twinAgreementHash: null },
  deltacem: { behaviorDecision: "WAIT (blocked)", kronosDirection: "UP", agreementState: "DISAGREE", agreementScore: 0.42, arbiterAction: "WAIT", tradeAllowed: false, orderRoutingEnabled: false,
    conflictReasons: ["high-uncertainty prior discarded", "breakout blocked by event window"], evidenceHash: "twinev:3381cc72", twinAgreementHash: "twinh:8de1a4c9" },
  epslonymg: { behaviorDecision: "WAIT (incomplete)", kronosDirection: "UNKNOWN", agreementState: "PENDING", agreementScore: null, arbiterAction: "WAIT", tradeAllowed: false, orderRoutingEnabled: false,
    conflictReasons: ["confirmation cycle incomplete — twin comparison meaningless yet"], evidenceHash: "twinev:50b7d1e6", twinAgreementHash: null },
  crdeoil: { behaviorDecision: "WAIT (guard)", kronosDirection: "UNKNOWN", agreementState: "PENDING", agreementScore: null, arbiterAction: "NO_TRADE", tradeAllowed: false, orderRoutingEnabled: false,
    conflictReasons: ["input guard rejected forecast request (settlement mismatch)"], evidenceHash: "twinev:e19c04ab", twinAgreementHash: null },
  synvolt: { behaviorDecision: "WAIT (no playbook)", kronosDirection: "FLAT", agreementState: "AGREE", agreementScore: 0.61, arbiterAction: "WAIT", tradeAllowed: false, orderRoutingEnabled: false,
    conflictReasons: ["flat prior is not a setup; no proven playbook exists"], evidenceHash: "twinev:2ac9f7d3", twinAgreementHash: "twinh:6b459de0" },
};

/* ---------- Indicator reliability v1.83 + result cache ---------- */
export const INDICATOR_RELIABILITY: IndicatorReliability[] = [
  { indicatorId: "si_macd_ta", historySource: "persisted indicator signal history (fixture)", persistedRows: 1842, countedSamples: 1207, pendingRows: 45,
    lagWeight: 0.35, reliabilityMultiplier: 0.94, fixtureFallback: false,
    latestLabels: [ { label: "WIN", when: "2026-10-22 14:45", counted: false }, { label: "LOSS", when: "2026-10-22 11:20", counted: true }, { label: "WIN", when: "2026-10-21 15:05", counted: true } ] },
  { indicatorId: "si_ema_structure", historySource: "persisted indicator signal history (fixture)", persistedRows: 921, countedSamples: 610, pendingRows: 12,
    lagWeight: 0.5, reliabilityMultiplier: 0.88, fixtureFallback: true,
    latestLabels: [ { label: "LOSS", when: "2026-10-22 13:10", counted: true }, { label: "WIN", when: "2026-10-22 09:47", counted: true } ] },
];
export const INDICATOR_CACHE: IndicatorCacheRow[] = [
  { symbol: "ALPHAMOT", timeframe: "5m", status: "FRESH", artifactVersion: "v1.82", hash: "cch:41a9…e7", savedAt: "2026-10-23 09:41" },
  { symbol: "ALPHAMOT", timeframe: "15m", status: "FRESH", artifactVersion: "v1.82", hash: "cch:93bd…12", savedAt: "2026-10-23 09:41" },
  { symbol: "BETASTL", timeframe: "5m", status: "STALE", artifactVersion: "v1.82", hash: "cch:02cd…9a", savedAt: "2026-10-22 15:30" },
  { symbol: "CRDEOIL", timeframe: "5m", status: "MISSING", artifactVersion: "v1.82", hash: "—", savedAt: null },
];

/* ---------- ORB timing leaderboard v1.97 ---------- */
export const TIMING_LEADERBOARD: TimingLeaderboard = {
  runId: "orb-timing-run-20261023-a7f3",
  state: "COMPLETED",
  defaultWindows: ["09:20", "09:30", "09:35", "09:40"],
  entries: [
    { symbol: "RELIANCE", verdict: "OK", bestWindow: ["09:20", "09:35"], topCompositeScore: 1.42, compositeSpread: 0.31, sessionDays: 486 },
    { symbol: "SBIN", verdict: "OK", bestWindow: ["09:20", "09:40"], topCompositeScore: 1.18, compositeSpread: 0.44, sessionDays: 486 },
    { symbol: "TCS", verdict: "OK", bestWindow: ["09:30", "09:40"], topCompositeScore: 0.96, compositeSpread: 0.52, sessionDays: 486 },
    { symbol: "HDFCBANK", verdict: "INSUFFICIENT_DATA", bestWindow: null, topCompositeScore: null, compositeSpread: null, sessionDays: 118 },
  ],
  windowWinCounts: { "09:20": 14, "09:30": 9, "09:35": 11, "09:40": 7 },
  exportUrl: null,
  note: "Per-stock ORB clock-window research on 5m HSTRY data. Research only — no trade authority. Leaderboard ranks windows; it never freezes one silently.",
};

/* ---------- Paper store state (v1.93–1.94) ---------- */
export const PAPER_STORE: PaperStoreState = {
  reliability: { state: "INSUFFICIENT COMPLETED EVIDENCE", completedSampleCount: 3, minimumSampleCount: 30, bayesianWinRate: 0.55,
    note: "Only completed point-in-time outcomes are counted; pending rows are neither wins nor losses." },
  storeIntegrity: { integrityPassed: true, paperRecordCount: 7, completedOutcomeCount: 3, orphanOutcomeCount: 0,
    note: "Atomic store monitor: every intent binds an outcome or carries an explicit orphan flag. Orphans > 0 block new records." },
  costBreakdown: { spreadR: 0.062, slippageR: 0.041, impactR: 0.018, brokerageR: 0.014, totalR: 0.135,
    note: "Deterministic local cost model — spread + slippage + impact + brokerage, netted before R display." },
  replayReservation: { timeframes: ["1m", "5m", "15m"], directions: ["LONG", "SHORT"], horizons: [3, 6, 12], reservedBars: 6,
    note: "Later closed candles are RESERVED for explicit paper-outcome evaluation — they are never leaked into the decision view." },
};

/* ---------- Replay evidence extras ---------- */
export const REPLAY_EXTRAS: ReplayExtras = {
  guide: {
    shows: "Replay proof — a saved market sequence can be replayed the same way again.",
    doesNotShow: "No real trade history. Safe replay and simulation evidence only.",
    whereChart: "The candle chart, indicator overlays and selected-candle evidence live in the Decision chart.",
    whyItMatters: "Check which data, features and simulated execution assumptions were used before trusting a result.",
  },
  seededReplay: { seed: 42, state: "PAUSED", events: 1420, watermark: "evt-wm:9c31ab77", note: "Same seed + scenario must recreate the same event path — determinism is the product." },
  executionSimulation: { slippagePct: 0.05, partialFillProbability: 0.22, adverseSelectionRisk: "MODERATE",
    note: "Practice fill model: estimates slippage, partial fill chance and adverse selection. Sends nothing to any execution system." },
  replayArchive: [
    { scenarioId: "gap-up-vs-level", seed: 42, eventCount: 1420, deterministic: true },
    { scenarioId: "failed-break-reclaim", seed: 7, eventCount: 1390, deterministic: true },
    { scenarioId: "event-blocked-breakout", seed: 13, eventCount: 1188, deterministic: true },
    { scenarioId: "commodity-roll-mismatch", seed: 99, eventCount: 964, deterministic: true },
  ],
  pitSnapshots: [
    { symbol: "ALPHAMOT", seed: 42, payloadHash: "pit:6f2a…c4", immutable: true },
    { symbol: "BETASTL", seed: 7, payloadHash: "pit:a81b…3d", immutable: true },
    { symbol: "CRDEOIL", seed: 99, payloadHash: "pit:44ce…90", immutable: true },
  ],
  featureRegistry: [
    { name: "orb_width_atr14", pipelineVersion: "v1.82", featureHash: "feat:1c90…7a" },
    { name: "rvol_first15", pipelineVersion: "v1.82", featureHash: "feat:77aa…21" },
    { name: "mtf_alignment_score", pipelineVersion: "v1.94", featureHash: "feat:e3d1…08" },
    { name: "derivatives_skew_norm", pipelineVersion: "v1.94", featureHash: "feat:9be0…cc" },
  ],
};

/* ---------- AI credential vault ---------- */
export const AI_VAULT: AiVaultState = {
  vaultLocked: true,
  secretKeyConfigured: true,
  secretKeySource: "local unlock file",
  localSecretKeyPath: "data/secrets/tradevision_secret.key",
  vaultPath: "data/secrets/ai_credentials.enc",
  geminiConfiguredSlots: 3,
  geminiTotalSlots: 5,
  geminiActiveSlot: "slot-2",
  grokConfigured: false,
  liveTradingBlocked: true,
  note: "Prototype shows the vault contract only — no real key entry, no masked secrets, no provider request. Plain secrets never return to the browser in the reference app.",
};

/* ---------- System ops ---------- */
export const SYSTEM_OPS: SystemOpsState = {
  storage: [
    { label: "Audit events", count: 51208 }, { label: "Replay sessions", count: 214 }, { label: "Replay events", count: 304911 },
    { label: "Capability snapshots", count: 96 }, { label: "PIT snapshots", count: 1430 }, { label: "Feature versions", count: 38 },
    { label: "Workspace layouts", count: 12 }, { label: "Request logs", count: 98441 }, { label: "Behavior runs", count: 307 },
    { label: "Behavior memory", count: 6729 }, { label: "Safety reports", count: 412 }, { label: "Memory quarantines", count: 9 },
    { label: "Golden fixtures", count: 64 }, { label: "Release checklists", count: 27 }, { label: "Release approvals", count: 19 },
    { label: "Evidence bundles", count: 31 }, { label: "Evidence artifacts", count: 488 }, { label: "Scenario coverage", count: 22 },
  ],
  dbPath: "data/tradevision.db (fixture path)",
  observability: { logFormat: "json", requestCount: 98441, errorCount: 137, p95LatencyMs: 218, requiredFields: 11 },
  workspaceLayout: { workspaceId: "orb-command-center", version: 3, panelCount: 24, updatedAt: "2026-10-23 09:41 IST" },
  auditChain: { chainValid: true, eventCount: 51208, hashedEventCount: 51208, headHash: "head:9a7f…3e1c", algorithm: "sha256-chain" },
};

/* ---------- Knowledge graph ---------- */
export const KNOWLEDGE_GRAPH: KnowledgeGraphState = {
  root: "docs/graph (fixture mirror)",
  generatedAt: "2026-09-17",
  domains: { decision_spine: 214, indicators: 178, data_pipelines: 143, safety: 121, paper_lifecycle: 97, integrations: 66, frontend: 82 },
  nodeCount: 901,
  note: "Codebase knowledge graph: file/domain counts, generated offline. Navigation aid — not evidence of working features.",
};

/* ---------- Capability manifest ---------- */
export const CAPABILITY_MANIFEST: CapabilityManifestRow[] = [
  { name: "ORB guidance run (closed-candle MTF)", status: "IMPLEMENTED", uiModule: "jarvis/orb-guidance" },
  { name: "Paper records + lifecycle outcomes", status: "IMPLEMENTED", uiModule: "jarvis/orb-paper" },
  { name: "ORB reliability + store health", status: "IMPLEMENTED", uiModule: "jarvis/orb-reliability" },
  { name: "Timing research leaderboard", status: "IMPLEMENTED", uiModule: "research/timing-lab" },
  { name: "Indicator reliability drilldown", status: "IMPLEMENTED", uiModule: "jarvis/indicators-v1.83" },
  { name: "Kronos service bridge", status: "PARTIAL", uiModule: "research/kronos" },
  { name: "Twin arbiter", status: "PARTIAL", uiModule: "research/twin" },
  { name: "OpenAlgo handoff gate", status: "PARTIAL", uiModule: "jarvis/openalgo-gates" },
  { name: "AI credential vault", status: "IMPLEMENTED", uiModule: "system/ai-credentials" },
  { name: "TrendForge research intake", status: "PARTIAL", uiModule: "api-only (no trader button by design)" },
  { name: "Live order routing", status: "PLANNED", uiModule: "permanently blocked in research builds" },
];

/* ---------- Workspace parity map (answers: what does the repo have?) ---------- */
export const WORKSPACE_PARITY: ParityMapRow[] = [
  { workspace: "Cockpit", repoPanels: 4, representation: "REPRESENTED", where: "Decision zone (D6 card, next observation) + Risk/order-path guard panel", note: "Command board votes are deliberately NOT averaged into D6." },
  { workspace: "MarketDNA", repoPanels: 3, representation: "ABBREVIATED", where: "Context zone — MarketDNA fusion / calibrated probability / microstructure panel", note: "Repo badges these panels MOCK; prototype keeps the same honesty." },
  { workspace: "Behavior", repoPanels: 44, representation: "ABBREVIATED", where: "Context (session rhythm, pattern memory via analogs) + Research (analogs & memory)", note: "44 behavior panels summarized: memory, walk-forward, drift, release checklists are represented by proof/review panels." },
  { workspace: "Research", repoPanels: 30, representation: "REPRESENTED", where: "Research zone (timing lab + leaderboard, Kronos, Twin, playbook, proof, ML)", note: "Chart replay workbench maps to the Decision chart with overlay toggles." },
  { workspace: "Jarvis", repoPanels: 73, representation: "ABBREVIATED", where: "Decision zone (Trader Decision Brief, D6) + Context (evidence) + indicator reliability panel", note: "73 Jarvis panels — the decision-critical subset is shown; Gemini/Grok comparison rooms remain MOCK-labelled advisors." },
  { workspace: "Replay", repoPanels: 7, representation: "FULL", where: "Review zone — Replay + seeded replay evidence/registries panel", note: "Deterministic seeded replay, execution simulation, PIT snapshots, feature registry." },
  { workspace: "Knowledge", repoPanels: 2, representation: "FULL", where: "Review zone — knowledge graph panel", note: "Domain counts + source root." },
  { workspace: "Implementation", repoPanels: 1, representation: "FULL", where: "Review zone — capability manifest inside system panels", note: "Capability manifest rows with status + ui_module." },
  { workspace: "System", repoPanels: 7, representation: "REPRESENTED", where: "Review zone — AI vault, storage & observability, audit chain", note: "Credential vault is display-contract only." },
];

/* ---------- Risk / order-path guard ---------- */
export const RISK_GUARD: RiskGuardState = {
  portfolioGovernor: { grossExposurePct: 18.4, sectorConcentrationPct: 22.0, correlationClusterRisk: "1 cluster flagged (metals)", badge: "mock" },
  riskPanel: { hypotheticalExposure: "$250,000 (simulated)", maxDrawdownSimulated: 6.8, var95: 1.9,
    disclaimer: "Simulation-only risk numbers. No real money, no real positions exist behind these figures." },
  orderPathGuard: { simulationOnly: true, liveOrderRoutingEnabled: false, brokerCredentialsConfigured: false,
    killSwitchState: "ENGAGED (research default)", acceptsSimulatedOrders: true,
    blocksReason: "Live routing requires: configured broker credentials + kill-switch release + governance sign-off. None present in research builds." },
  integrity: { dataSource: "DEMO_FIXTURE", disclaimer: "Every number on this page is a deterministic fixture. Assumptions are listed so results are auditable.",
    assumptions: ["No network calls — all panels read local fixtures", "Missing data shows an explicit dash + reason, never zero", "Archived/rejected rules never render as active", "No Buy/Sell/Execute control exists anywhere on the page"] },
};

/* ---------- Session recovery (reopened / reconnected — store semantics) ---------- */
export const RECOVERY: RecoveryState = {
  restored: true,
  restoredFrom: "local paper store · snapshot snap://DEMO/store-041 (v1.94)",
  paperRecords: 7,
  completedOutcomes: 3,
  duplicates: 0,
  note: "Reopening or reconnecting restores server state from the persistent store — intents are never silently duplicated, and orphan outcomes (>0) block new records until reconciled.",
};

/* ---------- Review warnings (evidence problems made visible) ---------- */
export const REVIEW_WARNINGS: ReviewWarnings = {
  invalidRecords: 0,
  orphanOutcomes: 0,
  missingLinks: 0,
  quarantineRecommendation: "Reliability below minimum completed sample (3/30) — keep WAIT/WATCH cap; recommend quarantine-style review of any playbook whose completed sample < minimum before promotion is even requested.",
  note: "Warnings support review or a quarantine recommendation. They never auto-promote a strategy or grant stronger trading permission.",
};

/* ---------- Known disagreements (recorded, not hidden) ---------- */
export const KNOWN_DISAGREEMENTS: Disagreement[] = [
  { id: "D-01", topic: "Classic core vs discovery stop rule", sides: "classic core uses OR-boundary stops; discovery path computes structure stops — reversal stop math fix (E3) still pending", where: "docs/plans/ORB_CONTEXT_NATIVE_PLAN_V2.md · M4" },
  { id: "D-02", topic: "Final band vocabulary", sides: "arbiter prints PAPER-CANDIDATE; product language maps it to ENTER_PAPER — both appear in models/UI until the single-vocabulary item closes", where: "docs/plans/FINAL_REQUIRED_FLOW.md §8" },
  { id: "D-03", topic: "Context classifier placement", sides: "classify_opening (gap/CPR/zone) is built standalone but not yet wired into the live core — a context value being available does not mean it is an active filter", where: "docs/ORB_SIMPLE_FLOW.md box 3" },
  { id: "D-04", topic: "Indicator coverage", sides: "49 of 94 indicators compute live; the remaining 45 stay absent (never faked) until wired", where: "docs/INDICATOR_INTELLIGENCE_CATALOG.md" },
];

/* ---------- Document guide (where each answer lives) ---------- */
export const DOC_GUIDE: DocGuideRow[] = [
  { doc: "docs/ORB_SIMPLE_FLOW.md", answers: "How ORB works end-to-end — the 9-box map (data → … → human decides), each with its exact Python file and build status." },
  { doc: "docs/plans/FINAL_REQUIRED_FLOW.md", answers: "The required product flow, PaperTradeGuidance object, decision-language table and the acceptance checklist." },
  { doc: "docs/FRONTEND_PANEL_MAP.md", answers: "Which UI surface lives in which component, and the screen → button → API operator map." },
  { doc: "GATES.md", answers: "The G1–G7 gate definitions that decide ELIGIBLE vs blocked." },
  { doc: "SAFETY_INVARIANTS.md", answers: "The research-only envelope: live_trading_blocked, no order routing, human approval required." },
  { doc: "docs/INDICATOR_INTELLIGENCE_CATALOG.md", answers: "The full indicator registry (~94) and which groups are live vs planned." },
  { doc: "docs/plans/ORB_TIMING_RESEARCH_V197.md", answers: "Timing Lab design: opening-window research jobs, leaderboards and CSV export." },
  { doc: "docs/MILESTONE_EASY_EXPLANATION.md", answers: "Plain-language explanations of each milestone for non-engineers." },
];
