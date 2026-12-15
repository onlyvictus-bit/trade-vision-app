"use client";
/**
 * ORB Command Center — shared primitives.
 * Status chips always pair color with words (color never alone).
 * Missing values render as an explicit dash + reason, never zero.
 */
import React, { createContext, useContext } from "react";
import { cn } from "./lib/utils";
import type { AuditApproval, DataStatus, ImplStatus, ProofStatus } from "./lib/types";

/* ---------------- workbench context ---------------- */
export interface DrawerPayload {
  title: string;
  subtitle?: string;
  body: React.ReactNode;
}
export interface WorkbenchCtx {
  actions: Record<string,AuditApproval>;
  setActions: React.Dispatch<React.SetStateAction<Record<string,AuditApproval>>>;
  jump: (id:string)=>void;
  showTicket: (id:string)=>void;
  openDrawer: (p: DrawerPayload) => void;
  closeDrawer: () => void;
}
export const WorkbenchContext = createContext<WorkbenchCtx>({
  actions:{}, setActions:()=>{}, jump:()=>{}, showTicket:()=>{},
  openDrawer: () => {},
  closeDrawer: () => {},
});
export const useWorkbench = () => useContext(WorkbenchContext);

/* ---------------- status tone maps ---------------- */
const IMPL_TONE: Record<ImplStatus, string> = {
  VERIFIED_WIRED: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10",
  CODE_PRESENT_UNVERIFIED: "text-sky-300 border-sky-400/30 bg-sky-400/10",
  PARTIAL: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  PLANNED: "text-slate-300 border-slate-400/30 bg-slate-400/10",
  UNSUPPORTED: "text-slate-400 border-slate-500/30 bg-slate-500/10",
  UNVERIFIED: "text-amber-300 border-amber-400/30 bg-amber-400/10",
};
const DATA_TONE: Record<DataStatus, string> = {
  AVAILABLE: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10",
  DEGRADED: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  STALE: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  SUSPECT: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  PENDING: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  INSUFFICIENT_HISTORY: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  UNAVAILABLE: "text-slate-300 border-slate-400/30 bg-slate-400/10",
  UNKNOWN: "text-slate-300 border-slate-400/30 bg-slate-400/10",
  NOT_APPLICABLE: "text-slate-400 border-slate-500/30 bg-slate-500/10",
  ERROR: "text-red-300 border-red-400/30 bg-red-400/10",
};
const PROOF_TONE: Record<ProofStatus, string> = {
  INFORMATIONAL_UNPROVEN: "text-slate-300 border-slate-400/30 bg-slate-400/10",
  RESEARCH_CANDIDATE: "text-sky-300 border-sky-400/30 bg-sky-400/10",
  PROOF_ELIGIBLE: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  PROMOTED: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10",
  REJECTED_NO_VALUE: "text-slate-400 border-slate-500/30 bg-slate-500/10",
  HARMFUL: "text-red-300 border-red-400/30 bg-red-400/10",
  DEGRADED: "text-amber-300 border-amber-400/30 bg-amber-400/10",
};
export const IMPL_SHORT: Record<ImplStatus, string> = {
  VERIFIED_WIRED: "IMPL verified", CODE_PRESENT_UNVERIFIED: "IMPL code/integration unverified",
  PARTIAL: "IMPL partial", PLANNED: "IMPL planned", UNSUPPORTED: "IMPL unsupported", UNVERIFIED: "IMPL unverified",
};
export const DATA_SHORT: Record<DataStatus, string> = {
  AVAILABLE: "DATA available", DEGRADED: "DATA degraded", STALE: "DATA stale", SUSPECT: "DATA suspect",
  PENDING: "DATA pending", INSUFFICIENT_HISTORY: "DATA insufficient history", UNAVAILABLE: "DATA unavailable",
  UNKNOWN: "DATA unknown", NOT_APPLICABLE: "DATA n/a", ERROR: "DATA error",
};
export const PROOF_SHORT: Record<ProofStatus, string> = {
  INFORMATIONAL_UNPROVEN: "PROOF unproven", RESEARCH_CANDIDATE: "PROOF research candidate",
  PROOF_ELIGIBLE: "PROOF eligible", PROMOTED: "PROOF promoted", REJECTED_NO_VALUE: "PROOF rejected (no value)",
  HARMFUL: "PROOF harmful", DEGRADED: "PROOF degraded",
};

export function StatusChip({ tone, children, title }: { tone: string; children: React.ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded border px-1.5 py-px text-[10px] font-medium leading-4 whitespace-nowrap",
        tone,
      )}
    >
      {children}
    </span>
  );
}

export function Axes({ impl, data, proof, className }: { impl: ImplStatus; data: DataStatus; proof: ProofStatus; className?: string }) {
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      <StatusChip tone={IMPL_TONE[impl]}>{IMPL_SHORT[impl]}</StatusChip>
      <StatusChip tone={DATA_TONE[data]}>{DATA_SHORT[data]}</StatusChip>
      <StatusChip tone={PROOF_TONE[proof]}>{PROOF_SHORT[proof]}</StatusChip>
    </span>
  );
}

/* ---------------- availability-aware value ---------------- */
export function Val({ value, reason, className }: { value: string | number | null; reason?: string | null; className?: string }) {
  if (value === null || value === undefined || value === "") {
    return (
      <span className={cn("text-slate-400", className)} title={reason ?? "missing"}>
        —{reason ? <span className="ml-1 text-[11px] text-slate-500">({reason})</span> : null}
      </span>
    );
  }
  return <span className={className}>{value}</span>;
}

/* ---------------- panel & section ---------------- */
export function Panel({
  title, subtitle, axes, actions, children, className, bodyClassName, id, hint,
}: {
  title: React.ReactNode; subtitle?: React.ReactNode; axes?: React.ReactNode;
  actions?: React.ReactNode; children: React.ReactNode; className?: string;
  bodyClassName?: string; id?: string; hint?: React.ReactNode;
}) {
  const chart = id === "chart";
  const key = id || (typeof title==="string" ? title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"") : "trader-brief");
  const panel = React.useRef<HTMLDetailsElement>(null);
  React.useEffect(() => {
    if(id !== "shortlist") return;
    const wide = window.matchMedia("(min-width: 1100px)");
    const sync = () => { if(panel.current) panel.current.open = wide.matches || document.body.dataset.view==="all"; };
    sync();
    wide.addEventListener("change",sync);
    return () => wide.removeEventListener("change",sync);
  },[id]);
  return (
    <details ref={panel} id={key} open={chart || id==="D02" || id==="D03" || id==="D04"} className={cn("desk-panel",className)}>
      <summary>
        <h3 id={key+"-title"}>{title}</h3>
        {hint && <span className="hint">{hint}</span>}
        <span className="fold-icon" aria-hidden="true"/>
      </summary>
      <div role="region" aria-labelledby={key+"-title"}>
      <div className="panel-tools">
        {!chart && <div>
          {subtitle && <p className="text-[11px] leading-4 text-muted-foreground">{subtitle}</p>}
          {axes && <div className="mt-1">{axes}</div>}
        </div>}
        {actions && <div className="min-w-0">{actions}</div>}
      </div>
      <div className={cn("orb-panel-pad p-3",bodyClassName)}>{children}</div>
      </div>
    </details>
  );
}

export function Section({
  id, num, title, intro, children,
}: { id: string; num: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="orb-section-gap scroll-mt-24 flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`${id}-h`} className="text-[15px] font-semibold tracking-tight">
          <span className="mr-2 rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{num}</span>
          {title}
        </h2>
        {intro ? <p className="text-[12px] text-muted-foreground">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

/* ---------------- KV list ---------------- */
export function KV({ k, v, note, mono }: { k: string; v: React.ReactNode; note?: React.ReactNode; mono?: boolean }) {
  return (
    <div className="orb-kv flex flex-col gap-px border-b border-border/50 py-1 last:border-0 sm:flex-row sm:items-baseline sm:gap-3">
      <dt className="w-44 shrink-0 text-[11px] uppercase tracking-wide text-muted-foreground">{k}</dt>
      <dd className={cn("min-w-0 text-[12.5px] leading-5", mono && "font-mono")}>
        {v}
        {note ? <span className="ml-1.5 text-[11px] text-muted-foreground">{note}</span> : null}
      </dd>
    </div>
  );
}

/* ---------------- tone helpers ---------------- */
export const relTone = (rel: string) =>
  rel === "SUPPORT" ? "text-emerald-300"
  : rel === "OPPOSE" ? "text-red-300"
  : rel === "NA" ? "text-slate-500"
  : "text-slate-300";

export const tone = {
  pos: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10",
  neg: "text-red-300 border-red-400/30 bg-red-400/10",
  warn: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  info: "text-sky-300 border-sky-400/30 bg-sky-400/10",
  neutral: "text-slate-300 border-slate-400/30 bg-slate-400/10",
} as const;

export function ReasonChip({ label, tone: t }: { label: string; tone: keyof typeof tone }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-medium", tone[t])}>
      {label}
    </span>
  );
}

export function InspectorButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded border border-border bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
    >
      {label}
    </button>
  );
}

export function Note({ children, kind = "info" }: { children: React.ReactNode; kind?: "info" | "warn" | "honest" }) {
  const cls =
    kind === "warn" ? "border-amber-400/30 bg-amber-400/5 text-amber-200/90"
    : kind === "honest" ? "border-slate-500/30 bg-slate-500/5 text-slate-300"
    : "border-sky-400/25 bg-sky-400/5 text-sky-200/90";
  return <p className={cn("rounded border px-2.5 py-1.5 text-[11.5px] leading-5", cls)}>{children}</p>;
}
