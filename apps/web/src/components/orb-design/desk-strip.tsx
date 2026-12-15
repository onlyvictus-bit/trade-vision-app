"use client";
/**
 * Trading Desk strip (additive · FINAL_REQUIRED_FLOW §3.5 one-primary-action).
 * [Symbol] [Session] [Candle length] [Opening range] [Run paper guidance]
 * → one result card receipt, plus at-a-glance boxes: opening range, plain-language
 * setup, strategy & proposal (direction/quantity/validity), and the current paper
 * record (plan saved vs fill observed). The full workbench panels below remain the
 * drill-down — nothing was removed.
 */
import React, { useMemo, useState } from "react";
import { Panel, StatusChip, Note, useWorkbench, tone } from "./primitives";
import { traderBriefFor } from "./lib/parity";
import { AUDIT_TICKETS, SIZING_NOTE } from "./lib/research";
import { clockOf } from "./lib/candles";
import type { AuditTicket, Candidate } from "./lib/types";

const OR_PLAIN: Record<string, string> = {
  BUILDING: "Opening range still forming — wait. No breakout evidence exists yet.",
  LOCKED: "Range locked; price is still inside it. No completed break yet.",
  BREAKOUT_CONFIRMED: "A completed candle closed above the opening high.",
  BREAKDOWN_CONFIRMED: "A completed candle closed below the opening low.",
  FAILED_BREAK: "A break attempt failed — price is back inside the range.",
  NO_SETUP: "No setup on this session's evidence.",
};

const TF_TO_ASSESSMENT: Record<string, string> = {
  "1m": "candle confirmation at 1-minute granularity (fixture chart basis)",
  "3m": "3-minute confirmation path (timing matrix TF-3 column)",
  "5m": "5-minute confirmation path (timing matrix TF-5 column)",
  "15m": "15-minute confirmation path (timing matrix TF-15 column)",
};

/* OR window (range duration) is a DIFFERENT setting from candle length. */
const OR_WINDOW_TO_VARIANT: Record<number, string> = {
  5: "V02 ORB-5 micro",
  15: "V01 Classic ORB-15",
  30: "V03 ORB-30",
};

/** plain-language state for the current paper record (plan saved vs fill observed) */
function recordPlain(t: AuditTicket): string {
  switch (t.state) {
    case "PENDING": return `Plan saved (${t.id}); simulated fill not yet observed`;
    case "MATURED_WIN": return `Simulated fill observed — matured win (+${t.netR}R after costs)`;
    case "MATURED_LOSS": return `Simulated fill observed — matured loss (${t.netR}R after costs)`;
    case "NO_FILL": return `Plan saved; no simulated fill observed (closed unfilled)`;
    case "EXPIRED_BLOCKED": return `Ticket expired — recording blocked; run analysis again`;
  }
}

/** latest matching paper record for the selected symbol (PENDING preferred) */
function paperRecordFor(c: Candidate): AuditTicket | null {
  const first = c.name.split(" ")[0].toLowerCase();
  const matches = AUDIT_TICKETS.filter(
    (t) => t.symbol === c.symbol || t.name.toLowerCase().startsWith(first),
  );
  const pending = matches.find((t) => t.state === "PENDING");
  return pending ?? matches[0] ?? null;
}

export function DeskStrip({
  candidates, selected, onSelect,
}: { candidates: Candidate[]; selected: Candidate; onSelect: (id: string) => void }) {
  const [tf, setTf] = useState("1m");
  const [orWindow, setOrWindow] = useState<number>(selected.scenario.orEndMinute);
  const { openDrawer, actions, showTicket, jump } = useWorkbench();
  const s = selected.scenario;
  const d = selected.d6;
  const orStart = clockOf(s.sessionOpenClock, 0);
  const orEnd = clockOf(s.sessionOpenClock, s.orEndMinute);
  const brief = useMemo(() => traderBriefFor(selected), [selected]);
  const cell = (label: string) => brief.find((b) => b.label === label);
  const record = useMemo(() => paperRecordFor(selected), [selected]);

  const runReceipt = () => openDrawer({
    title: `Paper guidance run · ${selected.symbol}`,
    subtitle: `PaperTradeGuidance receipt (deterministic fixture) · ${d.asOf} · snapshot ${d.snapshot}`,
    body: (
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Input</p>
          <dl className="tabular text-[12px] leading-5">
            <div><b>symbol</b> {selected.symbol} · {selected.identity.exchange} · {selected.identity.segment} · {selected.identity.instrumentType}</div>
            <div><b>timeframe</b> {tf} — {TF_TO_ASSESSMENT[tf]}</div>
            <div><b>opening range</b> OR-{orWindow} — {OR_WINDOW_TO_VARIANT[orWindow]} (range duration, separate from candle length)</div>
            <div><b>decision_time</b> {d.asOf} (closed candles only — forming candles never confirm)</div>
          </dl>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Output</p>
          <p className="text-[14px] font-bold">{d.band}
            <span className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">
              next_action: {d.band === "PAPER-CANDIDATE" ? "OFFER_PAPER_TICKET" : "DO_NOTHING"}
            </span>
          </p>
          <p className="text-[11.5px] leading-5 text-muted-foreground">
            Product-language mapping: PAPER-CANDIDATE ↔ ENTER_PAPER (FINAL_REQUIRED_FLOW §3.2). One band only — engines below are evidence votes, never a second final.
          </p>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Blockers &amp; warnings</p>
          <ul className="list-disc space-y-0.5 pl-5 text-[12px] leading-5">
            {d.dominantBlocker ? <li><b>blocker:</b> {d.dominantBlocker}</li> : <li><b>blockers:</b> none recorded</li>}
            {d.criticalMissing.map((m) => <li key={m}><b>missing:</b> {m}</li>)}
            <li><b>warning:</b> robustness {d.robustness} · evidence {d.evidenceQuality} · data {d.dataQuality}</li>
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Reasons for / against</p>
          <ul className="space-y-0.5 text-[12px] leading-5">
            <li><span className="text-emerald-300">for:</span> {d.strongestSupport}</li>
            <li><span className="text-rose-300">against:</span> {d.strongestOpposition}</li>
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Entry plan (server proposal, not a fill)</p>
          <ul className="tabular space-y-0.5 text-[12px] leading-5">
            <li><b>side:</b> {d.direction ? d.direction : "not supplied by D6 — UI never infers one"}</li>
            <li><b>entry:</b> {cell("Entry")?.value ?? "—"} <span className="text-muted-foreground">({cell("Entry")?.sub})</span></li>
            <li><b>stop:</b> {cell("Stop")?.value ?? "—"} <span className="text-muted-foreground">({cell("Stop")?.sub})</span></li>
            <li><b>target:</b> {cell("Target")?.value ?? "—"} <span className="text-muted-foreground">({cell("Target")?.sub})</span></li>
            <li><b>invalidation:</b> {d.invalidation || "—"}</li>
            <li><b>quantity:</b> {SIZING_NOTE.quantity} — {SIZING_NOTE.basis}</li>
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Evidence votes (reduce-only arbiter)</p>
          <ul className="space-y-0.5 text-[12px] leading-5">
            <li><b>thesis:</b> {selected.hypotheses.leading.statement}</li>
            <li><b>antithesis:</b> {selected.hypotheses.anti.statement}</li>
            <li><b>advisors:</b> Kronos = prior only; Gemini/Grok = MOCK-labelled — neither can raise the band</li>
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Memory &amp; risk summary</p>
          <p className="text-[12px] leading-5">Analog/historical memory: 0 fused into this ticket (analog tables live in Research). Risk: kill-switch ENGAGED, order routing disabled, simulated exposure only. {SIZING_NOTE.planned}.</p>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Engines run (audit list)</p>
          <p className="font-mono text-[11px] leading-5">D1 gates → D2 frozen snapshot → D3 OR/levels → D4 memory/advisors → D5 conflicts → <b>D6 arbiter (sole boss)</b> → D7 safety/entry plan</p>
        </div>
        <Note kind="honest">
          live_trading_blocked = true · order_routing_enabled = false · human_approval_required = true. Approving a paper ticket (when offered) records a simulated intent only — later reserved candles observe the outcome.
        </Note>
      </div>
    ),
  });

  const whyDrawer = () => openDrawer({
    title: `Why am I seeing this? · ${selected.symbol}`,
    subtitle: "Source & version — strategy, data snapshot, evidence and engines behind the current view",
    body: (
      <div className="space-y-2 text-[12px] leading-5">
        <p><b>Strategy:</b> {selected.playbook.status}{selected.playbook.id ? ` — ${selected.playbook.id} (${selected.playbook.version})` : " — no frozen playbook for this symbol"}</p>
        <p><b>Data snapshot:</b> {d.snapshot} — frozen at decision time; later candles cannot rewrite what was seen</p>
        <p><b>Decision as-of:</b> {d.asOf} · opening anchor {selected.identity.openingAnchor} · session close {selected.identity.sessionClose}</p>
        <p><b>Event receipts:</b> chart markers carry per-event receipts; level lines are backend receipts from the frozen prior-session snapshot and validated structure store</p>
        <p><b>Engines:</b> D1→D7 spine; D6 is the only authority that can print a band. Advisors (Kronos/Gemini/Grok) are advisory and reduce-only</p>
        <p><b>Prototype note:</b> all values are deterministic fixtures — this receipt mirrors the backend PaperTradeGuidance contract, no network call is made</p>
      </div>
    ),
  });

  const selectCls =
    "w-full rounded border border-input bg-secondary px-2 py-1.5 text-[12px] text-foreground disabled:opacity-60";

  const different=tf!=="1m" || orWindow!==s.orEndMinute;
  const fill=record?.state==="PENDING"?"Fill unobserved":record?.state==="EXPIRED_BLOCKED"?"Expired":record?.state==="NO_FILL"?"No fill":record?.state==="MATURED_WIN"?"Filled · win":"Filled · loss";
  return (<>
    <div className="receipt-bar">
      <button className="paper-line" onClick={()=>record?showTicket(record.id):jump("records")}>
        <b>Paper</b>
        {record ? <><strong>{record.id}</strong><span>{(actions[record.id]??record.approval).replace(/_/g," ").toLowerCase()}</span><span>{fill}</span></> : <span>No sample record</span>}
        <span aria-hidden="true">↗</span>
      </button>
      <div className="basis" aria-live="polite">
        <span>Selected <b>{tf} · OR-{orWindow}</b></span>
        <span>Chart &amp; D6 <b>1m · OR-{s.orEndMinute}</b></span>
        {different && <strong>Different settings · sample unchanged</strong>}
      </div>
    </div>
    <Panel
      id="settings" title="Trading desk" hint={<>{tf} · OR-{orWindow} <span>· Setup &amp; paper guidance</span></>}
      subtitle="One primary action — choose a stock, understand its range, then run paper guidance. Panels below remain the drill-down."
      actions={
        <span className="flex flex-wrap items-center gap-1">
          <StatusChip tone={tone.info} title="Paper = simulated activity only">PAPER — simulated</StatusChip>
          <StatusChip tone={tone.warn} title="Later candles reserved for outcome observation">REPLAY — reserved</StatusChip>
        </span>
      }
    >
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Symbol</span>
          <select
            value={selected.id}
            onChange={(e) => onSelect(e.target.value)}
            aria-label="Select symbol"
            className={selectCls}
          >
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>{c.symbol} — {c.name}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Session (saved day)</span>
          <select value={d.asOf} disabled aria-label="Session date" title="General session selection needs verified backend history — prototype ships one deterministic saved session" className={selectCls}>
            <option>{d.asOf} (saved session)</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Candle length</span>
          <select value={tf} onChange={(e) => setTf(e.target.value)} aria-label="Candle length" className={selectCls}>
            {Object.keys(TF_TO_ASSESSMENT).map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Opening range</span>
          <select value={orWindow} onChange={(e) => setOrWindow(Number(e.target.value))}
            aria-label="Opening range window" title="Range duration (how long the opening range runs) — a different setting from candle length"
            className={selectCls}>
            {Object.keys(OR_WINDOW_TO_VARIANT).map((k) => <option key={k} value={k}>OR-{k}</option>)}
          </select>
        </label>
        <div className="col-span-2 flex items-end md:col-span-1">
          <button
            type="button"
            onClick={runReceipt}
            className="w-full rounded border border-sky-400/40 bg-sky-400/15 px-2 py-1.5 text-[12px] font-semibold text-sky-100 transition-colors hover:bg-sky-400/25"
          >
            Run paper guidance
          </button>
        </div>
      </div>
      <p className="mt-1 text-[10.5px] leading-4 text-slate-500">
        Candle length (the bar the chart/confirmation uses) and opening range (how long the range runs) are <b>separate settings</b> — a 5-minute candle with a 15-minute opening range is a valid combination. The chart keeps the candidate&apos;s fixture window (OR-{s.orEndMinute}); the selector drives which assessment the run receipt evaluates ({OR_WINDOW_TO_VARIANT[orWindow]}).
      </p>

      <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">
        <div className="rounded border border-border bg-secondary/40 p-2">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Opening range</p>
          <ul className="tabular space-y-0.5 text-[11.5px] leading-5 text-muted-foreground">
            <li>Window: <span className="text-foreground">{orStart}–{orEnd}</span> (OR-{s.orEndMinute}) · anchor {selected.identity.openingAnchor}</li>
            <li>High / Low: <span className="text-foreground">{s.overlays.orh ?? "—"} / {s.overlays.orl ?? "—"}</span></li>
            <li>Width: {s.orWidth === null ? "—" : `${s.orWidth} pts`}
              {s.orWidthAtr === null ? null : ` · ${s.orWidthAtr}×ATR`} · ATR(14) {s.atr14 ?? "—"}</li>
            <li>
              Range status:{" "}
              <span className="text-foreground">{s.orState.replace(/_/g, " ").toLowerCase()}</span>
              {s.orState === "BUILDING"
                ? <span className="ml-1.5 font-semibold text-amber-200">— still forming, wait</span>
                : s.orState === "LOCKED" ? <span className="ml-1.5 font-semibold text-amber-200">— locked, no completed break yet</span> : null}
            </li>
            <li>Chart: local SVG fixture — the real app renders a separate chart service; its availability and symbol/timeframe match are shown when wired</li>
          </ul>
        </div>
        <div className="rounded border border-border bg-secondary/40 p-2">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">What happened (plain)</p>
          <p className="text-[11.5px] leading-5">{OR_PLAIN[s.orState] ?? s.orState}</p>
          <p className="mt-1 text-[11.5px] leading-5 text-muted-foreground">
            Permitted next step: <span className="font-semibold text-foreground">{d.band}</span>
            {d.dominantBlocker ? ` — ${d.dominantBlocker}` : ""}
          </p>
          <button type="button" onClick={whyDrawer}
            className="mt-1.5 rounded border border-border bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            Why am I seeing this?
          </button>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">
        <div className="rounded border border-border bg-secondary/40 p-2">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Strategy &amp; proposal</p>
          <ul className="tabular space-y-0.5 text-[11.5px] leading-5 text-muted-foreground">
            <li>Strategy: <span className="text-foreground">
              {selected.playbook.id ? `${selected.playbook.id} ${selected.playbook.version}` : "no frozen playbook for this symbol"}
            </span> · path: classic (adaptive: shadow-observe)</li>
            <li>Direction (D6): <span className="text-foreground">{d.direction ?? "not supplied — the UI never infers one"}</span>
              {record ? <span className="text-muted-foreground"> · ticket under evaluation: {record.direction}</span> : null}</li>
            <li>Quantity: <span className="text-foreground">{SIZING_NOTE.quantity} (fixed)</span> — automatic sizing not implemented; risk basis: stop-distance model, simulated float</li>
            <li>Valid until: <span className="text-foreground">{d.expiry}</span> — stale or expired proposals are <span className="font-semibold text-amber-200">not actionable</span>; run analysis again</li>
          </ul>
        </div>
        <div className="rounded border border-border bg-secondary/40 p-2">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Current paper record</p>
          {record ? (
            <>
              <p className="text-[11.5px] leading-5">
                <span className="font-mono text-[10.5px] text-slate-400">{record.id}</span>{" "}
                {recordPlain(record)}
              </p>
              <p className="mt-1 text-[10.5px] leading-4 text-slate-500">
                A saved plan and an observed fill are different labels: saving records an approved intent; only later reserved candles can observe a simulated fill or its outcome.
              </p>
            </>
          ) : (
            <p className="text-[11.5px] leading-5">No paper record for this symbol yet — nothing pending, nothing observed.</p>
          )}
          <p className="mt-1 text-[10.5px] leading-4 text-slate-500">
            Approval requires a PENDING_APPROVAL ticket + an unexpired proposal + available daily allowance — a detected setup alone grants nothing.
          </p>
        </div>
      </div>

      <Note kind="honest">
        The seven symbols are deterministic fixtures — general stock selection, saved-session history (90 stocks × 7 timeframes) and candle-length switching are backend-verified features and are marked here rather than faked. The receipt above mirrors the PaperTradeGuidance contract; no network call is made.
      </Note>
    </Panel></>
  );
}
