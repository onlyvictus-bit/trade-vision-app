import { z } from "zod";

export const OrbDeskTimeframeSchema = z.enum(["1m", "5m", "15m"]);
export const OrbDeskDirectionSchema = z.enum(["long", "short"]);
export type OrbDeskTimeframe = z.infer<typeof OrbDeskTimeframeSchema>;
export type OrbDeskDirection = z.infer<typeof OrbDeskDirectionSchema>;
export type OrbDeskPhase = "idle" | "loading_data" | "analyzing" | "refreshing" | "recording" | "observing" | "error";
export type OrbDeskIssueSource = "data" | "guidance" | "tickets" | "records" | "outcomes" | "monitor" | "record" | "observe" | "playbooks" | "build";

export const OrbCandleSchema = z.object({
  symbol: z.string().optional(),
  timeframe: z.string().optional(),
  timestamp_ns: z.number().finite(),
  open: z.number().finite(),
  high: z.number().finite(),
  low: z.number().finite(),
  close: z.number().finite(),
  volume: z.number().finite().nullable().optional(),
  sequence_number: z.number().finite().optional(),
}).passthrough();

export const OrbCandleSeriesSchema = z.object({
  symbol: z.string(),
  timeframe: z.string(),
  bars: z.array(OrbCandleSchema).min(1),
  snapshot_id: z.string().nullable().optional(),
  schema_version: z.string().optional(),
}).passthrough();

export const OrbImportResultSchema = z.object({
  symbol: z.string(),
  timeframe: z.string(),
  parsed_bar_count: z.number().finite(),
  payload_hash: z.string().nullable().optional(),
  persisted_snapshot_id: z.string().nullable().optional(),
  quality: z.unknown().optional(),
  point_in_time: z.unknown().optional(),
  warnings: z.array(z.string()).optional(),
  safe_for_research: z.boolean().optional(),
  trade_allowed: z.boolean().optional(),
  live_trading_blocked: z.boolean().optional(),
  series: OrbCandleSeriesSchema,
}).passthrough();

export const OrbTicketSchema = z.object({
  ticket_version: z.string(),
  guidance_id: z.string(),
  symbol: z.string(),
  timeframe: z.string(),
  decision_time_ns: z.number().finite(),
  source_snapshot_hash: z.string(),
  playbook_id: z.string().nullable().optional(),
  proof_id: z.string().nullable().optional(),
  proof_hash: z.string().nullable().optional(),
  candidate_state: z.enum(["NO_PLAYBOOK", "NO_SETUP", "BLOCKED", "WATCH", "PAPER_CANDIDATE"]),
  final_band: z.string(),
  signal: z.unknown().nullable().optional(),
  entry_plan: z.unknown().nullable().optional(),
  proof_metrics: z.unknown().nullable().optional(),
  mtf_complete: z.boolean(),
  can_record_paper: z.boolean(),
  explicit_approval_required: z.literal(true),
  blockers: z.array(z.string()).optional(),
  reasons: z.array(z.string()).optional(),
  research_only: z.literal(true),
  simulation_only: z.literal(true),
  trade_allowed: z.literal(false),
  broker_order_created: z.literal(false),
  order_routing_enabled: z.literal(false),
  live_trading_blocked: z.literal(true),
}).passthrough();

export const OrbGuidanceSchema = z.object({
  guidance_id: z.string(),
  symbol: z.string(),
  timeframe: z.string(),
  snapshot_hash: z.string().nullable().optional(),
  final_band: z.string().optional(),
  decision_time: z.union([z.string(), z.number()]).optional(),
  orb_ticket: OrbTicketSchema.nullable().optional(),
}).passthrough();

export type OrbCandle = z.infer<typeof OrbCandleSchema>;
export type OrbCandleSeries = z.infer<typeof OrbCandleSeriesSchema>;
export type OrbImportResult = z.infer<typeof OrbImportResultSchema>;
export type OrbTicket = z.infer<typeof OrbTicketSchema>;
export type OrbGuidance = z.infer<typeof OrbGuidanceSchema>;

export type OrbDeskIssue = {
  source: OrbDeskIssueSource;
  message: string;
  status?: number;
  code?: string;
  retryable?: boolean;
};

export type OrbDeskApproval = {
  guidance_id: string;
  source_snapshot_hash: string;
  approved_by: string;
  approval_text: "RECORD_SIMULATED_PAPER_TRADE";
  quantity: number;
  note: string;
};

export type OrbDeskObservation = {
  paper_record_id: string;
  source_snapshot_hash: string;
  max_holding_bars?: number;
  observation_text: "EVALUATE_SIMULATED_PAPER_OUTCOME";
};

export type OrbDeskRecordRecovery = {
  state: "not_attempted" | "reconciled_after_error";
  record?: Record<string, unknown>;
  message?: string;
};

export function isEligibleOrbTicket(ticket: OrbTicket | null | undefined): ticket is OrbTicket {
  return Boolean(
    ticket?.can_record_paper
      && ticket.candidate_state === "PAPER_CANDIDATE"
      && ticket.entry_plan
      && ticket.signal
      && ticket.proof_metrics
      && ticket.playbook_id
      && ticket.proof_id
      && ticket.proof_hash
      && ticket.mtf_complete
      && ticket.explicit_approval_required
      && ticket.research_only
      && ticket.simulation_only
      && ticket.trade_allowed === false
      && ticket.broker_order_created === false
      && ticket.order_routing_enabled === false
      && ticket.live_trading_blocked
      && ticket.guidance_id
      && ticket.source_snapshot_hash,
  );
}
