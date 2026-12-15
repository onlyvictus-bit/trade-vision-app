"use client";
/**
 * Review zone: audited paper lifecycle workbench (BUILD-13), replay, source
 * health & lineage, 15-stage capability explorer (strip + inline inspector +
 * dependency graph + source freshness), audit & verification.
 */
import React, { useState } from "react";
import { Panel, Axes, KV, Note, Val, InspectorButton, useWorkbench, tone } from "./primitives";
import {
  TICKETS, SOURCES, NETWORK_NOTE, STAGES, AUDIT,
  STAGE_ALERTS, EXPLORER_SOURCES, DEP_NODES, DEP_EDGES, AUDIT_TICKETS,
} from "./lib/research";
import {
  PAPER_STORE, REPLAY_EXTRAS, AI_VAULT, SYSTEM_OPS,
  KNOWLEDGE_GRAPH, CAPABILITY_MANIFEST, WORKSPACE_PARITY,
  RECOVERY, REVIEW_WARNINGS,
} from "./lib/parity";
import type { AuditApproval, AuditTicket, BuildStage, DepHealth, DepNode } from "./lib/types";
import { cn } from "./lib/utils";

/* ================= audited paper lifecycle (BUILD-13) ================= */
const TICKET_STATE_TONE: Record<string, string> = {
  MATURED_WIN: tone.pos, MATURED_LOSS: tone.neg, PENDING: tone.warn,
  NO_FILL: tone.neutral, EXPIRED_BLOCKED: "text-red-300 border-red-400/30 bg-red-400/10",
};
const APPROVAL_TONE: Record<AuditApproval, string> = {
  APPROVED: tone.pos, PENDING_APPROVAL: tone.warn, REJECTED: tone.neg, MODIFY_REQUESTED: tone.info,
};
const STEP_ICON: Record<string, { g: string; cls: string }> = {
  DONE: { g: "✓", cls: "text-emerald-300" },
  PENDING: { g: "…", cls: "text-amber-300" },
  BLOCKED: { g: "×", cls: "text-red-300" },
  SKIPPED: { g: "—", cls: "text-slate-400" },
};

function DirChip({ d }: { d: "LONG" | "SHORT" }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-px text-[9.5px] font-semibold",
      d === "LONG" ? tone.pos : tone.neg)}>
      {d === "LONG" ? "▲" : "▼"} {d}
    </span>
  );
}

function MaturityBar({ pct }: { pct: number | null }) {
  if (pct === null) return <Val value={null} reason="not measurable for this state" />;
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`Lifecycle maturity ${pct}%`}>
        <span className={cn("block h-full rounded-full", pct === 100 ? "bg-emerald-400" : pct > 0 ? "bg-amber-400" : "bg-slate-500")} style={{ width: `${pct}%` }} />
      </span>
      <span className="tabular text-[10px] text-muted-foreground">{pct}%</span>
    </span>
  );
}

export function PaperLifecycle({request}:{request:{id:string}|null}) {
  const { openDrawer } = useWorkbench();
  const [selectedId, setSelectedId] = useState<string>("PT-2053");
  const {actions, setActions} = useWorkbench();
  const [lastAction, setLastAction] = useState<{ id: string; label: string } | null>(null);
  const [stateFilter, setStateFilter] = useState<string>("ALL");

  React.useEffect(()=>{
    if(request){setStateFilter("ALL"); setSelectedId(request.id); setLastAction(null);}
  },[request]);
  const selected = AUDIT_TICKETS.find((t) => t.id === selectedId) ?? AUDIT_TICKETS[0];
  const effApproval = (t: AuditTicket): AuditApproval => actions[t.id] ?? t.approval;
  const canAct = (t: AuditTicket) =>
    (actions[t.id] ?? t.approval) === "PENDING_APPROVAL" && t.state === "PENDING";

  const act = (t: AuditTicket, next: AuditApproval, label: string) => {
    setActions((prev) => ({ ...prev, [t.id]: next }));
    setLastAction({ id: t.id, label });
  };

  const matured = TICKETS.filter((t) => t.state === "MATURED_WIN" || t.state === "MATURED_LOSS");
  const reliabilityNote = `Reliability uses eligible matured independent outcomes (currently ${matured.length}) and cannot auto-promote a playbook. Configured support threshold shown by governance — never a universal "30 is enough" claim.`;

  return (
    <Panel
      id="records" title="Paper trading workbench — audited lifecycle"
      subtitle="Detailed audit trail: every simulated ticket carries its snapshot, approval receipt and outcome — the original record is never rewritten."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="PROOF_ELIGIBLE" />}
      actions={<InspectorButton label="Ticket rules" onClick={() => openDrawer({
        title: "Paper-ticket rules",
        subtitle: "Human approval + eligible server state required",
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p>Recording a simulated paper trade requires: an eligible (fresh, connected, unexpired) server ticket AND explicit human confirmation. The confirmation dialog shows instrument, contract, exact snapshot, expiry, plan and a simulation-only notice.</p>
            <p>Duplicate submissions are prevented; receipts or honest failures are always shown. Pending outcomes are neither wins nor losses; no-fill is not no-setup.</p>
            <p>Approval actions in this prototype are SIMULATED LOCAL actions on fixture data — they update the in-page demo state only. No backend write, no broker route, no order of any kind exists.</p>
            <p>Replay horizons: +3/+6/+12 completed-candle evaluation where supported. Downloaded-data evaluation is never presented as a broker fill.</p>
          </div>
        ),
      })} />}
    >
      {/* -------- detailed audit trail table -------- */}
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Filter state</span>
        {["ALL", "PENDING", "MATURED_WIN", "MATURED_LOSS", "NO_FILL", "EXPIRED_BLOCKED"].map((f) => (
          <button key={f} type="button" aria-pressed={stateFilter === f} onClick={() => setStateFilter(f)}
            className={cn("rounded border px-1.5 py-px text-[10px]",
              stateFilter === f ? "border-sky-400/50 bg-sky-400/15 font-semibold text-sky-200" : "border-border bg-secondary text-muted-foreground hover:bg-accent")}>
            {f.replace(/_/g, " ")}
          </button>
        ))}
        <span className="ml-auto text-[10.5px] text-slate-500">
          Records: <b className="text-foreground">LOADED</b> — {AUDIT_TICKETS.filter((t) => stateFilter === "ALL" || t.state === stateFilter).length} of {AUDIT_TICKETS.length} shown from the local store. A load failure renders an explicit error state — never an empty list pretending "no records exist".
        </span>
      </div>
      <div className="orb-scroll overflow-x-auto">
        <table className="w-full min-w-[1020px] text-left text-[11px]">
          <caption className="sr-only">Paper ticket log — detailed audit trail</caption>
          <thead className="text-[10px] uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-2 font-medium">Ticket</th>
              <th scope="col" className="py-1 pr-2 font-medium">In / Out</th>
              <th scope="col" className="py-1 pr-2 font-medium">Order</th>
              <th scope="col" className="py-1 pr-2 font-medium">Capital</th>
              <th scope="col" className="py-1 pr-2 font-medium">Evidence hash</th>
              <th scope="col" className="py-1 pr-2 font-medium">Approval</th>
              <th scope="col" className="py-1 pr-2 font-medium">Net R</th>
              <th scope="col" className="py-1 pr-2 font-medium">MAE</th>
              <th scope="col" className="py-1 pr-2 font-medium">MFE</th>
              <th scope="col" className="py-1 pr-2 font-medium">Maturity</th>
              <th scope="col" className="py-1 font-medium">State</th>
            </tr>
          </thead>
          <tbody>
            {AUDIT_TICKETS.filter((t) => stateFilter === "ALL" || t.state === stateFilter).map((t) => {
              const eff = effApproval(t);
              return (
                <tr key={t.id}
                  onClick={() => { setSelectedId(t.id); setLastAction(null); }}
                  className={cn("cursor-pointer border-t border-border/40 align-top transition-colors",
                    t.id === selectedId ? "bg-sky-400/10" : "hover:bg-accent/40")}>
                  <td className="py-1.5 pr-2">
                    <b className="font-mono">{t.id}</b>
                    <span className="mt-0.5 flex items-center gap-1 text-slate-500">
                      {t.symbol} <DirChip d={t.direction} />
                    </span>
                    <span className="block text-[9.5px] text-slate-500">{t.instrument}</span>
                  </td>
                  <td className="tabular py-1.5 pr-2 text-muted-foreground">
                    {t.inTime ?? <Val value={null} reason={t.inTimeReason} />}
                    <span className="block">{t.outTime ?? "—"}</span>
                  </td>
                  <td className="tabular py-1.5 pr-2 text-muted-foreground">
                    {t.orderType}<span className="block">{t.limitPrice === null ? "—" : t.limitPrice.toFixed(2)}</span>
                  </td>
                  <td className="py-1.5 pr-2 text-[10px] text-muted-foreground">{t.capital}</td>
                  <td className="py-1.5 pr-2 font-mono text-[9.5px] text-muted-foreground">{t.evidenceHash.split(" · ")[0]}</td>
                  <td className="py-1.5 pr-2">
                    <span className={cn("rounded border px-1.5 py-px text-[9.5px] font-semibold", APPROVAL_TONE[eff])}>{eff}</span>
                    <span className="mt-0.5 block text-[9.5px] text-slate-500">{t.approvedBy ?? "not yet granted"}</span>
                  </td>
                  <td className="tabular py-1.5 pr-2 font-semibold">{t.netR === null ? "—" : `${t.netR > 0 ? "+" : ""}${t.netR}R`}</td>
                  <td className="tabular py-1.5 pr-2 text-red-300/80">{t.mae === null ? "—" : `${t.mae}R`}</td>
                  <td className="tabular py-1.5 pr-2 text-emerald-300/80">{t.mfe === null ? "—" : `+${t.mfe}R`}</td>
                  <td className="py-1.5 pr-2"><MaturityBar pct={t.maturityPct} /><span className="mt-0.5 block text-[9.5px] text-slate-500">{t.maturity}</span></td>
                  <td className="py-1.5"><span className={cn("rounded border px-1.5 py-px text-[9.5px] font-semibold", TICKET_STATE_TONE[t.state])}>{t.state}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[10.5px] text-muted-foreground">Click a ticket to open its five-step audited workflow. MAE/MFE are adverse/excursion envelopes in R — max loss / max gain before settlement. Uncertain candle order: if one closed candle touches both stop and target, the conservative <b>stop-first</b> rule applies — no favorable assumption is made.</p>

      {/* -------- selected ticket workflow -------- */}
      <div className="mt-3 rounded-lg border border-border bg-secondary/20 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <b className="font-mono text-[13px]">{selected.id}</b>
          <span className="text-[12.5px] font-semibold">{selected.name}</span>
          <DirChip d={selected.direction} />
          <span className="rounded border border-border bg-secondary px-1.5 py-px text-[10px] text-muted-foreground">{selected.instrument}</span>
          <span className={cn("rounded border px-1.5 py-px text-[10px] font-semibold", APPROVAL_TONE[effApproval(selected)])}>{effApproval(selected)}</span>
          <span className="ml-auto text-[10.5px] text-muted-foreground">{selected.horizon}</span>
        </div>

        {/* five-step audited workflow */}
        <ol className="mt-3 space-y-1.5">
          {selected.steps.map((s, i) => {
            const ic = STEP_ICON[s.state] ?? STEP_ICON.PENDING;
            return (
              <li key={i} className="flex items-start gap-2 rounded border border-border/60 bg-background/40 px-2 py-1.5">
                <span aria-hidden className={cn("mt-px w-5 shrink-0 text-center font-mono text-[12px] font-bold", ic.cls)}>{ic.g}</span>
                <span className="min-w-0">
                  <span className="text-[11.5px] font-semibold">{i + 1}. {s.label} <span className={cn("ml-1 text-[9.5px] font-normal uppercase tracking-wide", ic.cls)}>{s.state}</span></span>
                  <span className="block text-[11px] leading-4.5 text-muted-foreground">{s.detail}</span>
                </span>
              </li>
            );
          })}
        </ol>

        {/* approval actions — simulated local only */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={!canAct(selected)}
            onClick={() => act(selected, "APPROVED", "APPROVED")}
            title={canAct(selected) ? "Simulated local approval (fixture only)" : "Disabled: approval already resolved, or ticket not in PENDING state (fail-closed)"}
            className={cn("rounded border px-2.5 py-1 text-[11.5px] font-semibold",
              canAct(selected) ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20" : "cursor-not-allowed border-border bg-secondary text-slate-500")}>
            ✓ Approve
          </button>
          <button type="button" disabled={!canAct(selected)}
            onClick={() => act(selected, "MODIFY_REQUESTED", "MODIFICATION REQUESTED")}
            title={canAct(selected) ? "Request plan modification (ticket re-enters approval)" : "Disabled: approval already resolved, or ticket not in PENDING state (fail-closed)"}
            className={cn("rounded border px-2.5 py-1 text-[11.5px] font-semibold",
              canAct(selected) ? "border-amber-400/40 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20" : "cursor-not-allowed border-border bg-secondary text-slate-500")}>
            ✎ Request modification
          </button>
          <button type="button" disabled={!canAct(selected)}
            onClick={() => act(selected, "REJECTED", "REJECTED")}
            title={canAct(selected) ? "Simulated local rejection (reason recorded)" : "Disabled: approval already resolved, or ticket not in PENDING state (fail-closed)"}
            className={cn("rounded border px-2.5 py-1 text-[11.5px] font-semibold",
              canAct(selected) ? "border-red-400/40 bg-red-400/10 text-red-200 hover:bg-red-400/20" : "cursor-not-allowed border-border bg-secondary text-slate-500")}>
            × Reject
          </button>
          {lastAction && lastAction.id === selected.id && (
            <span className={cn("rounded border px-2 py-1 text-[11px] font-medium", tone.info)}>
              Simulated local action recorded: {lastAction.label} — fixture state updated in-page only; no backend write, no order.
            </span>
          )}
        </div>

        {/* audit evidence snapshot */}
        <div className="mt-3 rounded border border-border/60 bg-background/60 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Audit evidence snapshot (SHA-256-style receipts — fixture strings, not real hashes)</p>
          <dl className="mt-1 space-y-1 font-mono text-[10.5px] leading-4">
            <div className="flex flex-col gap-px sm:flex-row sm:gap-3">
              <dt className="w-44 shrink-0 text-slate-500">evidence_hash</dt>
              <dd className="min-w-0 break-all">{selected.evidenceHash}</dd>
            </div>
            <div className="flex flex-col gap-px sm:flex-row sm:gap-3">
              <dt className="w-44 shrink-0 text-slate-500">snapshot_hash (D2)</dt>
              <dd className="min-w-0">{selected.snapshotHash}</dd>
            </div>
            <div className="flex flex-col gap-px sm:flex-row sm:gap-3">
              <dt className="w-44 shrink-0 text-slate-500">approval_hash</dt>
              <dd className="min-w-0">{selected.approvalHash ?? <Val value={null} reason="no approval receipt exists yet" />}</dd>
            </div>
            <div className="flex flex-col gap-px sm:flex-row sm:gap-3">
              <dt className="w-44 shrink-0 text-slate-500">integrity</dt>
              <dd className="min-w-0 text-muted-foreground">Outcome writes bind to the ORIGINAL snapshot — corrections create new snapshots (AS_KNOWN_THEN ≠ AS_REVISED_NOW).</dd>
            </div>
          </dl>
        </div>
        <p className="mt-2 text-[11px] leading-4.5 text-muted-foreground">{selected.note}</p>
      </div>

      {/* -------- guidance toolbar + reserved replay horizon (repo v1.92 controls) -------- */}
      <div className="mt-3 rounded-lg border border-border bg-secondary/20 p-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Guidance run controls (fixture mirrors of the repo toolbar — none of these send anything)</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className="flex overflow-hidden rounded border border-border" role="group" aria-label="ORB timeframe">
            {PAPER_STORE.replayReservation.timeframes.map((tf, i) => (
              <button key={tf} type="button" aria-pressed={i === 1}
                className={cn("px-2 py-1 text-[11px]", i === 1 ? "bg-sky-400/15 font-semibold text-sky-200" : "bg-secondary text-muted-foreground hover:bg-accent")}>{tf}</button>
            ))}
          </span>
          <span className="flex overflow-hidden rounded border border-border" role="group" aria-label="Direction">
            {PAPER_STORE.replayReservation.directions.map((d, i) => (
              <button key={d} type="button" aria-pressed={i === 0}
                className={cn("px-2 py-1 text-[11px]", i === 0 ? "bg-emerald-400/15 font-semibold text-emerald-200" : "bg-secondary text-muted-foreground hover:bg-accent")}>{d}</button>
            ))}
          </span>
          <span className="flex overflow-hidden rounded border border-border" role="group" aria-label="Reserved replay forward bars">
            {PAPER_STORE.replayReservation.horizons.map((h) => (
              <button key={h} type="button" aria-pressed={h === PAPER_STORE.replayReservation.reservedBars} title="Reserve later closed candles for explicit paper-outcome evaluation"
                className={cn("px-2 py-1 text-[11px]", h === PAPER_STORE.replayReservation.reservedBars ? "bg-amber-400/15 font-semibold text-amber-200" : "bg-secondary text-muted-foreground hover:bg-accent")}>+{h}</button>
            ))}
          </span>
          <button type="button" disabled title="Requires the backend closed-candle run — prototype makes no network calls"
            className="cursor-not-allowed rounded border border-sky-400/40 bg-sky-400/10 px-2.5 py-1 text-[11.5px] font-semibold text-sky-300 opacity-60">Analyze closed candles (needs backend)</button>
          <button type="button" disabled title="Disabled: no eligible server ticket exists in prototype — fail-closed by design"
            className="cursor-not-allowed rounded border border-border bg-secondary px-2.5 py-1 text-[11.5px] font-semibold text-slate-500">Record simulated paper (fail-closed)</button>
          <span className="rounded border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[10px] font-semibold text-amber-200">LOCAL SIMULATION ONLY · NO BROKER ORDER</span>
        </div>
        <p className="mt-1.5 text-[10.5px] leading-4 text-slate-500">{PAPER_STORE.replayReservation.note}</p>
      </div>

      {/* -------- paper reliability + store integrity + cost model (repo v1.93-1.94) -------- */}
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        <div className="rounded border border-border bg-secondary/30 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Paper reliability (completed-only)</p>
          <p className="mt-1 text-[13px] font-bold text-amber-200">{PAPER_STORE.reliability.state}</p>
          <p className="tabular mt-0.5 text-[11px] text-muted-foreground">
            {PAPER_STORE.reliability.completedSampleCount}/{PAPER_STORE.reliability.minimumSampleCount} outcomes · Bayesian win rate {PAPER_STORE.reliability.bayesianWinRate === null ? "—" : `${Math.round(PAPER_STORE.reliability.bayesianWinRate * 100)}%`}
          </p>
          <p className="mt-1 text-[10.5px] leading-4 text-slate-500">{PAPER_STORE.reliability.note}</p>
        </div>
        <div className="rounded border border-border bg-secondary/30 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Store integrity monitor</p>
          <p className={cn("mt-1 text-[13px] font-bold", PAPER_STORE.storeIntegrity.integrityPassed ? "text-emerald-300" : "text-red-300")}>
            {PAPER_STORE.storeIntegrity.integrityPassed ? "PASS" : "BLOCKED"}
          </p>
          <p className="tabular mt-0.5 text-[11px] text-muted-foreground">
            {PAPER_STORE.storeIntegrity.paperRecordCount} intents · {PAPER_STORE.storeIntegrity.completedOutcomeCount} completed · {PAPER_STORE.storeIntegrity.orphanOutcomeCount} orphan
          </p>
          <p className="mt-1 text-[10.5px] leading-4 text-slate-500">{PAPER_STORE.storeIntegrity.note}</p>
        </div>
        <div className="rounded border border-border bg-secondary/30 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Execution cost model (per 1R risked)</p>
          <p className="tabular mt-1 text-[13px] font-bold">{PAPER_STORE.costBreakdown.totalR.toFixed(3)}R total</p>
          <p className="tabular mt-0.5 text-[11px] text-muted-foreground">
            spread {PAPER_STORE.costBreakdown.spreadR}R + slippage {PAPER_STORE.costBreakdown.slippageR}R + impact {PAPER_STORE.costBreakdown.impactR}R + brokerage {PAPER_STORE.costBreakdown.brokerageR}R
          </p>
          <p className="mt-1 text-[10.5px] leading-4 text-slate-500">{PAPER_STORE.costBreakdown.note}</p>
        </div>

        {/* -------- session recovery + review warnings (paper history, additive) -------- */}
        <div className="rounded border border-border bg-secondary/30 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Session recovery (reopened / reconnected)</p>
          <p className={cn("mt-1 text-[13px] font-bold", RECOVERY.restored ? "text-emerald-300" : "text-amber-200")}>
            {RECOVERY.restored ? "RESTORED" : "NOT RESTORED"}
          </p>
          <p className="tabular mt-0.5 text-[11px] text-muted-foreground">
            {RECOVERY.paperRecords} paper records · {RECOVERY.completedOutcomes} completed outcomes · {RECOVERY.duplicates} duplicates
          </p>
          <p className="mt-1 text-[10.5px] leading-4 text-slate-500">{RECOVERY.note} Source: {RECOVERY.restoredFrom}.</p>
        </div>
        <div className="rounded border border-border bg-secondary/30 p-2.5 md:col-span-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Review warnings</p>
          <p className="tabular mt-1 text-[12px] font-semibold">
            invalid records {REVIEW_WARNINGS.invalidRecords} · orphan outcomes {REVIEW_WARNINGS.orphanOutcomes} · missing links {REVIEW_WARNINGS.missingLinks}
          </p>
          <p className="mt-1 text-[10.5px] leading-4 text-slate-500">{REVIEW_WARNINGS.quarantineRecommendation}</p>
          <p className="mt-0.5 text-[10.5px] leading-4 text-slate-500">{REVIEW_WARNINGS.note}</p>
        </div>
      </div>

      <Note kind="honest">{reliabilityNote}</Note>
    </Panel>
  );
}

/* ================= replay ================= */
export function ReplayPanel() {
  const [decisionMode, setDecisionMode] = useState(true);
  return (
    <Panel
      id="replay" title="Replay"
      subtitle="Decision-time replay with visible decision clock; outcomes only in evaluation view."
      axes={<Axes impl="VERIFIED_WIRED" data="AVAILABLE" proof="PROMOTED" />}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className="rounded border border-border bg-secondary px-2.5 py-1 text-[11.5px] hover:bg-accent" aria-label="Play replay">▶ Play</button>
        <button type="button" className="rounded border border-border bg-secondary px-2.5 py-1 text-[11.5px] hover:bg-accent" aria-label="Pause replay">⏸ Pause</button>
        <button type="button" className="rounded border border-border bg-secondary px-2.5 py-1 text-[11.5px] hover:bg-accent" aria-label="Step one closed candle">⏭ Step +1 closed</button>
        <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
          Seek
          <input type="range" min={0} max={375} defaultValue={67} className="w-32 accent-sky-400" aria-label="Seek session time" />
        </label>
        <select aria-label="Replay speed" defaultValue="1×" className="rounded border border-input bg-secondary px-1.5 py-1 text-[11px]">
          <option>0.5×</option><option>1×</option><option>2×</option><option>4×</option>
        </select>
        <span className="tabular rounded border border-border bg-secondary px-2 py-1 font-mono text-[11px]">clock 10:22:00 IST</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={decisionMode} onClick={() => setDecisionMode(true)}
          className={cn("rounded border px-2 py-1 text-[11px]", decisionMode ? "border-sky-400/40 bg-sky-400/10 text-sky-200" : "border-border bg-secondary text-muted-foreground")}>
          Decision-time view (future hidden)
        </button>
        <button type="button" aria-pressed={!decisionMode} onClick={() => setDecisionMode(false)}
          className={cn("rounded border px-2 py-1 text-[11px]", !decisionMode ? "border-amber-400/40 bg-amber-400/10 text-amber-200" : "border-border bg-secondary text-muted-foreground")}>
          Explicit evaluation view (outcomes revealed)
        </button>
      </div>
      <Note kind={decisionMode ? "info" : "warn"}>
        {decisionMode
          ? "A seek recomputes/loads one consistent historical identity across ALL panels — no stale panel from the previous selection survives. Future candles and outcomes are hidden."
          : "Outcomes visible — this is an evaluation view, not a decision surface. AS_KNOWN_THEN vs AS_REVISED_NOW stay separated; corrections create new snapshots."}
      </Note>
      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{NETWORK_NOTE}</p>
    </Panel>
  );
}

/* ================= replay evidence & registries (repo Replay workspace) ================= */
export function ReplayEvidence() {
  const r = REPLAY_EXTRAS;
  const { openDrawer } = useWorkbench();
  return (
    <Panel
      title="Seeded replay evidence & registries"
      subtitle="Deterministic replay proof: same seed + scenario must recreate the same event path."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
      actions={<InspectorButton label="Evidence guide" onClick={() => openDrawer({
        title: "Replay evidence guide",
        subtitle: "What this tab proves — and what it does not",
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p><b className="text-foreground">Shows:</b> {r.guide.shows}</p>
            <p><b className="text-foreground">Does not show:</b> {r.guide.doesNotShow}</p>
            <p><b className="text-foreground">Where the chart is:</b> {r.guide.whereChart}</p>
            <p><b className="text-foreground">Why it matters:</b> {r.guide.whyItMatters}</p>
          </div>
        ),
      })} />}
    >
      {/* seeded replay strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
          Seed
          <input type="number" defaultValue={r.seededReplay.seed} aria-label="Replay seed"
            className="w-20 rounded border border-input bg-secondary px-2 py-1 font-mono text-[11px]" />
        </label>
        <button type="button" disabled title="Start seeded replay requires the backend determinism engine — prototype fixture only"
          className="cursor-not-allowed rounded border border-border bg-secondary px-2.5 py-1 text-[11.5px] text-slate-500">Start seeded replay (needs backend)</button>
        <span className="tabular rounded border border-border bg-secondary px-2 py-1 font-mono text-[11px]">state {r.seededReplay.state} · {r.seededReplay.events} events · {r.seededReplay.watermark}</span>
      </div>
      <p className="mt-1 text-[10.5px] leading-4 text-slate-500">{r.seededReplay.note}</p>

      {/* execution simulation */}
      <div className="mt-2 rounded border border-border bg-secondary/30 p-2 text-[11.5px]">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Execution simulation (practice fill model)</p>
        <p className="tabular mt-1">Slippage <b>{r.executionSimulation.slippagePct}%</b> · Partial fill <b>{Math.round(r.executionSimulation.partialFillProbability * 100)}%</b> · Adverse selection <b>{r.executionSimulation.adverseSelectionRisk}</b></p>
        <p className="mt-0.5 text-[10.5px] text-slate-500">{r.executionSimulation.note}</p>
      </div>

      {/* archive + PIT + feature registry */}
      <div className="mt-2 grid gap-2 lg:grid-cols-3">
        <div className="min-w-0 rounded border border-border bg-secondary/30 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Replay archive · {r.replayArchive.length} sessions</p>
          <ul className="mt-1 space-y-1 text-[11px]">
            {r.replayArchive.map((s) => (
              <li key={s.scenarioId} className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{s.scenarioId}</span>
                <span className="tabular shrink-0 text-muted-foreground">seed {s.seed} · {s.eventCount} ev</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 rounded border border-border bg-secondary/30 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Point-in-time snapshots · immutable</p>
          <ul className="mt-1 space-y-1 text-[11px]">
            {r.pitSnapshots.map((s) => (
              <li key={s.payloadHash} className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{s.symbol}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{s.payloadHash}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[10px] leading-4 text-slate-500">Exact data packets used for replay/audit — future data cannot leak into a past decision.</p>
        </div>
        <div className="min-w-0 rounded border border-border bg-secondary/30 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Feature version registry · versioned</p>
          <ul className="mt-1 space-y-1 text-[11px]">
            {r.featureRegistry.map((f) => (
              <li key={f.featureHash} className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{f.name}</span>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{f.pipelineVersion}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[10px] leading-4 text-slate-500">Old and new results are never mixed silently when a feature version changes.</p>
        </div>
      </div>
    </Panel>
  );
}

/* ================= system panels (repo System/Knowledge/Implementation workspaces) ================= */
function SystemPanels() {
  const ops = SYSTEM_OPS;
  const { openDrawer } = useWorkbench();
  return (
    <div className="contents">
      {/* AI credential vault */}
      <Panel
        title="AI credential vault"
        subtitle="Display-contract only: no real key entry, no masked secrets, no provider request exists in this prototype."
        axes={<Axes impl="VERIFIED_WIRED" data="AVAILABLE" proof="INFORMATIONAL_UNPROVEN" />}
        actions={<span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-px text-[10px] font-semibold text-emerald-300">VAULT LOCKED</span>}
      >
        <dl>
          <KV k="Gemini slots" v={<span className="tabular">{AI_VAULT.geminiConfiguredSlots}/{AI_VAULT.geminiTotalSlots} configured · active {AI_VAULT.geminiActiveSlot ?? "none"}</span>} />
          <KV k="Grok" v={AI_VAULT.grokConfigured ? "configured" : <Val value={null} reason="not configured" />} />
          <KV k="Secret key" v={`${AI_VAULT.secretKeyConfigured ? "configured" : "missing"} via ${AI_VAULT.secretKeySource ?? "—"}`} />
          <KV k="Unlock path" v={<span className="font-mono text-[10.5px]">{AI_VAULT.localSecretKeyPath}</span>} />
          <KV k="Vault path" v={<span className="font-mono text-[10.5px]">{AI_VAULT.vaultPath}</span>} />
          <KV k="Live trading" v={<span className="font-semibold text-emerald-300">BLOCKED</span>} />
        </dl>
        <Note kind="honest">{AI_VAULT.note}</Note>
      </Panel>

      {/* storage + observability + audit chain */}
      <Panel
        title="Persistent storage · observability · audit chain"
        subtitle="System workspace counters: what the platform has recorded, how fast it answers, whether the audit chain holds."
        axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="INFORMATIONAL_UNPROVEN" />}
        actions={<InspectorButton label="Chain detail" onClick={() => openDrawer({
          title: "Audit integrity chain",
          subtitle: "Hash-linked event log",
          body: (
            <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
              <p>Chain valid: <b className="text-emerald-300">{String(ops.auditChain.chainValid)}</b> · algorithm {ops.auditChain.algorithm}.</p>
              <p>{ops.auditChain.eventCount.toLocaleString()} events, {ops.auditChain.hashedEventCount.toLocaleString()} hashed · head hash <span className="font-mono">{ops.auditChain.headHash}</span>.</p>
              <p>A tampered chain would surface here before any evidence panel is trusted.</p>
            </div>
          ),
        })} />}
      >
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {ops.storage.slice(0, 12).map((s) => (
            <div key={s.label} className="min-w-0 rounded border border-border bg-secondary/40 px-1.5 py-1 text-center">
              <p className="tabular text-[12px] font-bold">{s.count.toLocaleString()}</p>
              <p className="truncate text-[8.5px] uppercase tracking-wide text-muted-foreground" title={s.label}>{s.label}</p>
            </div>
          ))}
        </div>
        <dl className="mt-2">
          <KV k="Observability" v={<span className="tabular">{ops.observability.logFormat} logs · {ops.observability.requestCount.toLocaleString()} requests · {ops.observability.errorCount} errors · P95 {ops.observability.p95LatencyMs} ms</span>} />
          <KV k="Workspace layout" v={`v${ops.workspaceLayout.version} · ${ops.workspaceLayout.panelCount} panels · updated ${ops.workspaceLayout.updatedAt}`} />
          <KV k="Audit chain" v={<span className="tabular">{ops.auditChain.chainValid ? "VALID" : "CHECK"} · {ops.auditChain.hashedEventCount.toLocaleString()}/{ops.auditChain.eventCount.toLocaleString()} hashed · head {ops.auditChain.headHash} · {ops.auditChain.algorithm}</span>} />
          <KV k="DB path" v={<span className="font-mono text-[10.5px]">{ops.dbPath}</span>} />
        </dl>
        <Note kind="honest">All counts are page fixtures scaled from the documented system — they demonstrate the panel contract, not live store state.</Note>
      </Panel>

      {/* knowledge graph + capability manifest */}
      <Panel
        title="Knowledge graph"
        subtitle="Codebase navigation graph — file/domain counts, generated offline."
        axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="INFORMATIONAL_UNPROVEN" />}
      >
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
          {Object.entries(KNOWLEDGE_GRAPH.domains).map(([d, n]) => (
            <div key={d} className="min-w-0 rounded border border-border bg-secondary/40 px-1.5 py-1 text-center">
              <p className="tabular text-[13px] font-bold">{n}</p>
              <p className="truncate text-[9px] uppercase tracking-wide text-muted-foreground" title={d}>{d.replace(/_/g, " ")}</p>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-[10.5px] text-slate-500">{KNOWLEDGE_GRAPH.nodeCount} nodes · root {KNOWLEDGE_GRAPH.root} · generated {KNOWLEDGE_GRAPH.generatedAt}. {KNOWLEDGE_GRAPH.note}</p>
      </Panel>

      <Panel
        title="Capability manifest"
        subtitle="Implementation workspace source-of-truth rows: capability → status → UI module."
        axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
      >
        <div className="orb-scroll max-h-[240px] overflow-y-auto pr-1">
          <table className="w-full text-left text-[11px]">
            <caption className="sr-only">Capability manifest</caption>
            <thead className="sticky top-0 bg-card text-[10px] uppercase text-muted-foreground">
              <tr><th scope="col" className="py-1 pr-2 font-medium">Capability</th><th scope="col" className="py-1 pr-2 font-medium">Status</th><th scope="col" className="py-1 font-medium">UI module</th></tr>
            </thead>
            <tbody>
              {CAPABILITY_MANIFEST.map((c) => (
                <tr key={c.name} className="border-t border-border/40 align-top">
                  <td className="py-1 pr-2 font-medium">{c.name}</td>
                  <td className="py-1 pr-2"><span className={cn("rounded border px-1 py-px text-[9.5px] font-semibold",
                    c.status === "IMPLEMENTED" ? tone.pos : c.status === "PARTIAL" ? tone.warn : tone.neutral)}>{c.status}</span></td>
                  <td className="py-1 font-mono text-[10px] text-muted-foreground">{c.uiModule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

/* ================= workspace parity map ================= */
function ParityMap() {
  const repTone = (r: string) =>
    r === "FULL" ? tone.pos : r === "REPRESENTED" ? tone.info : r === "ABBREVIATED" ? tone.warn : tone.neutral;
  return (
    <Panel
      title="Repo workspace parity map"
      subtitle="The reference app ships 9 workspaces (App.tsx, head 29e9e12). This one-page prototype maps each of them — nothing is silently dropped."
      axes={<Axes impl="UNVERIFIED" data="UNKNOWN" proof="INFORMATIONAL_UNPROVEN" />}
    >
      <div className="orb-scroll overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-[11px]">
          <caption className="sr-only">Repo workspace to prototype zone mapping</caption>
          <thead className="text-[10px] uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-2 font-medium">Repo workspace</th>
              <th scope="col" className="py-1 pr-2 font-medium">Panels</th>
              <th scope="col" className="py-1 pr-2 font-medium">Coverage</th>
              <th scope="col" className="py-1 pr-2 font-medium">Where in this page</th>
              <th scope="col" className="py-1 font-medium">Note</th>
            </tr>
          </thead>
          <tbody>
            {WORKSPACE_PARITY.map((row) => (
              <tr key={row.workspace} className="border-t border-border/40 align-top">
                <td className="py-1.5 pr-2 font-semibold">{row.workspace}</td>
                <td className="tabular py-1.5 pr-2 text-muted-foreground">{row.repoPanels}</td>
                <td className="py-1.5 pr-2"><span className={cn("rounded border px-1.5 py-px text-[9.5px] font-semibold", repTone(row.representation))}>{row.representation}</span></td>
                <td className="py-1.5 pr-2 text-muted-foreground">{row.where}</td>
                <td className="py-1.5 text-slate-500">{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note kind="honest">ABBREVIATED = the workspace's decision-critical panels are represented; the long tail (e.g. 44 Behavior panels, 73 Jarvis panels) stays summarized rather than cloned 1:1 into a one-page design. Counts verified against the repo's FRONTEND_PANEL_MAP.md and App.tsx panel titles.</Note>
    </Panel>
  );
}

/* ================= source health ================= */
export function SourceHealth() {
  const dtTone = (d: string) =>
    d === "AVAILABLE" ? tone.pos : d === "STALE" || d === "SUSPECT" || d === "DEGRADED" ? tone.warn
    : d === "UNAVAILABLE" ? tone.neutral : tone.neg;
  return (
    <Panel
      title="Source health & lineage"
      subtitle="Provider coverage, PIT status and the descendants a failing source would block."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="DEGRADED" proof="INFORMATIONAL_UNPROVEN" />}
    >
      <div className="orb-scroll overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[11px]">
          <caption className="sr-only">Source health matrix</caption>
          <thead className="text-[10px] uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-2 font-medium">Provider / category</th>
              <th scope="col" className="py-1 pr-2 font-medium">Mode</th>
              <th scope="col" className="py-1 pr-2 font-medium">Freshness</th>
              <th scope="col" className="py-1 pr-2 font-medium">PIT</th>
              <th scope="col" className="py-1 pr-2 font-medium">Gap</th>
              <th scope="col" className="py-1 font-medium">Data</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.map((s) => (
              <tr key={s.category} className="border-t border-border/40 align-top">
                <td className="py-1 pr-2"><b>{s.provider}</b><span className="block text-slate-500">{s.category} · fields {s.fields}</span></td>
                <td className="py-1 pr-2 text-muted-foreground">{s.mode.replace(/_/g, " ")}</td>
                <td className="tabular py-1 pr-2 text-muted-foreground">{s.freshness}</td>
                <td className="py-1 pr-2 text-muted-foreground">{s.pit}</td>
                <td className="py-1 pr-2 text-muted-foreground">{s.gap}<span className="block text-[9.5px] text-slate-500">affected: {s.affected}</span></td>
                <td className="py-1"><span className={cn("rounded border px-1.5 py-px text-[9.5px] font-semibold", dtTone(s.data))}>{s.data}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note kind="honest">
        A current live option chain cannot reconstruct a past morning&apos;s chain — historical PIT needs its own source. Dependency graph: when a source fails, its listed affected panels become explicitly unavailable rather than silently zero.
      </Note>
    </Panel>
  );
}

/* ================= 15-stage capability explorer ================= */
const HEALTH: Record<DepHealth, { stroke: string; fill: string; text: string; chip: string; word: string }> = {
  OK: { stroke: "#2ecc8f", fill: "rgba(46,204,143,0.10)", text: "#a7f3d0", chip: tone.pos, word: "healthy" },
  DEGRADED: { stroke: "#fbbf24", fill: "rgba(251,191,36,0.08)", text: "#fde68a", chip: tone.warn, word: "degraded" },
  DOWN: { stroke: "#f0564a", fill: "rgba(240,86,74,0.10)", text: "#fca5a5", chip: tone.neg, word: "down" },
  MOCK: { stroke: "#38bdf8", fill: "rgba(56,189,248,0.08)", text: "#bae6fd", chip: tone.info, word: "mock integration" },
};

function stageMark(st: BuildStage): { g: string; cls: string; word: string } {
  if (st.impl === "UNSUPPORTED") return { g: "×", cls: "text-red-300", word: "unsupported" };
  if (st.impl === "VERIFIED_WIRED" && st.proof === "PROMOTED") return { g: "✓", cls: "text-emerald-300", word: "verified + promoted" };
  return { g: "▲", cls: "text-amber-300", word: "partial / unverified" };
}

function StageChip({ st, active, onClick }: { st: BuildStage; active: boolean; onClick: () => void }) {
  const mark = stageMark(st);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={`${st.id} — ${st.title} (${mark.word})`}
      className={cn(
        "w-[112px] shrink-0 rounded border px-1.5 py-1 text-left transition-colors",
        active ? "border-sky-400/50 bg-sky-400/10" : "border-border bg-secondary/40 hover:bg-accent",
      )}
    >
      <span className="flex items-center justify-between gap-1">
        <span className="font-mono text-[10px] font-semibold text-sky-300">{st.id}</span>
        <span aria-hidden className={cn("text-[11px] font-bold", mark.cls)}>{mark.g}</span>
      </span>
      <span className="block text-[10px] leading-3.5 text-muted-foreground">{st.plain}</span>
    </button>
  );
}

function DependencyGraph() {
  const { openDrawer } = useWorkbench();
  const byId = new Map(DEP_NODES.map((n) => [n.id, n]));
  const NW = 56; // node height
  return (
    <div id="system-graph" tabIndex={-1} role="region" aria-label="System dependency graph" className="rounded border border-border bg-background/40 p-2">
      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
        <span className="font-semibold uppercase tracking-wide">System dependency graph</span>
        <span className="flex items-center gap-1"><span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-emerald-400" /> healthy</span>
        <span className="flex items-center gap-1"><span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-amber-400" /> degraded</span>
        <span className="flex items-center gap-1"><span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-sky-400" /> mock integration</span>
        <span className="ml-auto">click a node for its contract</span>
      </div>
      <div className="orb-scroll overflow-x-auto"><svg viewBox="0 0 960 348" className="h-auto w-full min-w-[560px]" role="group" aria-label="System dependency graph: intake, derivatives, calendar, signal engine, timing lab feeding the AFRE/D6 arbiter and paper outcomes ledger">
        <defs>
          {(["OK", "DEGRADED", "MOCK"] as DepHealth[]).map((h) => (
            <marker key={h} id={`arr-${h}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" fill={HEALTH[h].stroke} />
            </marker>
          ))}
        </defs>
        {/* edges first (under nodes) */}
        {DEP_EDGES.map((e, i) => {
          const a = byId.get(e.from)!; const b = byId.get(e.to)!;
          const sx=a.x+a.w, sy=a.y+NW/2, ex=b.x-6, ey=b.y+NW/2;
          const mx=(sx+ex)/2;
          // Route the calendar between the centre nodes and enter Paper from above.
          const d = e.from==="budget" ? "M192 288 C309 288 292 192 402 192 H570 Q646 192 646 130 Q646 83 682 83"
            : e.to==="paper" ? "M772 96 V184"
            : e.from==="timing" ? "M576 260 H612 Q670 260 670 196 V137 Q670 116 700 116 H711 V102"
            : `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`;
          const labels:Record<string,number[]>={budget:[470,182],d6:[841,144],timing:[609,305],signal:[612,54],trendforge:[292,66],derivatives:[290,183]};
          const [lx,ly]=labels[e.from]??[mx,(sy+ey)/2-8];
          return (
            <g key={i}>
              <path d={d} fill="none" stroke={HEALTH[e.health].stroke} strokeWidth={1.6} strokeOpacity={0.75} markerEnd={`url(#arr-${e.health})`} />
              {e.label && (
                <text x={lx} y={ly} textAnchor="middle" fontSize={9.5} fill="#9aa3b2">{e.label}</text>
              )}
            </g>
          );
        })}
        {/* nodes */}
        {DEP_NODES.map((n: DepNode) => {
          const h = HEALTH[n.health];
          return (
            <g key={n.id} role="button" aria-label={n.label} tabIndex={0}
              onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.currentTarget.dispatchEvent(new MouseEvent("click",{bubbles:true}));}}}
              onClick={() => openDrawer({
              title: n.label, subtitle: n.sub,
              body: (
                <div className="space-y-2 text-[12px] leading-5">
                  <p><span className={cn("rounded border px-1.5 py-0.5 text-[10.5px] font-semibold", h.chip)}>{h.word}</span></p>
                  <p className="text-muted-foreground">{n.detail}</p>
                  <p className="text-slate-400">Fixture contract card — repository wiring is UNVERIFIED in this prototype; no broker edge exists anywhere in this graph.</p>
                </div>
              ),
            })} className="cursor-pointer">
              <rect x={n.x} y={n.y} width={n.w} height={NW} rx={7}
                fill={h.fill} stroke={h.stroke} strokeWidth={1.4} />
              <text x={n.x + 10} y={n.y + 23} fontSize={11.5} fontWeight={700} fill={h.text}>{n.label}</text>
              <text x={n.x + 10} y={n.y + 41} fontSize={9.5} fill="#9aa3b2">{n.sub}</text>
            </g>
          );
        })}
      </svg></div>
    </div>
  );
}

function FreshnessBoard() {
  const dtTone = (d: string) =>
    d === "AVAILABLE" ? tone.pos : d === "DEGRADED" || d === "STALE" || d === "SUSPECT" ? tone.warn
    : d === "UNAVAILABLE" ? tone.neutral : tone.neg;
  return (
    <div className="rounded border border-border bg-background/40 p-2">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Source freshness board (drives the graph colours above)</p>
      <div className="orb-scroll overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[11px]">
          <caption className="sr-only">Source freshness board</caption>
          <thead className="text-[10px] uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-2 font-medium">Source</th>
              <th scope="col" className="py-1 pr-2 font-medium">Role</th>
              <th scope="col" className="py-1 pr-2 font-medium">Freshness</th>
              <th scope="col" className="py-1 pr-2 font-medium">Status</th>
              <th scope="col" className="py-1 font-medium">Constraint</th>
            </tr>
          </thead>
          <tbody>
            {EXPLORER_SOURCES.map((s) => (
              <tr key={s.name} className="border-t border-border/40 align-top">
                <td className="py-1.5 pr-2 font-mono text-[10.5px] font-semibold">{s.name}</td>
                <td className="py-1.5 pr-2 text-muted-foreground">{s.role}</td>
                <td className="py-1.5 pr-2">
                  {s.freshnessPct === null ? <Val value={null} reason="freshness not measurable" /> : (
                    <span className="flex items-center gap-1.5">
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`Freshness ${s.freshness}`}>
                        <span className={cn("block h-full rounded-full", s.freshnessPct >= 80 ? "bg-emerald-400" : s.freshnessPct >= 40 ? "bg-amber-400" : "bg-red-400")} style={{ width: `${s.freshnessPct}%` }} />
                      </span>
                      <span className="tabular text-[10px] text-muted-foreground">{s.freshness}</span>
                    </span>
                  )}
                </td>
                <td className="py-1.5 pr-2"><span className={cn("rounded border px-1.5 py-px text-[9.5px] font-semibold", dtTone(s.status))}>{s.status}</span></td>
                <td className="py-1.5 text-[10.5px] text-slate-500">{s.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BuildExplorer() {
  const { openDrawer } = useWorkbench();
  const [activeId, setActiveId] = useState<string>("BUILD-11");
  const active = STAGES.find((s) => s.id === activeId) ?? STAGES[0];
  const activeMark = stageMark(active);
  const alert = STAGE_ALERTS[active.id];

  const openStageDrawer = (st: BuildStage) => {
    openDrawer({
      title: `${st.id} — ${st.title}`,
      subtitle: "Stage inspector (development order is not runtime order)",
      body: (
        <div className="space-y-2 text-[12px] leading-5">
          <p><b>Purpose:</b> {st.plain}</p>
          <Axes impl={st.impl} data={st.data} proof={st.proof} />
          {STAGE_ALERTS[st.id] && <Note kind="warn">{STAGE_ALERTS[st.id]}</Note>}
          <dl>
            <KV k="Calculation owner" v={st.owner} />
            <KV k="Upstream inputs" v={st.upstream} />
            <KV k="Downstream consumers" v={st.consumers} />
            <KV k="Missingness" v={st.missing} />
            <KV k="Authority" v={st.authority} />
          </dl>
          {st.submodules && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">BUILD-4 submodules</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {st.submodules.map((s) => <span key={s} className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[10.5px]">{s}</span>)}
              </div>
            </div>
          )}
          <p className="text-slate-400">Latest receipt, tests and source references attach in the repository store — this prototype displays fixture receipts only and invents no test counts.</p>
        </div>
      ),
    });
  };

  return (
    <Panel
      id="capabilities" title="15-stage capability explorer" hint="System dependency graph · Source freshness"
      subtitle="BUILD-0…14 pipeline strip → inline stage inspector → system dependency graph → source freshness. Click any stage or node."
      axes={<Axes impl="PARTIAL" data="DEGRADED" proof="RESEARCH_CANDIDATE" />}
    >
      {/* pipeline strip */}
      <div className="orb-scroll flex items-stretch gap-1 overflow-x-auto pb-1">
        {STAGES.map((st, i) => (
          <React.Fragment key={st.id}>
            <StageChip st={st} active={st.id === activeId} onClick={() => setActiveId(st.id)} />
            {i < STAGES.length - 1 && <span aria-hidden className="mt-6 shrink-0 text-[10px] text-slate-600">→</span>}
          </React.Fragment>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><span aria-hidden className="text-[11px] font-bold text-emerald-300">✓</span> verified + promoted</span>
        <span className="flex items-center gap-1"><span aria-hidden className="text-[11px] font-bold text-amber-300">▲</span> partial / unverified</span>
        <span className="flex items-center gap-1"><span aria-hidden className="text-[11px] font-bold text-red-300">×</span> unsupported</span>
      </div>

      {/* inline stage inspector */}
      <div className="mt-2 grid gap-2 lg:grid-cols-5">
        <div className="rounded-lg border border-sky-400/25 bg-sky-400/5 p-3 lg:col-span-2">
          <p className="font-mono text-[11px] font-semibold text-sky-300">{active.id}</p>
          <p className="text-[13px] font-semibold leading-5">{active.title}</p>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">Purpose: {active.plain}</p>
          <div className="mt-2"><Axes impl={active.impl} data={active.data} proof={active.proof} /></div>
          <span className="mt-2 block text-[10.5px] text-muted-foreground">strip status: <b className={activeMark.cls}>{activeMark.g} {activeMark.word}</b></span>
          <button type="button" onClick={() => openStageDrawer(active)}
            className="mt-2 rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent">
            Open full inspector
          </button>
        </div>
        <div className="rounded-lg border border-border bg-secondary/30 p-3 lg:col-span-3">
          {alert && (
            <div className="mb-2 rounded border border-amber-400/30 bg-amber-400/5 px-2 py-1.5 text-[11.5px] leading-5 text-amber-200">
              <b className="text-amber-300">▲ Stage warning:</b> {alert}
            </div>
          )}
          <dl>
            <KV k="Calculation owner" v={active.owner} />
            <KV k="Upstream inputs" v={active.upstream} />
            <KV k="Downstream consumers" v={active.consumers} />
            <KV k="Missingness" v={active.missing} />
            <KV k="Authority" v={active.authority} />
          </dl>
        </div>
      </div>

      {/* dependency graph + freshness */}
      <div className="mt-3 space-y-3">
        <DependencyGraph />
        <FreshnessBoard />
      </div>

      {/* lanes */}
      <div className="mt-3 grid gap-2 text-[11.5px] leading-5 md:grid-cols-3">
        <div className="rounded border border-border bg-secondary/30 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Lane 1 — offline</p>
          <p className="text-muted-foreground">research → proof → frozen playbook / model artifacts</p>
        </div>
        <div className="rounded border border-sky-400/25 bg-sky-400/5 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-300">Lane 2 — today</p>
          <p className="text-muted-foreground">candidate + identity + closed snapshot + context + frozen artifacts → signal/parameters/evidence → AFRE/D6</p>
        </div>
        <div className="rounded border border-border bg-secondary/30 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Lane 3 — later</p>
          <p className="text-muted-foreground">matured outcomes → offline evaluation/feedback</p>
        </div>
      </div>
      <Note kind="honest">Development order is not runtime order. Today&apos;s decision never runs years of backtests before every signal, and no broker-order edge exists anywhere in the graph.</Note>
    </Panel>
  );
}

/* ================= audit ================= */
function AuditPanel() {
  return (
    <Panel
      title="System verification & audit"
      subtitle="Branch, manifest, test evidence and blockers — no invented badges."
      axes={<Axes impl="UNVERIFIED" data="UNKNOWN" proof="INFORMATIONAL_UNPROVEN" />}
    >
      <dl>
        <KV k="Branch" v={AUDIT.branch} mono />
        <KV k="Head inspected" v={AUDIT.headInspected} />
        <KV k="Read manifest" v={AUDIT.manifest} />
        <KV k="Test / CI evidence" v={AUDIT.tests} />
        <KV k="Replay determinism" v={AUDIT.replayHash} />
        <KV k="Rollback capability" v={AUDIT.rollbacks} />
      </dl>
      <div className="mt-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Unresolved blockers</p>
        <ul className="mt-1 space-y-0.5 text-[11.5px] text-muted-foreground">
          {AUDIT.blockers.map((b, i) => <li key={i} className="flex gap-1.5"><span className="text-amber-300">▲</span>{b}</li>)}
        </ul>
      </div>
      <Note kind="honest">This prototype is a design artifact: implementation statuses are UNVERIFIED until wired against the repository. CODE GREEN is not REAL SOURCE ACTIVE.</Note>
    </Panel>
  );
}

export function ReviewZone() {
  return (
    <div className="topic-grid">
      <AuditPanel />
      <BuildExplorer />
      <ParityMap />
      <SystemPanels />
    </div>
  );
}
