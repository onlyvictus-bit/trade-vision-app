/**
 * ORB Command Center — typed view models.
 * Prototype fixtures. Three independent status axes per the brief:
 *   A. Implementation  B. Data  C. Evidence/Proof
 * Nothing here is a backend contract; all values are deterministic
 * synthetic demo data (DEMO mode) and are labelled as such in the UI.
 */

/* ---------- status axes ---------- */
export type ImplStatus =
  | "VERIFIED_WIRED"
  | "CODE_PRESENT_UNVERIFIED"
  | "PARTIAL"
  | "PLANNED"
  | "UNSUPPORTED"
  | "UNVERIFIED";

export type DataStatus =
  | "AVAILABLE"
  | "DEGRADED"
  | "UNAVAILABLE"
  | "UNKNOWN"
  | "STALE"
  | "SUSPECT"
  | "ERROR"
  | "NOT_APPLICABLE"
  | "INSUFFICIENT_HISTORY"
  | "PENDING";

export type ProofStatus =
  | "INFORMATIONAL_UNPROVEN"
  | "RESEARCH_CANDIDATE"
  | "PROOF_ELIGIBLE"
  | "PROMOTED"
  | "REJECTED_NO_VALUE"
  | "HARMFUL"
  | "DEGRADED";

export interface StatusAxes {
  impl: ImplStatus;
  data: DataStatus;
  proof: ProofStatus;
}

/* ---------- D6 / AFRE guidance ---------- */
export type D6Band = "WAIT" | "WATCH" | "PAPER-CANDIDATE";

export interface D6Guidance {
  band: D6Band;
  direction: string | null; // only when supplied by backend
  asOf: string;
  snapshot: string;
  strongestSupport: string;
  strongestOpposition: string;
  dominantBlocker: string | null;
  criticalMissing: string[];
  invalidation: string;
  expiry: string;
  nextObservation: string;
  robustness: "ROBUST" | "FRAGILE" | "MEMORY_DEPENDENT" | "UNRESOLVED";
  evidenceQuality: string;
  dataQuality: string;
  sampleSupport: string;
}

/* ---------- chart ---------- */
export interface Candle {
  /** minute-of-session offset from session open (0 = 09:15 for NSE equity) */
  m: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  forming?: boolean;
}

export type ChartEventKind =
  | "BREAKOUT_LONG"
  | "BREAKDOWN_SHORT"
  | "RETEST_LONG"
  | "RETEST_SHORT"
  | "REVERSAL_SHORT"
  | "REVERSAL_LONG"
  | "FAILED_BREAK_LONG"
  | "FAILED_BREAK_SHORT"
  | "TRAP_HYPOTHESIS"
  | "SECOND_CHANCE_LONG"
  | "INVALIDATED"
  | "STALE"
  | "NO_SETUP";

export interface ChartEvent {
  id: string;
  kind: ChartEventKind;
  minute: number;
  label: string;
  receipt: string;
}

export interface OverlayLevels {
  orh: number | null;
  orl: number | null;
  orMid: number | null;
  pdh: number | null;
  pdl: number | null;
  pdc: number | null;
  settlement: number | null;
  cpr: { pivot: number; bc: number; tc: number } | null;
  /** validated canonical structure levels (e.g. prior swing high) */
  structure: { key: string; price: number; note: string }[];
  vwapSeries: number[] | null; // session VWAP (fixture receipt series)
  bollinger: { upper: number[]; mid: number[]; lower: number[] } | null;
}

export interface ChartScenario {
  sessionOpenClock: string; // "09:15"
  tickSize: number;
  decisionMinute: number; // last visible minute (decision as-of)
  orEndMinute: number; // OR duration end (e.g. 15 => OR-15)
  candles: Candle[];
  overlays: OverlayLevels;
  events: ChartEvent[];
  orState:
    | "BUILDING"
    | "LOCKED"
    | "BREAKOUT_CONFIRMED"
    | "BREAKDOWN_CONFIRMED"
    | "FAILED_BREAK"
    | "NO_SETUP";
  orWidth: number | null;
  orWidthAtr: number | null;
  atr14: number | null;
  volumeAvailable: boolean;
  barsSinceLock: number | null;
}

/* ---------- candidate intake (BUILD-1) ---------- */
export type CandidateScope =
  | "ONLINE_SELECTED"
  | "OFFLINE_RESEARCH_UNIVERSE"
  | "HISTORICAL_RECONSTRUCTED_SELECTION";

export interface ReasonChip {
  code: string;
  label: string;
  tone: "pos" | "neg" | "warn" | "info" | "neutral";
}

export interface Candidate {
  id: string;
  symbol: string;
  name: string;
  kind: "EQUITY" | "COMMODITY_FUT";
  venue: string;
  scenarioTag: string; // which required demo scenario this demonstrates
  scope: CandidateScope;
  intake: {
    reasons: ReasonChip[];
    selectedAt: string;
    source: string;
    gapPct: number | null;
    gapPctReason: string | null; // reason when null
    gapRef: string | null;
    rvol: number | null;
    rvolReason: string | null;
    rvolBasis: string | null;
    intakeValidity: string;
    orState: string;
    d6Band: D6Band | null;
  };
  identity: {
    exchange: string;
    segment: string;
    instrumentType: string;
    contract: string | null;
    expiry: string | null;
    tickSize: number;
    precision: number;
    currency: string;
    lotMultiplier: string;
    timezone: string;
    intervals: string;
    openingAnchor: string;
    sessionClose: string;
    calendarVersion: string;
    commodityNotes: string[]; // raw vs continuous, rollover, OI migration...
    identityBlocker: string | null;
  };
  scenario: ChartScenario;
  prevSession: {
    date: string;
    status: "AVAILABLE" | "UNAVAILABLE" | "SUSPECT";
    unavailableReason?: string;
    o: number | null; h: number | null; l: number | null; c: number | null;
    volume: number | null;
    closeVsSettlement: string | null;
    body: string | null;
    range: string | null;
    closeLocation: string | null;
    completeness: string;
    missingIntervals: string;
    sourceBasis: string;
    corporateActions: string;
    narrative: string;
    patternsAvailable: string[];
    patternsAbsent: string[];
    integrityConflict: string | null;
  };
  priorLocation: {
    raw: "ABOVE_PRIOR_HIGH" | "BELOW_PRIOR_LOW" | "INSIDE_PRIOR_RANGE" | "UNKNOWN";
    interpretation: "TREND_UP" | "TREND_DOWN" | "GAP_FILL" | "RANGE" | "UNKNOWN";
    pdcTouched: boolean;
    pdcClosedBeyond: boolean;
  };
  contextMatrix: ContextRow[];
  derivatives: DerivativesBlock;
  hypotheses: HypothesisBoard;
  d6: D6Guidance;
  playbook: {
    status: string;
    id: string | null;
    version: string | null;
    note: string;
  };
}

export interface ContextRow {
  axis: string;
  state: string;
  relevance: "SUPPORT" | "OPPOSE" | "UNKNOWN" | "NA";
  horizon: string;
  sourceQuality: string;
  applicability: "APPLIES" | "NOT_APPLICABLE";
  frozen: "PRIOR_SESSION_FROZEN" | "CURRENT_DEVELOPING" | "WTD" | "COMPLETED_WEEK";
}

/* ---------- derivatives (BUILD-4 A-E) ---------- */
export interface DerivativesSection {
  key: string;
  title: string;
  axes: StatusAxes;
  summary: string;
  rows: { k: string; v: string; note?: string }[];
  unavailableReason?: string;
}

export interface DerivativesBlock {
  scopeNote: string;
  stockSpecific: DerivativesSection[];
  benchmark: DerivativesSection[];
  applicability: "FNO_STOCK" | "NON_FNO_STOCK" | "COMMODITY";
}

/* ---------- hypotheses (BUILD-4 F) ---------- */
export interface Hypothesis {
  id: string;
  role: "THESIS" | "ANTITHESIS" | "ALTERNATE";
  statement: string;
  mechanism: string;
  direction: string;
  horizon: string;
  requiredTruths: string[];
  supporting: string[];
  opposing: string[];
  missingEvidence: string;
  regimeAssumption: string;
  expectedSequence: string;
  failureSequence: string;
  invalidation: string;
  expiry: string;
  misreadConsequence: string;
  lifecycle: "CANDIDATE" | "ACTIVE" | "STRENGTHENED" | "WEAKENED" | "INVALIDATED";
}

export interface HypothesisBoard {
  marketQuestion: string;
  leading: Hypothesis;
  anti: Hypothesis;
  alternates: Hypothesis[];
  nextObservation: string;
  voiWindow: string;
  provenanceNote: string;
}

/* ---------- research zone ---------- */
export interface TimingCell {
  or: number; // OR duration minutes
  tf: 1 | 3 | 5 | 15;
  sample: number | null;
  netR: number | null;
  winRate: number | null;
  pf: number | null;
  verdict: "OK" | "INSUFFICIENT_DATA" | "UNSUPPORTED";
}

export interface RuleRow {
  id: number;
  family: string;
  condition: string;
  threshold: string;
  requiredFeed: string;
  disposition: "RESEARCH_CANDIDATE" | "ARCHIVED" | "CONFLICT_NEEDS_PROOF" | "BLOCKED_NEEDS_AUDIT";
  proof: string;
}

export interface VariantRow {
  id: string;
  name: string;
  purpose: string;
  impl: ImplStatus;
  data: DataStatus;
  proof: ProofStatus;
  /** named inputs the assessment still lacks (shown, never hidden) */
  missingInputs: string[];
  /** fail-closed: paper ticket allowed ONLY when verified + promoted/eligible + data available */
  paperEligible: boolean;
  /** why paper is not allowed (shown when paperEligible is false) */
  paperBlockReason: string;
}

/* ---------- desk strip (Trading Desk controls · FINAL_REQUIRED_FLOW §3.5) ---------- */
export interface SavedRun {
  id: string;
  scope: string;
  window: string;
  dates: string;
  status: "COMPLETED" | "PARTIAL" | "FAILED";
  netR: number | null;
  note: string;
  exportPath: string;
}

export interface FlowBox {
  n: number;
  box: string;
  plain: string;
  status: "BUILT" | "PARTIAL";
}

export interface Disagreement {
  id: string;
  topic: string;
  sides: string;
  where: string;
}

export interface DocGuideRow {
  doc: string;
  answers: string;
}

export interface RecoveryState {
  restored: boolean;
  restoredFrom: string;
  paperRecords: number;
  completedOutcomes: number;
  duplicates: number;
  note: string;
}

export interface ReviewWarnings {
  invalidRecords: number;
  orphanOutcomes: number;
  missingLinks: number;
  quarantineRecommendation: string;
  note: string;
}

export interface Ticket {
  id: string;
  symbol: string;
  state: "MATURED_WIN" | "MATURED_LOSS" | "PENDING" | "NO_FILL" | "EXPIRED_BLOCKED";
  snapshot: string;
  approvedBy: string;
  entry: number | null;
  exit: number | null;
  costs: number | null;
  netR: number | null;
  mae: number | null;
  mfe: number | null;
  horizon: string;
  maturity: string;
  note: string;
}

export interface BuildStage {
  id: string; // "BUILD-0".."BUILD-14"
  title: string;
  plain: string;
  impl: ImplStatus;
  data: DataStatus;
  proof: ProofStatus;
  owner: string;
  upstream: string;
  consumers: string;
  missing: string;
  authority: string;
  submodules?: string[]; // BUILD-4 only
}

/* ---------- global research fixtures ---------- */
export interface SourceHealthRow {
  provider: string;
  category: string;
  mode: "REALTIME" | "HISTORICAL_PIT" | "EOD_RECONSTRUCTED";
  fields: string;
  quality: string;
  freshness: string;
  pit: string;
  gap: string;
  affected: string;
  data: DataStatus;
}

/* ---------- capability explorer: dependency graph + freshness ---------- */
export type DepHealth = "OK" | "DEGRADED" | "DOWN" | "MOCK";

export interface DepNode {
  id: string;
  label: string;
  sub: string;
  x: number; // SVG viewBox coords (0 0 960 340)
  y: number;
  w: number;
  health: DepHealth;
  detail: string;
}

export interface DepEdge {
  from: string;
  to: string;
  label?: string;
  health: DepHealth;
}

export interface ExplorerSource {
  name: string;
  role: string;
  freshness: string;
  /** 0..100 bar fill; null renders a dash with reason */
  freshnessPct: number | null;
  status: DataStatus;
  note: string;
}

/* ---------- audited paper lifecycle (BUILD-13 workbench) ---------- */
export type AuditApproval = "APPROVED" | "PENDING_APPROVAL" | "REJECTED" | "MODIFY_REQUESTED";

export interface AuditStep {
  label: string;
  state: "DONE" | "PENDING" | "BLOCKED" | "SKIPPED";
  detail: string;
}

export interface AuditTicket {
  id: string;
  symbol: string;
  name: string;
  direction: "LONG" | "SHORT";
  instrument: string;
  inTime: string | null;
  outTime: string | null;
  inTimeReason?: string;
  orderType: string;
  limitPrice: number | null;
  capital: string;
  evidenceHash: string; // SHA-256-style receipt (fixture)
  snapshotHash: string;
  approvalHash: string | null;
  approval: AuditApproval;
  approvedBy: string | null;
  state: Ticket["state"];
  netR: number | null;
  mae: number | null;
  mfe: number | null;
  maturityPct: number | null;
  horizon: string;
  maturity: string;
  note: string;
  steps: AuditStep[];
}

/* ---------- hypothesis board pro ---------- */
export interface EvidenceCard {
  id: string;
  title: string;
  family: string;
  leaning: "LONG" | "SHORT" | "NEUTRAL" | "CONFLICT";
  status: "GOOD" | "MIXED" | "WEAK" | "UNRESOLVED" | "NOT_APPLICABLE";
  weight: string; // human-readable support weight, never a probability
  detail: string;
}

export interface NetExpectation {
  long: number | null;
  short: number | null;
  basis: string;
}

export interface ObservationWindow {
  date: string;
  theme: string;
  window: string;
  watchpoints: string[];
  invalidations: string[];
}
