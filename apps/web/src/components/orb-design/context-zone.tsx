"use client";
/**
 * Context zone: identity strip (BUILD-2), previous completed session
 * (BUILD-3), canonical context matrix + derivatives (BUILD-4 A–E),
 * hypothesis & next-observation board (BUILD-4 F).
 */
import React, { useState } from "react";
import { Panel, Axes, KV, Note, Val, InspectorButton, useWorkbench, relTone, tone } from "./primitives";
import type { Candidate, EvidenceCard, Hypothesis } from "./lib/types";
import { EVIDENCE_CARDS, NET_EXPECTATION, observationWindowsFor } from "./lib/research";
import { MARKET_DNA } from "./lib/parity";
import { cn } from "./lib/utils";

/* ================= identity strip (BUILD-2) ================= */
function IdentityStrip({ c }: { c: Candidate }) {
  const id = c.identity;
  const { openDrawer } = useWorkbench();
  return (
    <Panel
      title="Instrument · contract · session identity"
      subtitle="Which market identity applies — stock assumptions never bleed into commodities."
      axes={<Axes impl="VERIFIED_WIRED" data="AVAILABLE" proof="PROMOTED" />}
      actions={<InspectorButton label="Session timeline" onClick={() => openDrawer({
        title: "Session timeline & profile",
        subtitle: id.calendarVersion,
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p>Trading intervals: {id.intervals}. Opening anchor: {id.openingAnchor}. Session close: {id.sessionClose}. Timezone: {id.timezone}.</p>
            <p>Commodity sessions, exceptions and overnight boundaries come from the exchange profile — never copied from NSE clocks. For a 09:15 uninterrupted NSE anchor, OR-30 ends 09:45, not 09:40 (anchor/interval semantics constrain duration ↔ end-clock).</p>
            <p>Blockers that would surface here: ambiguous identity, wrong contract, stale calendar, expired contract, basis mismatch.</p>
          </div>
        ),
      })} />}
    >
      <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        <dl>
          <KV k="Exchange / segment" v={`${id.exchange} · ${id.segment}`} />
          <KV k="Instrument type" v={id.instrumentType} />
          <KV k="Contract / expiry" v={id.contract ?? "— (cash equity, no contract)"} note={id.expiry ?? undefined} mono />
          <KV k="Tick / precision" v={`${id.tickSize} · ${id.precision} dp`} mono />
          <KV k="Currency / lot" v={`${id.currency} · ${id.lotMultiplier}`} />
        </dl>
        <dl>
          <KV k="Session" v={id.intervals} />
          <KV k="Opening anchor" v={id.openingAnchor} />
          <KV k="Calendar" v={id.calendarVersion} />
          <KV k="Timezone" v={id.timezone} />
          <KV k="Identity blocker" v={id.identityBlocker ?? "none — identity trusted"} />
        </dl>
      </div>
      {c.kind === "COMMODITY_FUT" && (
        <div className="mt-2 rounded border border-amber-400/30 bg-amber-400/5 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">Commodity-specific facts</p>
          <ul className="mt-1 space-y-1 text-[11.5px] leading-5 text-amber-100/80">
            {id.commodityNotes.map((n, i) => <li key={i}>• {n}</li>)}
          </ul>
        </div>
      )}
    </Panel>
  );
}

/* ================= prior-session story (BUILD-3) ================= */
function PrevSession({ c }: { c: Candidate }) {
  const p = c.prevSession;
  const { openDrawer } = useWorkbench();
  const up = p.c !== null && p.o !== null && p.c >= p.o;
  return (
    <Panel
      title="Previous completed session"
      subtitle="Yesterday's entire completed exchange session — not its last intraday candle."
      axes={<Axes impl="VERIFIED_WIRED" data={p.status === "AVAILABLE" ? "AVAILABLE" : p.status === "SUSPECT" ? "SUSPECT" : "UNAVAILABLE"} proof="PROMOTED" />}
      actions={<InspectorButton label="Pattern inspector" onClick={() => openDrawer({
        title: "Pattern availability vs absence",
        subtitle: "Patterns shown only with the completed candles they require",
        body: (
          <div className="space-y-2 text-[12px] leading-5">
            <p><b>Available (completed):</b></p>
            <ul className="list-inside list-disc text-muted-foreground">{p.patternsAvailable.map((x, i) => <li key={i}>{x}</li>)}</ul>
            {p.patternsAvailable.length === 0 && <p className="text-muted-foreground">None computable — source unavailable.</p>}
            <p><b>Checked &amp; not present:</b></p>
            <ul className="list-inside list-disc text-muted-foreground">{p.patternsAbsent.map((x, i) => <li key={i}>{x}</li>)}</ul>
            <p className="text-muted-foreground">Historical pattern-priority numbers are research metadata, never win probabilities. Pattern availability is distinct from &quot;pattern absent&quot;: with an unavailable source nothing is computable.</p>
          </div>
        ),
      })} />}
    >
      {p.status === "UNAVAILABLE" ? (
        <Note kind="warn">
          <b>Prior session UNAVAILABLE.</b> {p.unavailableReason}
        </Note>
      ) : (
        <>
          <div className="flex items-start gap-3">
            {/* daily candle glyph */}
            <svg viewBox="0 0 60 100" className="h-24 w-14 shrink-0" role="img" aria-label={`Prior session candle: O ${p.o} H ${p.h} L ${p.l} C ${p.c}`}>
              {(() => {
                const hi = p.h!, lo = p.l!;
                const y = (v: number) => 6 + (1 - (v - lo) / (hi - lo || 1)) * 88;
                const col = up ? "#2ecc8f" : "#f0564a";
                const top = y(Math.max(p.o!, p.c!));
                const bot = y(Math.min(p.o!, p.c!));
                return (
                  <g>
                    <line x1={30} x2={30} y1={y(hi)} y2={y(lo)} stroke={col} strokeWidth={1.5} />
                    <rect x={22} y={top} width={16} height={Math.max(bot - top, 2)} fill={col} fillOpacity={0.85} />
                    {/* close marker */}
                    <line x1={14} x2={22} y1={y(p.c!)} y2={y(p.c!)} stroke="#9aa3b2" strokeWidth={1} strokeDasharray="2 2" />
                    <line x1={38} x2={46} y1={y(p.o!)} y2={y(p.o!)} stroke="#9aa3b2" strokeWidth={1} strokeDasharray="2 2" />
                  </g>
                );
              })()}
            </svg>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold">{p.date}</p>
              <p className="tabular mt-0.5 text-[12px] text-muted-foreground">
                O {p.o ?? "—"} · H {p.h ?? "—"} · L {p.l ?? "—"} · C {p.c ?? "—"} · Vol {p.volume === null ? "—" : `${(p.volume / 1e6).toFixed(2)}M`}
              </p>
              <p className="tabular mt-0.5 text-[11.5px] text-muted-foreground">
                Body {p.body} · Range {p.range} · Close loc {p.closeLocation}
              </p>
              {p.closeVsSettlement && <p className="mt-1 rounded border border-amber-400/30 bg-amber-400/5 px-2 py-1 text-[11px] text-amber-200">{p.closeVsSettlement}</p>}
            </div>
          </div>
          <p className="mt-2 text-[12px] leading-5 text-muted-foreground">{p.narrative}</p>
          <dl className="mt-1">
            <KV k="Completeness" v={p.completeness} />
            <KV k="Missing intervals" v={p.missingIntervals} />
            <KV k="Source / basis" v={p.sourceBasis} />
            <KV k="Corporate actions" v={p.corporateActions} />
          </dl>
          {p.integrityConflict && (
            <Note kind="warn"><b>Integrity conflict</b> — {p.integrityConflict}. Shown as a conflict, never averaged into one candle.</Note>
          )}
        </>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <span className={cn("rounded border px-2 py-0.5 text-[10.5px]", tone.info)}>Raw location: {c.priorLocation.raw.replace(/_/g, " ")}</span>
        <span className={cn("rounded border px-2 py-0.5 text-[10.5px]", tone.neutral)}>Interpretation: {c.priorLocation.interpretation.replace(/_/g, " ")}</span>
        <span className={cn("rounded border px-2 py-0.5 text-[10.5px]", c.priorLocation.pdcTouched ? tone.warn : tone.neutral)}>PDC touched: {c.priorLocation.pdcTouched ? "yes" : "no"}</span>
        <span className={cn("rounded border px-2 py-0.5 text-[10.5px]", c.priorLocation.pdcClosedBeyond ? tone.info : tone.neutral)}>PDC closed beyond: {c.priorLocation.pdcClosedBeyond ? "yes" : "no"}</span>
      </div>
      <Note kind="honest">Raw location and its interpretation are separate facts — inside a prior range does not automatically imply gap-fill. Z1–Z5 zones exist only as a labelled legacy research/compatibility view.</Note>
    </Panel>
  );
}

/* ================= context matrix (BUILD-4) ================= */
function ContextMatrix({ c }: { c: Candidate }) {
  const { openDrawer } = useWorkbench();
  return (
    <Panel
      title="Canonical context matrix"
      subtitle="Independent questions — not one opaque context score."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="DEGRADED" proof="RESEARCH_CANDIDATE" />}
      actions={<InspectorButton label="Indicator catalog" onClick={() => openDrawer({
        title: "Indicator catalog (registry)",
        subtitle: "Registered outputs ≠ active runtime emissions",
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p>Each registered indicator carries: purpose/family, timeframe, warm-up, lag/confirmation delay, output state, actual runtime emission, reliability sample count, known failure/conflict conditions, integration &amp; proof status.</p>
            <p>Never claim all registered outputs are active — several registry rows are code-present but not emitted at runtime (their overlay presence on a chart is not proof of engine consumption).</p>
            <p>Frozen prior-session values, current developing values, week-to-date and completed-week references are kept distinct in the matrix&apos;s &quot;frozen&quot; column.</p>
          </div>
        ),
      })} />}
    >
      <div className="orb-scroll max-h-[420px] overflow-auto rounded border border-border">
        <table className="w-full min-w-[640px] text-left text-[11.5px]">
          <caption className="sr-only">Canonical context matrix for the selected instrument</caption>
          <thead className="sticky top-0 bg-secondary text-[10px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-2 py-1.5 font-medium">Axis</th>
              <th scope="col" className="px-2 py-1.5 font-medium">Observed state</th>
              <th scope="col" className="px-2 py-1.5 font-medium">Relevance</th>
              <th scope="col" className="px-2 py-1.5 font-medium">Basis</th>
            </tr>
          </thead>
          <tbody>
            {c.contextMatrix.map((row, i) => (
              <tr key={i} className="border-t border-border/50">
                <td className="px-2 py-1.5 align-top font-medium">{row.axis}</td>
                <td className="px-2 py-1.5 align-top text-muted-foreground">{row.state}</td>
                <td className={cn("px-2 py-1.5 align-top font-semibold", relTone(row.relevance))}>{row.relevance}</td>
                <td className="px-2 py-1.5 align-top text-[10.5px] text-slate-500">
                  {row.applicability === "NOT_APPLICABLE" ? "NOT_APPLICABLE" : `${row.frozen.replace(/_/g, " ").toLowerCase()} · ${row.sourceQuality}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note kind="honest">Facts are rendered separately from inference and hypothesis. Available indicators are never counted as votes; four metrics from one option chain are one evidence family.</Note>
    </Panel>
  );
}

/* ================= derivatives (BUILD-4 A–E) ================= */
function Derivatives({ c }: { c: Candidate }) {
  const [tab, setTab] = useState<"stock" | "benchmark">("stock");
  const secs = tab === "stock" ? c.derivatives.stockSpecific : c.derivatives.benchmark;
  return (
    <Panel
      title="Events & derivatives intelligence"
      subtitle="Positioning, volatility and events with their limits — no invented feeds."
      axes={<Axes impl="PARTIAL" data={c.derivatives.applicability === "NON_FNO_STOCK" ? "NOT_APPLICABLE" : "DEGRADED"} proof="INFORMATIONAL_UNPROVEN" />}
    >
      <p className="mb-2 text-[11.5px] text-muted-foreground">{c.derivatives.scopeNote}</p>
      <div className="mb-2 flex gap-1" role="tablist" aria-label="Derivatives scope">
        {([["stock", c.derivatives.applicability === "NON_FNO_STOCK" ? "Stock-specific (N/A)" : c.kind === "COMMODITY_FUT" ? "Commodity" : "Stock-specific"], ["benchmark", "Benchmark / global context"]] as const).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn("rounded border px-2 py-1 text-[11px]", tab === k ? "border-sky-400/40 bg-sky-400/10 text-sky-200" : "border-border bg-secondary text-muted-foreground hover:bg-accent")}>
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {secs.map((s) => (
          <details key={s.key} className="group rounded border border-border bg-secondary/30">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="text-[12px] font-semibold">{s.title}</span>
              <span className="flex items-center gap-1"><Axes impl={s.axes.impl} data={s.axes.data} proof={s.axes.proof} /></span>
            </summary>
            <div className="border-t border-border/50 px-2.5 py-2">
              <p className="text-[11.5px] leading-5 text-muted-foreground">{s.summary}</p>
              <dl className="mt-1.5">
                {s.rows.map((rw, i) => (
                  <div key={i} className="flex flex-col gap-px border-b border-border/40 py-1 last:border-0 sm:flex-row sm:gap-3">
                    <dt className="w-40 shrink-0 text-[11px] uppercase tracking-wide text-slate-500">{rw.k}</dt>
                    <dd className="min-w-0 text-[11.5px] leading-5">{rw.v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </details>
        ))}
      </div>
    </Panel>
  );
}

/* ================= hypothesis board (BUILD-4 F) ================= */
function HypCard({ h }: { h: Hypothesis }) {
  const roleTone = h.role === "THESIS" ? "border-emerald-400/30" : h.role === "ANTITHESIS" ? "border-red-400/30" : "border-slate-500/30";
  const roleLabel = h.role === "THESIS" ? "Leading thesis" : h.role === "ANTITHESIS" ? "Strongest anti-thesis" : "Alternate";
  return (
    <details className={cn("rounded border bg-secondary/30", roleTone)}>
      <summary className="cursor-pointer px-2.5 py-2">
        <span className="mr-2 rounded bg-secondary px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">{roleLabel}</span>
        <span className="text-[12.5px] font-semibold">{h.statement}</span>
        <span className="ml-2 text-[10.5px] text-muted-foreground">lifecycle: {h.lifecycle}</span>
      </summary>
      <div className="grid gap-x-5 gap-y-2 border-t border-border/50 px-2.5 py-2 text-[11.5px] leading-5 sm:grid-cols-2">
        <div className="sm:col-span-2 text-muted-foreground"><b className="text-foreground">Mechanism:</b> {h.mechanism}</div>
        <div className="text-muted-foreground"><b className="text-foreground">Direction / horizon:</b> {h.direction} · {h.horizon}</div>
        <div className="text-muted-foreground"><b className="text-foreground">Regime assumption:</b> {h.regimeAssumption}</div>
        <div>
          <p className="text-[10px] font-semibold uppercase text-emerald-300">Required truths</p>
          <ul className="list-inside list-disc text-muted-foreground">{h.requiredTruths.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase text-muted-foreground">Critical missing evidence</p>
          <p className="text-muted-foreground">{h.missingEvidence}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase text-emerald-300">Supporting facts</p>
          <ul className="list-inside list-disc text-muted-foreground">{h.supporting.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase text-red-300">Opposing facts</p>
          <ul className="list-inside list-disc text-muted-foreground">{h.opposing.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div className="text-muted-foreground"><b className="text-foreground">Expected sequence:</b> {h.expectedSequence}</div>
        <div className="text-muted-foreground"><b className="text-foreground">Failure sequence:</b> {h.failureSequence}</div>
        <div className="text-muted-foreground"><b className="text-foreground">Invalidation:</b> {h.invalidation} · <b className="text-foreground">Expiry:</b> {h.expiry}</div>
        <div className="text-muted-foreground"><b className="text-foreground">If misread:</b> {h.misreadConsequence}</div>
      </div>
    </details>
  );
}

/* ============ hypothesis board pro: evidence registration ============ */
function EvidenceCardView({ e }: { e: EvidenceCard }) {
  const lean = e.leaning === "LONG" ? { g: "▲", cls: tone.pos }
    : e.leaning === "SHORT" ? { g: "▼", cls: tone.neg }
    : e.leaning === "CONFLICT" ? { g: "×", cls: tone.warn }
    : { g: "•", cls: tone.neutral };
  const stat = e.status === "GOOD" ? tone.pos : e.status === "MIXED" ? tone.warn
    : e.status === "WEAK" ? tone.neg : tone.neutral;
  return (
    <div className="min-w-0 rounded border border-border bg-secondary/30 p-2">
      <div className="flex items-start justify-between gap-1.5">
        <p className="text-[11.5px] font-semibold leading-4">{e.title}</p>
        <span className={cn("shrink-0 rounded border px-1 py-px text-[9px] font-bold", lean.cls)}>{lean.g} {e.leaning}</span>
      </div>
      <p className="mt-0.5 text-[9.5px] uppercase tracking-wide text-slate-500">{e.family}</p>
      <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">{e.detail}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        <span className={cn("rounded border px-1.5 py-px text-[9px] font-semibold", stat)}>{e.status}</span>
        <span className="text-[9.5px] text-slate-500">{e.weight}</span>
      </div>
    </div>
  );
}

/* ============ net expectation (leading vs counter-thesis) ============ */
function ExpBar({ label, value }: { label: string; value: number | null }) {
  if (value === null) {
    return (
      <div>
        <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="tabular mt-1.5 text-[16px] font-bold"><Val value={null} reason="not scored — see basis" /></p>
        <span className="mt-1 block h-2 rounded-full bg-secondary" />
      </div>
    );
  }
  const positive = value >= 0;
  const pct = Math.min(Math.abs(value), 1) * 50;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[10.5px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className={cn("tabular text-[16px] font-bold", positive ? "text-emerald-300" : "text-red-300")}>
          {positive ? "+" : "−"}{Math.abs(value).toFixed(1)}
        </p>
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-secondary" role="img" aria-label={`${label}: ${value}`}>
        <span aria-hidden className="absolute left-1/2 top-[-2px] h-3 w-px bg-slate-500" />
        <span
          className={cn("absolute top-0 h-2 rounded-full", positive ? "bg-emerald-400" : "bg-red-400")}
          style={positive ? { left: "50%", width: `${pct}%` } : { right: "50%", width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ============ temporal expectation path sketch (schematic) ============ */
function ExpectationPath({ c }: { c: Candidate }) {
  const orh = c.scenario.overlays.orh;
  const orl = c.scenario.overlays.orl;
  const decisionClock = c.d6.asOf.split(" ")[1] ?? "—";
  if (orh === null || orl === null) {
    return <Note kind="warn">OR levels unavailable for this instrument — the expectation-path sketch is explicitly not drawn rather than guessed.</Note>;
  }
  const d = orh - orl;
  const lo = orl - 0.9 * d, hi = orh + 1.7 * d;
  const X0 = 40, X1 = 612, Y0 = 14, Y1 = 286;
  const y = (p: number) => Y0 + (1 - (p - lo) / (hi - lo)) * (Y1 - Y0);
  const orEndX = 192, decX = 300;
  type SC = [number, number, number, number, number];
  const candles: SC[] = [
    [62, orl + 0.30 * d, orl + 0.55 * d, orl + 0.62 * d, orl + 0.22 * d],
    [97, orl + 0.55 * d, orl + 0.34 * d, orl + 0.60 * d, orl + 0.28 * d],
    [132, orl + 0.34 * d, orl + 0.68 * d, orl + 0.74 * d, orl + 0.30 * d],
    [166, orl + 0.68 * d, orl + 0.50 * d, orl + 0.72 * d, orl + 0.45 * d],
    [206, orl + 0.72 * d, orh + 0.38 * d, orh + 0.48 * d, orl + 0.66 * d],
    [246, orh + 0.38 * d, orh + 0.26 * d, orh + 0.42 * d, orh - 0.06 * d],
    [284, orh + 0.26 * d, orh + 0.58 * d, orh + 0.64 * d, orh + 0.20 * d],
  ];
  const forkY = y(orh + 0.58 * d);
  const paths: { pts: [number, number][]; col: string; dash?: string; label: string }[] = [
    { pts: [[decX, forkY], [388, y(orh + 0.92 * d)], [474, y(orh + 1.26 * d)], [560, y(orh + 1.56 * d)]], col: "#2ecc8f", label: "Bullish baseline" },
    { pts: [[decX, forkY], [388, y(orh - 0.12 * d)], [474, y(orl - 0.28 * d)], [560, y(orl - 0.52 * d)]], col: "#f0564a", label: "Bearish alternative" },
    { pts: [[decX, forkY], [388, y(orh + 0.30 * d)], [474, y(orh - 0.16 * d)], [560, y(orh - 0.30 * d)]], col: "#fbbf24", dash: "5 4", label: "Confirmation failure" },
  ];
  return (
    <div className="rounded border border-border bg-background/40 p-2">
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Temporal expectation path — schematic sketch, not a prediction</p>
      <svg viewBox="0 0 640 300" className="h-auto w-full min-w-[420px]" role="img"
        aria-label={`Schematic expectation path: opening range ${orl} to ${orh}, ORH breakout, retest, confirmation cycle, then three labelled paths: bullish baseline, bearish alternative, confirmation failure`}>
        {/* OR shading */}
        <rect x={X0} y={y(orh)} width={orEndX - X0} height={y(orl) - y(orh)} fill="#94a3b8" fillOpacity={0.10} />
        <text x={X0 + 6} y={y(orl) - 6} fontSize={9.5} fill="#9aa3b2">OR-{c.scenario.orEndMinute} zone</text>
        {/* ORH / ORL lines */}
        <line x1={X0} x2={X1} y1={y(orh)} y2={y(orh)} stroke="#9aa3b2" strokeWidth={1} strokeDasharray="4 3" />
        <text x={X1 - 4} y={y(orh) - 4} fontSize={9.5} fill="#cbd5e1" textAnchor="end">ORH {orh}</text>
        <line x1={X0} x2={X1} y1={y(orl)} y2={y(orl)} stroke="#9aa3b2" strokeWidth={1} strokeDasharray="4 3" />
        <text x={X1 - 4} y={y(orl) + 11} fontSize={9.5} fill="#cbd5e1" textAnchor="end">ORL {orl}</text>
        {/* retest zone */}
        <rect x={orEndX} y={y(orh + 0.16 * d)} width={96} height={y(orh - 0.10 * d) - y(orh + 0.16 * d)} fill="#fbbf24" fillOpacity={0.16} />
        <text x={orEndX + 48} y={y(orh - 0.10 * d) + 16} fontSize={9} fill="#fde68a" textAnchor="middle">confirmation cycle (5-min close)</text>
        {/* schematic candles */}
        {candles.map(([cx, o, c2, h, l], i) => {
          const up = c2 >= o; const col = up ? "#2ecc8f" : "#f0564a";
          const top = y(Math.max(o, c2)); const bot = y(Math.min(o, c2));
          return (
            <g key={i}>
              <line x1={cx} x2={cx} y1={y(h)} y2={y(l)} stroke={col} strokeWidth={1.2} />
              <rect x={cx - 4} y={top} width={8} height={Math.max(bot - top, 1.5)} fill={col} fillOpacity={0.9} />
            </g>
          );
        })}
        {/* annotations */}
        <text x={206} y={y(orh + 0.48 * d) - 8} fontSize={9} fill="#a7f3d0" textAnchor="middle">ORH breakout (closed 5-min)</text>
        <text x={orEndX + 48} y={y(orh + 0.16 * d) - 3} fontSize={9} fill="#fde68a" textAnchor="middle">retest zone</text>
        {/* decision line */}
        <line x1={decX} x2={decX} y1={Y0} y2={Y1} stroke="#38bdf8" strokeWidth={1} strokeDasharray="3 3" />
        <text x={decX} y={Y1 + 11} fontSize={9} fill="#bae6fd" textAnchor="middle">decision as-of {decisionClock}</text>
        {/* fork paths */}
        {paths.map((p, i) => (
          <g key={i}>
            <polyline points={p.pts.map(([px, py]) => `${px},${py}`).join(" ")} fill="none"
              stroke={p.col} strokeWidth={1.8} strokeDasharray={p.dash} strokeOpacity={0.9} />
            <text x={X1 - 2} y={p.pts[3][1] + (i === 1 ? 14 : -4)} fontSize={9.5} fill={p.col} textAnchor="end">{p.label}</text>
          </g>
        ))}
      </svg>
      <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
        Shape illustrates the hypothesis grammar only (breakout → retest → confirmation → fork). Candles are schematic; path labels are conditional expectations, never forecasts.
      </p>
    </div>
  );
}

/* ============ observation windows ============ */
function ObservationWindows({ c }: { c: Candidate }) {
  const wins = observationWindowsFor(c.id, c.symbol);
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Observation windows (research lane — watch &amp; log, never auto-act)</p>
      <div className="grid gap-2 md:grid-cols-3">
        {wins.map((w, i) => (
          <div key={i} className="min-w-0 rounded border border-border bg-secondary/30 p-2">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <b className="text-[11.5px]">{w.date}</b>
              <span className="rounded border border-sky-400/30 bg-sky-400/5 px-1.5 py-px text-[9.5px] text-sky-200">{w.window}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Theme: {w.theme}</p>
            <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-emerald-300">Expected observations</p>
            <ul className="mt-0.5 space-y-0.5">
              {w.watchpoints.map((p, j) => <li key={j} className="flex gap-1 text-[10.5px] leading-4 text-muted-foreground"><span aria-hidden className="text-emerald-400">•</span>{p}</li>)}
            </ul>
            <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-red-300">Invalidation triggers</p>
            <ul className="mt-0.5 space-y-0.5">
              {w.invalidations.map((p, j) => <li key={j} className="flex gap-1 text-[10.5px] leading-4 text-muted-foreground"><span aria-hidden className="text-red-400">•</span>{p}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function HypothesisBoard({ c }: { c: Candidate }) {
  const hb = c.hypotheses;
  const ne = NET_EXPECTATION[c.id];
  const cards = EVIDENCE_CARDS[c.id] ?? [];
  const { openDrawer } = useWorkbench();
  return (
    <Panel
      title="Hypothesis & observation board"
      subtitle="Thesis registration → net expectation → temporal path sketch → observation windows, plus the full structured arguments. No simulated 'AI thinking'."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
      actions={<InspectorButton label="Argument graph" onClick={() => openDrawer({
        title: "Argument graph views",
        subtitle: "Dependency/provenance & argumentation",
        body: (
          <div className="space-y-3 text-[12px] leading-5 text-muted-foreground">
            <div>
              <p className="font-semibold text-foreground">Dependency / provenance view</p>
              <ul className="mt-1 space-y-0.5">
                <li>candle receipts ← 1-min series (source: exchange feed, fresh)</li>
                <li>prior-session facts ← EOD store (frozen snapshot)</li>
                <li>derivatives receipts ← futures feed (fresh) + option chain (stale)</li>
                <li>memory analogs ← corpus manifest #m9f2 (cutoff 2026-09-30)</li>
              </ul>
              <p className="mt-1">Shared-source edges are NOT support/attack edges: four metrics from one chain are not four confirmations.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">Argumentation view</p>
              <p>{hb.leading.statement} ⟷ {hb.anti.statement}</p>
              <p>Lifecycle transitions expose their triggering facts: candidate/active → strengthened/weakened → invalidated/resolved/expired; expectation confirmed / minor &amp; major surprise / invalidator observed.</p>
            </div>
            <p className="text-slate-400">{hb.provenanceNote}</p>
          </div>
        ),
      })} />}
    >
      <p className="rounded border border-sky-400/25 bg-sky-400/5 px-2.5 py-1.5 text-[12px] leading-5">
        <b>Current market question:</b> {hb.marketQuestion}
      </p>

      {/* thesis registration — evidence cards */}
      <div className="mt-3">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Thesis registration — independent evidence families (status words are fixture labels, never probabilities)</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map((e) => <EvidenceCardView key={e.id} e={e} />)}
        </div>
      </div>

      {/* net expectation + path sketch */}
      <div className="mt-3 grid gap-3 lg:grid-cols-5">
        <div className="rounded border border-border bg-secondary/30 p-3 lg:col-span-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Leading thesis vs counter-thesis — net expectation</p>
          <div className="mt-2 space-y-3">
            <ExpBar label="Leading thesis (long)" value={ne?.long ?? null} />
            <ExpBar label="Counter-thesis (short)" value={ne?.short ?? null} />
          </div>
          <p className="mt-3 border-t border-border/50 pt-1.5 text-[10.5px] leading-4 text-slate-500">{ne?.basis ?? "Basis unavailable."}</p>
          <p className="mt-1.5 text-[10.5px] leading-4 text-muted-foreground">
            <b className="text-foreground">Mechanism (leading):</b> {hb.leading.mechanism}
          </p>
          <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">
            <b className="text-foreground">Invalidation (leading):</b> {hb.leading.invalidation}
          </p>
        </div>
        <div className="lg:col-span-3"><ExpectationPath c={c} /></div>
      </div>

      {/* observation windows */}
      <div className="mt-3"><ObservationWindows c={c} /></div>

      {/* full structured arguments */}
      <div className="mt-3 space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Full structured arguments</p>
        <HypCard h={hb.leading} />
        <HypCard h={hb.anti} />
        {hb.alternates.map((h) => <HypCard key={h.id} h={h} />)}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div className="rounded border border-amber-400/30 bg-amber-400/5 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">Next useful observation (value of information)</p>
          <p className="mt-0.5 text-[11.5px] leading-5 text-amber-100/90">{hb.nextObservation}</p>
        </div>
        <div className="rounded border border-border bg-secondary/40 p-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Distinguishing window (closed bars)</p>
          <p className="mt-0.5 text-[11.5px] leading-5 text-muted-foreground">{hb.voiWindow}</p>
        </div>
      </div>
      <Note kind="honest">Labels are conditional expectations, not forecasts guaranteed to happen. Sparse support, unfamiliar/OOD conditions, unresolved conflict and abstention are first-class states here.</Note>
    </Panel>
  );
}

/* ================= MarketDNA fusion · calibrated probability · microstructure ================= */
function MarketDnaPanel({ c }: { c: Candidate }) {
  const row = MARKET_DNA[c.id];
  if (!row) return <Panel title="MarketDNA fusion · calibrated probability · microstructure" hint={<span className="unavailable">Unavailable</span>}>
    <p className="text-sm text-muted-foreground">No sample data for {c.symbol}. No result is available for this topic.</p>
  </Panel>;
  const score = (v: number | null, label: string) => (
    <div key={label} className="min-w-0 rounded border border-border bg-secondary/40 px-2 py-1">
      <p className="text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      {v === null ? (
        <p className="mt-0.5 text-[12px] text-slate-400" title="input absent — reason shown, never zero">—</p>
      ) : (
        <div className="mt-1 flex items-center gap-1.5">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${label} ${v} of 100`}>
            <span className="block h-full rounded-full bg-sky-400/60" style={{ width: `${v}%` }} />
          </span>
          <span className="tabular text-[10.5px] text-muted-foreground">{v}</span>
        </div>
      )}
    </div>
  );
  const s = row.scores;
  return (
    <Panel
      title="MarketDNA fusion · calibrated probability · microstructure"
      subtitle="Repo's MarketDNA workspace, kept MOCK-badged exactly as the reference build does."
      axes={<Axes impl="PARTIAL" data="DEGRADED" proof="INFORMATIONAL_UNPROVEN" />}
    >
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
        {score(s.price, "Price")}{score(s.volatility, "Volatility")}{score(s.options, "Options")}
        {score(s.breadth, "Breadth")}{score(s.events, "Events")}{score(s.flow, "Flow")}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div className="rounded border border-border bg-secondary/40 p-2 text-[11.5px]">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Calibrated probability (not a header gauge)</p>
          <p className="tabular mt-1">Breakout <b>{row.calibrated.breakout === null ? "—" : `${(row.calibrated.breakout * 100).toFixed(0)}%`}</b> · Failure <b>{row.calibrated.failure === null ? "—" : `${(row.calibrated.failure * 100).toFixed(0)}%`}</b></p>
          <p className="mt-0.5 text-[10.5px] text-slate-500">{row.calibrated.note}</p>
        </div>
        <div className="rounded border border-border bg-secondary/40 p-2 text-[11.5px]">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Microstructure state</p>
          <p className="tabular mt-1">OBI <b>{row.micro.obi ?? "—"}</b> · Absorption <b>{row.micro.absorption ?? "—"}</b> · Spoof warnings <b>{row.micro.spoofWarnings ?? "—"}</b></p>
          <p className="mt-0.5 text-[10.5px] text-slate-500">{row.micro.status}</p>
        </div>
      </div>
      <Note kind="honest">Dashes mean the input does not exist for this instrument (e.g. non-F&amp;O options/flow) — the absence is the fact, never filled with a zero.</Note>
    </Panel>
  );
}

export function ContextZone({ c }: { c: Candidate }) {
  return (
    <div className="topic-grid">
      <IdentityStrip c={c} />
      <PrevSession c={c} />
      <ContextMatrix c={c} />
      <Derivatives c={c} />
      <HypothesisBoard c={c} />
      <MarketDnaPanel c={c} />
    </div>
  );
}
