import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiClientError, ContractValidationError, api } from "../../api/client";
import { ORB_TIMEFRAME_MINUTES, buildOrbGuidancePayload, buildOrbLifecycleSeries } from "../../orbShared";
import {
  isEligibleOrbTicket,
  OrbGuidanceSchema,
  OrbImportResultSchema,
  OrbTicketSchema,
  type OrbDeskApproval,
  type OrbDeskDirection,
  type OrbDeskIssue,
  type OrbDeskIssueSource,
  type OrbDeskObservation,
  type OrbDeskPhase,
  type OrbDeskRecordRecovery,
  type OrbDeskTimeframe,
  type OrbGuidance,
  type OrbImportResult,
  type OrbTicket,
} from "./contracts";

const DEFAULT_ROWS = 390;
const DEFAULT_TIMEOUT_MS = 15_000;

export type OrbCsvInput = {
  symbol: string;
  timeframe: "1m";
  csv_text: string;
  timestamp_column?: string;
  date_column?: string;
  time_column?: string;
  timezone_offset_minutes?: number;
  open_column?: string;
  high_column?: string;
  low_column?: string;
  close_column?: string;
  volume_column?: string;
};

export type UseOrbConnectionOptions = {
  symbol: string;
  timeframe: OrbDeskTimeframe;
  direction: OrbDeskDirection;
  reservedBars: number;
  localRows?: number;
  timeoutMs?: number;
};

type ConnectionErrors = Partial<Record<OrbDeskIssueSource, OrbDeskIssue>>;

function asIssue(source: OrbDeskIssueSource, error: unknown): OrbDeskIssue {
  if (error instanceof ApiClientError) return { source, message: error.message, status: error.status, code: error.code, retryable: error.retryable };
  if (error instanceof ContractValidationError) return { source, message: error.message, code: "contract_validation", retryable: false };
  return { source, message: error instanceof Error ? error.message : "The ORB request failed unexpectedly.", retryable: false };
}

function withTimeout<T>(request: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs / 1000} seconds.`)), timeoutMs);
  });
  return Promise.race([request, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function findMatchingRecord(records: Record<string, unknown>[], approval: OrbDeskApproval) {
  return records.find((record) => record.guidance_id === approval.guidance_id && record.source_snapshot_hash === approval.source_snapshot_hash);
}

/** Existing MOCK/simulated paper-guidance integration. It creates no broker order. */
export function useOrbConnection(options: UseOrbConnectionOptions) {
  const symbol = options.symbol.trim().toUpperCase();
  const localRows = options.localRows ?? DEFAULT_ROWS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const settingsKey = `${symbol}|${options.timeframe}|${options.direction}|${options.reservedBars}|${localRows}`;
  const mountedRef = useRef(true);
  const sequenceRef = useRef(0);
  const buildSequenceRef = useRef(0);
  const previousSettingsRef = useRef(settingsKey);
  const recordingRef = useRef(false);
  const [phase, setPhase] = useState<OrbDeskPhase>("idle");
  const [errors, setErrors] = useState<ConnectionErrors>({});
  const [importResult, setImportResult] = useState<OrbImportResult | null>(null);
  const [guidance, setGuidance] = useState<OrbGuidance | null>(null);
  const [ticket, setTicket] = useState<OrbTicket | null>(null);
  const [tickets, setTickets] = useState<Record<string, unknown>[]>([]);
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [outcomes, setOutcomes] = useState<Record<string, unknown>[]>([]);
  const [monitor, setMonitor] = useState<Record<string, unknown> | null>(null);
  const [playbooks, setPlaybooks] = useState<Record<string, unknown>[]>([]);
  const [build, setBuild] = useState<Record<string, unknown> | null>(null);
  const [analysisInvalidated, setAnalysisInvalidated] = useState(false);
  const [recordRecovery, setRecordRecovery] = useState<OrbDeskRecordRecovery>({ state: "not_attempted" });
  const supported = symbol === "RELIANCE";
  const restriction = supported ? null : "Only the verified local RELIANCE 1m loader is connected; another symbol will not receive substituted sample data.";
  const isCurrent = useCallback((sequence: number) => mountedRef.current && sequence === sequenceRef.current, []);
  const setIssue = useCallback((issue: OrbDeskIssue) => setErrors((current) => ({ ...current, [issue.source]: issue })), []);
  const clearIssue = useCallback((source: OrbDeskIssueSource) => setErrors((current) => {
    const next = { ...current };
    delete next[source];
    return next;
  }), []);

  const refresh = useCallback(async () => {
    const sequence = ++sequenceRef.current;
    setPhase("refreshing");
    const read = async <T,>(source: OrbDeskIssueSource, request: Promise<T>, apply: (response: T) => void) => {
      try {
        const response = await withTimeout(request, timeoutMs, `${source} refresh`);
        if (isCurrent(sequence)) {
          apply(response);
          clearIssue(source);
        }
      } catch (error) {
        if (isCurrent(sequence)) setIssue(asIssue(source, error));
      }
    };
    await Promise.all([
      read("tickets", api.paperGuidanceOrbTickets(symbol, options.timeframe), (response) => setTickets(response.data as Record<string, unknown>[])),
      read("records", api.paperGuidancePaperRecords(symbol, options.timeframe), (response) => setRecords(response.data as Record<string, unknown>[])),
      read("outcomes", api.paperGuidancePaperOutcomes(), (response) => setOutcomes(response.data as Record<string, unknown>[])),
      read("monitor", api.paperGuidanceStorageMonitor(), (response) => setMonitor(response.data as Record<string, unknown>)),
      read("playbooks", api.orbPlaybooks(symbol, options.timeframe, true), (response) => setPlaybooks(response.data as Record<string, unknown>[])),
    ]);
    if (isCurrent(sequence)) setPhase("idle");
  }, [clearIssue, isCurrent, options.timeframe, setIssue, symbol, timeoutMs]);

  const run = useCallback(async (csv?: OrbCsvInput, replaySource?: OrbImportResult) => {
    const csvSymbol = csv?.symbol.trim().toUpperCase();
    const usesCsv = Boolean(csv);
    if (!usesCsv && !supported) {
      setIssue({ source: "data", message: restriction ?? "The selected symbol is unavailable.", code: "unsupported_symbol", retryable: false });
      setPhase("error");
      return null;
    }
    if (csv && (csvSymbol !== symbol || csv.timeframe !== "1m")) {
      setIssue({ source: "data", message: "CSV input must match the selected symbol and use the verified 1m source timeframe.", code: "csv_symbol_or_timeframe_mismatch", retryable: false });
      setPhase("error");
      return null;
    }
    const sequence = ++sequenceRef.current;
    ++buildSequenceRef.current;
    setPhase("loading_data");
    clearIssue("data");
    clearIssue("guidance");
    clearIssue("record");
    clearIssue("observe");
    setImportResult(null);
    setGuidance(null);
    setTicket(null);
    setBuild(null);
    setAnalysisInvalidated(true);
    setRecordRecovery({ state: "not_attempted" });
    let guidanceStarted = false;
    try {
      const importedResponse = replaySource ? {data: replaySource} : csv
        ? await withTimeout(api.behaviorImportOhlcv({ ...csv, symbol, persist_snapshot: false }), timeoutMs, "CSV data load")
        : await withTimeout(api.behaviorImportLocalReliancePreview(localRows, "tail", false), timeoutMs, "RELIANCE data load");
      const imported = OrbImportResultSchema.parse(importedResponse.data);
      if (imported.symbol.trim().toUpperCase() !== symbol || imported.timeframe !== "1m") {
        throw new Error("The imported data does not match the selected symbol and 1m source contract.");
      }
      if (imported.safe_for_research !== true) {
        throw new Error("The server did not mark the imported data safe for research.");
      }
      if (!isCurrent(sequence)) return null;
      if (imported.series.symbol!==symbol || imported.series.timeframe!=="1m" ||
          imported.series.bars.some((b,i,all)=>(b.symbol && b.symbol!==symbol)||(b.timeframe&&b.timeframe!=="1m")||(i>0&&b.timestamp_ns<=all[i-1].timestamp_ns)||b.timestamp_ns>Date.now()*1e6-60e9)) {
        throw new Error("Source identity, order or closed-candle time could not be verified.");
      }
      setImportResult(imported);
      setPhase("analyzing");
      const payload = buildOrbGuidancePayload(imported, options.timeframe, options.direction, options.reservedBars);
      guidanceStarted = true;
      const response = await withTimeout(api.paperGuidanceRun(payload), timeoutMs, "ORB guidance");
      const parsed = OrbGuidanceSchema.parse(response.data);
      if (!isCurrent(sequence)) return null;
      if (parsed.symbol!==symbol||parsed.timeframe!==options.timeframe||
          (parsed.orb_ticket && (parsed.orb_ticket.symbol!==symbol||parsed.orb_ticket.timeframe!==options.timeframe||
            parsed.orb_ticket.decision_time_ns!==payload.decision_time_ns||parsed.orb_ticket.source_snapshot_hash!==parsed.snapshot_hash||
            parsed.orb_ticket.guidance_id!==parsed.guidance_id))) throw new Error("Guidance identity or decision snapshot mismatch. Run again.");
      setGuidance(parsed);
      setTicket(parsed.orb_ticket ?? null);
      setAnalysisInvalidated(false);
      setPhase("idle");
      void refresh();
      return parsed;
    } catch (error) {
      if (isCurrent(sequence)) {
        setIssue(asIssue(guidanceStarted ? "guidance" : "data", error));
        setGuidance(null);
        setTicket(null);
        setPhase("error");
      }
      return null;
    }
  }, [clearIssue, isCurrent, localRows, options.direction, options.reservedBars, options.timeframe, refresh, restriction, setIssue, supported, symbol, timeoutMs]);

  const buildCandidate = useCallback(async () => {
    if (!importResult) {
      setIssue({ source: "build", message: "Load source candles before building an ORB candidate.", code: "missing_source", retryable: false });
      return null;
    }
    const sequence = ++buildSequenceRef.current;
    const buildSettingsKey = settingsKey;
    try {
      clearIssue("build");
      const payload = buildOrbGuidancePayload(importResult, options.timeframe, options.direction, options.reservedBars);
      const response = await withTimeout(api.orbBuild({series:payload.series,decision_time_ns:payload.decision_time_ns,config:{direction:options.direction}}), timeoutMs, "ORB build");
      if (!mountedRef.current || sequence !== buildSequenceRef.current || previousSettingsRef.current !== buildSettingsKey) return null;
      const result=response.data;
      if(result.symbol!==symbol||result.timeframe!==options.timeframe||result.decision_time_ns!==payload.decision_time_ns||
         (result.config as {direction?:string})?.direction!==options.direction||result.trade_allowed!==false||result.research_only!==true||result.no_future_leakage!==true) throw new Error("Unverified range result. Run again.");
      setBuild(response.data as Record<string, unknown>);
      return response.data as Record<string, unknown>;
    } catch (error) {
      if (mountedRef.current && sequence === buildSequenceRef.current && previousSettingsRef.current === buildSettingsKey) setIssue(asIssue("build", error));
      return null;
    }
  }, [clearIssue, importResult, options.direction, options.reservedBars, options.timeframe, setIssue, settingsKey, timeoutMs]);

  const record = useCallback(async (approval: OrbDeskApproval) => {
    if (recordingRef.current) {
      setIssue({ source: "record", message: "A paper-record request is already in progress.", code: "duplicate_submit", retryable: false });
      return null;
    }
    if (!guidance || !isEligibleOrbTicket(ticket)) {
      setIssue({ source: "record", message: "No eligible server ticket is available to record.", code: "ticket_not_eligible", retryable: false });
      return null;
    }
    if (approval.guidance_id !== ticket.guidance_id || approval.source_snapshot_hash !== ticket.source_snapshot_hash) {
      setIssue({ source: "record", message: "The confirmation does not match the currently eligible server ticket.", code: "ticket_mismatch", retryable: false });
      return null;
    }
    if (approval.approval_text !== "RECORD_SIMULATED_PAPER_TRADE" || !Number.isInteger(approval.quantity) || approval.quantity <= 0) {
      setIssue({ source: "record", message: "A positive whole quantity and the exact simulated-paper confirmation are required.", code: "invalid_approval", retryable: false });
      return null;
    }
    recordingRef.current = true;
    setPhase("recording");
    clearIssue("record");
    setRecordRecovery({ state: "not_attempted" });
    try {
      const response = await withTimeout(api.paperGuidanceRecordSimulated(approval), timeoutMs, "Paper record");
      setPhase("idle");
      void refresh();
      return response.data as Record<string, unknown>;
    } catch (error) {
      setIssue(asIssue("record", error));
      setPhase("error");
      try {
        const response = await withTimeout(api.paperGuidancePaperRecords(symbol, options.timeframe), timeoutMs, "Paper record recovery");
        const nextRecords = response.data as Record<string, unknown>[];
        setRecords(nextRecords);
        const matched = findMatchingRecord(nextRecords, approval);
        if (matched) {
          setRecordRecovery({
            state: "reconciled_after_error",
            record: matched,
            message: "A matching server record was found after an error or lost response. Verify it before treating the action as complete.",
          });
        }
      } catch (recoveryError) {
        setIssue(asIssue("records", recoveryError));
      }
      return null;
    } finally {
      recordingRef.current = false;
    }
  }, [clearIssue, guidance, options.timeframe, refresh, setIssue, symbol, ticket, timeoutMs]);

  const observe = useCallback(async (observation: OrbDeskObservation) => {
    const storedRecord = records.find((record) => record.paper_record_id === observation.paper_record_id);
    const storedTicket = ticket?.guidance_id===storedRecord?.guidance_id && ticket?.source_snapshot_hash === observation.source_snapshot_hash
      ? ticket
      : tickets
        .map((candidate) => OrbTicketSchema.safeParse(candidate))
        .find((candidate) => candidate.success && candidate.data.guidance_id === storedRecord?.guidance_id && candidate.data.source_snapshot_hash === observation.source_snapshot_hash)?.data;
    if (!importResult || !storedRecord || !storedTicket) {
      setIssue({ source: "observe", message: "Load matching source candles plus the stored record and ticket before evaluating a paper outcome.", code: "missing_context", retryable: false });
      return null;
    }
    if (storedRecord.symbol !== symbol || storedRecord.timeframe !== options.timeframe || observation.source_snapshot_hash !== storedTicket.source_snapshot_hash) {
      setIssue({ source: "observe", message: "The lifecycle request does not match the current ticket snapshot.", code: "snapshot_mismatch", retryable: false });
      return null;
    }
    const decisionTime = Number(storedTicket.decision_time_ns);
    if (!Number.isFinite(decisionTime)) {
      setIssue({ source: "observe", message: "The guidance response has no usable decision time for lifecycle evaluation.", code: "missing_decision_time", retryable: false });
      return null;
    }
    try {
      setPhase("observing");
      clearIssue("observe");
      const series = buildOrbLifecycleSeries(importResult, options.timeframe, decisionTime);
      const last = series.bars[series.bars.length - 1];
      const durationNs = ORB_TIMEFRAME_MINUTES[options.timeframe] * 60 * 1_000_000_000;
      const response = await withTimeout(api.paperGuidanceObserveSimulated({
        paper_record_id: observation.paper_record_id,
        source_snapshot_hash: observation.source_snapshot_hash,
        series,
        observation_time_ns: Number(last.timestamp_ns) + durationNs,
        max_holding_bars: observation.max_holding_bars ?? 78,
        observation_text: observation.observation_text,
      }), timeoutMs, "Paper lifecycle evaluation");
      setPhase("idle");
      void refresh();
      return response.data as Record<string, unknown>;
    } catch (error) {
      setIssue(asIssue("observe", error));
      setPhase("error");
      return null;
    }
  }, [clearIssue, importResult, options.timeframe, records, refresh, setIssue, symbol, ticket, tickets, timeoutMs]);

  const clear = useCallback(() => {
    ++sequenceRef.current;
    ++buildSequenceRef.current;
    setImportResult(null);
    setGuidance(null);
    setTicket(null);
    setTickets([]);
    setRecords([]);
    setOutcomes([]);
    setMonitor(null);
    setPlaybooks([]);
    setBuild(null);
    setErrors({});
    setAnalysisInvalidated(false);
    setRecordRecovery({ state: "not_attempted" });
    setPhase("idle");
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      ++sequenceRef.current;
    };
  }, []);

  useEffect(() => {
    if (previousSettingsRef.current === settingsKey) return;
    previousSettingsRef.current = settingsKey;
    ++sequenceRef.current;
    ++buildSequenceRef.current;
    setGuidance(null);
    setTicket(null);
    setBuild(null);
    setImportResult(null);
    setTickets([]);
    setRecords([]);
    setOutcomes([]);
    setMonitor(null);
    setPlaybooks([]);
    setErrors({});
    setRecordRecovery({ state: "not_attempted" });
    setAnalysisInvalidated(true);
    setPhase("idle");
  }, [settingsKey]);

  useEffect(() => {
    void refresh();
  }, [refresh, settingsKey]);

  return useMemo(() => ({
    phase,
    errors,
    supported,
    restriction,
    importResult,
    sourceSeries: importResult?.series ?? null,
    dataQuality: importResult?.quality ?? null,
    sourcePayloadHash: importResult?.payload_hash ?? null,
    sourceWarnings: importResult?.warnings ?? [],
    guidance,
    ticket,
    tickets,
    records,
    outcomes,
    monitor,
    playbooks,
    build,
    analysisInvalidated,
    recordRecovery,
    ticketExpiry: null as null,
    ticketExpiryStatus: "unavailable_from_contract" as const,
    canRecord: isEligibleOrbTicket(ticket),
    run,
    refresh,
    buildCandidate,
    record,
    observe,
    clear,
  }), [analysisInvalidated, build, buildCandidate, clear, errors, guidance, importResult, monitor, observe, outcomes, phase, playbooks, record, recordRecovery, records, refresh, restriction, run, supported, ticket, tickets]);
}
