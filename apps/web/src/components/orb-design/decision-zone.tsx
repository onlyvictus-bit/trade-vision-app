"use client";
/**
 * Main decision zone: candidate shortlist (BUILD-1), price/ORB chart
 * (BUILD-6) and the AFRE/D6 guidance column (BUILD-11).
 */
import React, { useMemo, useState } from "react";
import { Panel, StatusChip, Axes, Note, ReasonChip, InspectorButton, useWorkbench, tone } from "./primitives";
import { PriceChart, LevelsTable, OverlayToggles } from "./price-chart";
import { Signal, Evidence } from "./signal";
import { DeskStrip } from "./desk-strip";
import type { Candidate, ChartEvent } from "./lib/types";
import { clockOf } from "./lib/candles";
import { traderBriefFor, RISK_GUARD } from "./lib/parity";
import { cn } from "./lib/utils";

const bandTone = (b: string) =>
  b === "WAIT" ? tone.warn : b === "WATCH" ? tone.info : tone.pos;

/* ================= SHORTLIST (BUILD-1) ================= */
function Shortlist({
  candidates, selectedId, onSelect,
}: { candidates: Candidate[]; selectedId: string; onSelect: (id: string) => void }) {
  const [q, setQ] = useState("");
  const { openDrawer } = useWorkbench();
  const shown = useMemo(
    () => candidates.filter((c) => (c.symbol + c.name + c.scenarioTag).toLowerCase().includes(q.toLowerCase())),
    [candidates, q],
  );
  return (
    <Panel
      id="shortlist" title="Candidate shortlist"
      subtitle="Study list — selection never chooses direction."
      actions={<InspectorButton label="Intake details" onClick={() => openDrawer({
        title: "Candidate intake · BUILD-1",
        subtitle: "Provenance & validity",
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p>Intake sources: manual symbol entry, structured paste/CSV preview, and a separately labelled <b className="text-foreground">Trendforge adapter</b> (planned — not a verified button). A manual symbol may enter study without numeric gap/volume facts; those are never fabricated.</p>
            <p>Scopes: <span className="text-emerald-300">ONLINE_SELECTED</span> (today&apos;s live study list), <span className="text-sky-300">OFFLINE_RESEARCH_UNIVERSE</span> (historical research only), <span className="text-amber-300">HISTORICAL_RECONSTRUCTED_SELECTION</span> (reconstructed). Shortlist-conditioned backtests require the corresponding historical selector.</p>
            <p>Ranking is NOT a calibrated score of &quot;highest chance&quot; — rows sort by selection time and reason family only.</p>
          </div>
        ),
      })} />}
    >
      <input
        value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search symbol / reason…"
        aria-label="Search candidates"
        className="mb-2 w-full rounded border border-input bg-secondary px-2 py-1.5 text-[12px] placeholder:text-slate-500"
      />
      <ul className="orb-scroll max-h-[330px] space-y-1 overflow-y-auto pr-1">
        {shown.map((c) => {
          const sel = c.id === selectedId;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onSelect(c.id)}
                aria-pressed={sel}
                className={cn(
                  "w-full rounded border px-2 py-1.5 text-left transition-colors",
                  sel ? "border-sky-400/50 bg-sky-400/10" : "border-border bg-secondary/40 hover:bg-accent",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-baseline gap-1.5">
                    <span className="truncate text-[12.5px] font-semibold">{c.symbol}</span>
                    <span className="shrink-0 rounded bg-secondary px-1 text-[9.5px] uppercase text-muted-foreground">
                      {c.kind === "COMMODITY_FUT" ? "FUT" : "EQ"}
                    </span>
                  </span>
                  <span className={cn("shrink-0 rounded border px-1.5 py-px text-[10px] font-semibold", bandTone(c.intake.d6Band ?? "WAIT"))}>
                    {c.intake.d6Band ?? "—"}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {c.intake.reasons.slice(0, 2).map((rc) => (
                    <ReasonChip key={rc.code} label={rc.label} tone={rc.tone} />
                  ))}
                </div>
                <div className="tabular mt-1 flex items-center gap-3 text-[10.5px] text-muted-foreground">
                  <span>Gap {c.intake.gapPct === null ? "—" : `${c.intake.gapPct > 0 ? "+" : ""}${c.intake.gapPct}%`}</span>
                  <span>RVOL {c.intake.rvol === null ? "—" : `${c.intake.rvol}×`}</span>
                  <span className="truncate">{c.intake.orState}</span>
                </div>
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-2 py-6 text-center text-[12px] text-muted-foreground">No match — try another symbol.</li>}
      </ul>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" className="rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent">+ Manual symbol</button>
        <button type="button" className="rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent">Paste / CSV preview</button>
        <button type="button" disabled aria-disabled title="Trendforge adapter: PLANNED — not a verified integration"
          className="cursor-not-allowed rounded border border-border bg-secondary px-2 py-1 text-[11px] text-slate-500">
          Trendforge (planned)
        </button>
      </div>
      <Note kind="honest">First use: add the stocks or contracts you selected. ORB will study them; selection does not choose trade direction.</Note>
    </Panel>
  );
}

/* ================= CHART PANEL (BUILD-6) ================= */
const TOGGLE_DEFS: { key: keyof OverlayToggles; label: string }[] = [
  { key: "orb", label: "ORB" }, { key: "prior", label: "Prior session" },
  { key: "vwap", label: "VWAP" }, { key: "bollinger", label: "Bollinger" },
  { key: "cpr", label: "CPR" }, { key: "structure", label: "Structure" },
];

function ChartPanel({ c }: { c: Candidate }) {
  const [toggles, setToggles] = useState<OverlayToggles>({ orb: true, prior: true, vwap: true, bollinger: false, cpr: false, structure: true });
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  const s = c.scenario;
  const ev: ChartEvent | undefined = s.events.find((e) => e.id === selectedEvent);
  const { openDrawer } = useWorkbench();

  return (
    <Panel
      id="chart" title={<>Price &amp; ORB lifecycle — <span className="font-mono">{c.symbol}</span></>}
      actions={
        <div className="flex flex-wrap gap-1" role="group" aria-label="Overlay toggles">
          {TOGGLE_DEFS.map((t) => (
            <button
              key={t.key} type="button"
              aria-pressed={toggles[t.key]}
              onClick={() => setToggles((prev) => ({ ...prev, [t.key]: !prev[t.key] }))}
              className={cn(
                "rounded border px-1.5 py-0.5 text-[10.5px]",
                toggles[t.key] ? "border-sky-400/40 bg-sky-400/10 text-sky-200" : "border-border bg-secondary text-muted-foreground hover:bg-accent",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      <PriceChart
        scenario={s} openClock={s.sessionOpenClock} symbol={c.symbol}
        toggles={toggles} selectedEventId={selectedEvent} onSelectEvent={id => {
          setSelectedEvent(id);
          const notes = document.querySelector<HTMLDetailsElement>(".chart-notes");
          if (id && notes) notes.open = true;
        }}
      />

      <div className="range-ruler">
        <span>OR low <b>{s.overlays.orl?.toFixed(c.identity.precision) ?? "—"}</b></span>
        <span>OR high <b>{s.overlays.orh?.toFixed(c.identity.precision) ?? "—"}</b></span>
        <span>Width / ATR <b>{s.orWidthAtr === null ? "—" : s.orWidthAtr+"×"}</b></span>
      </div>
      <details className="chart-notes" open={!!ev}>
        <summary>Events · OR metrics · Level receipts <span className="fold-icon" aria-hidden="true"/></summary>
        <div className="chart-metadata text-[11px] text-muted-foreground">
          1-min source candles · session {c.scenario.sessionOpenClock} start · decision clock {clockOf(c.scenario.sessionOpenClock, s.decisionMinute)} · timeframe, OR duration and confirmation TF are separate controls
          <div><Axes impl="VERIFIED_WIRED" data="AVAILABLE" proof="PROMOTED" /></div>
        </div>
      <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-[1fr_260px]">
        <div className="rounded border border-border bg-secondary/40 p-2">
          {ev ? (
            <div>
              <p className="text-[11.5px] font-semibold">
                <span className={cn("mr-1.5 rounded px-1.5 py-px text-[10px]", ev.kind.includes("LONG") ? tone.pos : ev.kind.includes("SHORT") ? tone.neg : tone.warn)}>
                  {ev.kind}
                </span>
                {ev.label} · {clockOf(s.sessionOpenClock, ev.minute)}
              </p>
              <p className="mt-1 text-[11.5px] leading-5 text-muted-foreground">{ev.receipt}</p>
            </div>
          ) : (
            <p className="text-[11.5px] text-muted-foreground">
              Click an event marker to inspect its fact-backed receipt. Event families: breakout, breakdown, retest, reversal, failed-break, trap hypothesis, second-chance, invalidated, stale, no setup. Forming candles are drawn hollow — they are never confirmed evidence.
            </p>
          )}
        </div>
        <div className="rounded border border-border bg-secondary/40 p-2 text-[11.5px]">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">OR state &amp; metrics</p>
          <ul className="tabular space-y-0.5 text-muted-foreground">
            <li>State: <span className="text-foreground">{s.orState.replace(/_/g, " ")}</span></li>
            <li>OR width: {s.orWidth === null ? "—" : s.orWidth} pts{s.orWidthAtr === null ? null : ` · ${s.orWidthAtr}×ATR`}</li>
            <li>ATR(14): {s.atr14 ?? "—"}</li>
            <li>Bars since lock: {s.barsSinceLock ?? "—"}</li>
            <li>Volume: {s.volumeAvailable ? "available" : "—"}</li>
          </ul>
        </div>
      </div>

      <div className="mt-2">
        <p className="mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Level receipts
          <InspectorButton label="Inspector" onClick={() => openDrawer({
            title: "Level inspector",
            subtitle: "Identity, provenance & time semantics",
            body: (
              <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
                <p>Levels are backend receipts from the frozen prior-session snapshot and validated structure store — they are not recalculated in the browser.</p>
                <p>Times: observed (exchange), available-at (fixture availableAt), decision time (10:22), calculation version (fixture v0.9.2), snapshot hash (per-candidate <code>snap://DEMO/…</code>).</p>
                <p>Out-of-view levels are still true receipts; the chart only auto-scales to nearby prices so the current decision stays readable.</p>
                <p>Chart VWAP/Bollinger lines are visual-reference geometry, labelled as such — their visual presence is not proof the decision engine consumed them.</p>
              </div>
            ),
          })} />
        </p>
        <LevelsTable scenario={s} openClock={s.sessionOpenClock} />
      </div>
      </details>
    </Panel>
  );
}

/* ================= D6 COLUMN (BUILD-11) ================= */
function D6Card({ c }: { c: Candidate }) {
  const d = c.d6;
  const { openDrawer } = useWorkbench();
  const ladder = ["WAIT", "WATCH", "PAPER-CANDIDATE"];
  const ladderNote = d.band === "WAIT"
    ? "WATCH requires trusted identity/session/data plus a live developing observation. PAPER-CANDIDATE additionally requires a frozen playbook, an assessed timing fit and a robustness receipt."
    : "PAPER-CANDIDATE additionally requires a frozen playbook, an assessed timing fit and a robustness receipt from the owning engine.";

  return (
    <Panel
      title="D6 guidance (AFRE arbiter)"
      subtitle="One authoritative research band — not an average of votes."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data={c.prevSession.status === "AVAILABLE" ? "AVAILABLE" : "DEGRADED"} proof="RESEARCH_CANDIDATE" />}
      actions={<InspectorButton label="Full card" onClick={() => openDrawer({
        title: `D6 card · ${c.symbol}`,
        subtitle: `${d.asOf} · snapshot ${d.snapshot}`,
        body: (
          <div className="space-y-2 text-[12px] leading-5">
            <p><b>Band:</b> {d.band}{d.direction ? ` · direction supplied: ${d.direction}` : " · direction not supplied"}</p>
            <p><b>Robustness:</b> {d.robustness} (owned by the D6 engine — diagnostic counterfactuals do not grant real permission)</p>
            <p><b>Evidence quality:</b> {d.evidenceQuality}</p>
            <p><b>Data quality:</b> {d.dataQuality}</p>
            <p><b>Sample support:</b> {d.sampleSupport}</p>
            <p><b>Invalidation:</b> {d.invalidation}</p>
            <p><b>Expiry:</b> {d.expiry}</p>
            <p className="text-muted-foreground">Legacy label mapping: if a legacy API returns GO/NO-GO, the UI preserves and maps it to this vocabulary — it never silently overwrites backend labels.</p>
          </div>
        ),
      })} />}
    >
      <div className={cn("rounded border px-3 py-2", bandTone(d.band))}>
        <div className="flex items-center justify-between">
          <span className="text-[22px] font-bold leading-7 tracking-tight">{d.band}</span>
          <span className="text-[10.5px] text-muted-foreground">as-of {d.asOf}</span>
        </div>
        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{d.snapshot}</p>
      </div>

      {/* band ladder */}
      <div className="mt-2 flex items-center gap-1" aria-label="Guidance band ladder">
        {ladder.map((b) => (
          <span key={b} className={cn("flex-1 rounded border px-1 py-0.5 text-center text-[10px]", b === d.band ? bandTone(b) : "border-border bg-secondary text-slate-500")}>
            {b}
          </span>
        ))}
      </div>
      <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">{ladderNote}</p>

      <dl className="mt-2 space-y-2 text-[12px] leading-5">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">Strongest support</dt>
          <dd className="text-muted-foreground">{d.strongestSupport}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-red-300">Strongest opposition</dt>
          <dd className="text-muted-foreground">{d.strongestOpposition}</dd>
        </div>
        {d.dominantBlocker && (
          <div className="rounded border border-amber-400/30 bg-amber-400/5 px-2 py-1.5">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">Dominant blocker</dt>
            <dd className="text-[11.5px] text-amber-100/90">{d.dominantBlocker}</dd>
          </div>
        )}
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-300">Next observation</dt>
          <dd className="text-foreground">{d.nextObservation}</dd>
        </div>
      </dl>

      {d.criticalMissing.length > 0 && (
        <div className="mt-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Critical missing facts</p>
          <ul className="mt-1 space-y-0.5">
            {d.criticalMissing.map((m, i) => (
              <li key={i} className="flex gap-1.5 text-[11.5px] text-muted-foreground"><span className="text-amber-300">—</span>{m}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 rounded border border-border bg-secondary/40 p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Human-confirmed simulated write</p>
        <button
          type="button"
          disabled={d.band !== "PAPER-CANDIDATE"}
          title={d.band !== "PAPER-CANDIDATE" ? "Disabled: current band is not PAPER-CANDIDATE; recording requires an eligible ticket + explicit human confirmation" : "Open simulated paper-ticket confirmation"}
          className="mt-1.5 w-full cursor-not-allowed rounded border border-border bg-secondary px-2 py-1.5 text-[11.5px] text-slate-500"
        >
          Record simulated paper trade (disabled — band {d.band})
        </button>
        <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
          Research only · live orders blocked. A paper-candidate is not an order or a guaranteed opportunity.
        </p>
      </div>
    </Panel>
  );
}

/* ================= TRADER DECISION BRIEF (repo: Jarvis) ================= */
function TraderBrief({ c }: { c: Candidate }) {
  const cells = useMemo(() => traderBriefFor(c), [c]);
  return (
    <Panel
      title={<>Trader decision brief — <span className="font-mono">{c.symbol}</span></>}
      subtitle="One glance strip mirroring the repo's Jarvis brief: decision, plan levels, memory, advisors, safety. Values shown are never a fill."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="DEGRADED" proof="RESEARCH_CANDIDATE" />}
    >
      <div className="grid grid-cols-2 gap-1.5">
        {cells.map((cell) => (
          <div key={cell.label} className="min-w-0 rounded border border-border bg-secondary/40 px-2 py-1.5">
            <p className="text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">{cell.label}</p>
            <p className="tabular mt-0.5 text-[12px] font-bold" title={cell.value}>{cell.value}</p>
            <p className="mt-0.5 text-[9.5px] leading-3.5 text-slate-500" title={cell.sub}>{cell.sub}</p>
          </div>
        ))}
      </div>
      <Note kind="honest">Levels appear only when the OR receipt supports them; otherwise the cell stays an explicit dash with its reason — never zero, never invented.</Note>
    </Panel>
  );
}

/* ================= RISK & ORDER-PATH GUARD (repo: Cockpit safety panels) ================= */
function RiskGuardPanel() {
  const g = RISK_GUARD;
  return (
    <div className="topic-grid">
      <Panel
        title="Portfolio governor"
        subtitle="Exposure ceilings checked before any simulated record is accepted."
        axes={<Axes impl="PARTIAL" data="AVAILABLE" proof="INFORMATIONAL_UNPROVEN" />}
      >
        <dl className="tabular space-y-1 text-[12px]">
          <div className="flex items-baseline justify-between gap-2"><dt className="text-muted-foreground">Gross exposure</dt><dd className="font-semibold">{g.portfolioGovernor.grossExposurePct}%</dd></div>
          <div className="flex items-baseline justify-between gap-2"><dt className="text-muted-foreground">Sector concentration</dt><dd className="font-semibold">{g.portfolioGovernor.sectorConcentrationPct}%</dd></div>
          <div className="flex items-baseline justify-between gap-2"><dt className="text-muted-foreground">Cluster risk</dt><dd className="text-amber-300">{g.portfolioGovernor.correlationClusterRisk}</dd></div>
        </dl>
        <Note kind="honest">Badge: {g.portfolioGovernor.badge.toUpperCase()} — fixture governor state, not a live book.</Note>
      </Panel>

      <Panel
        title="Simulated risk panel"
        subtitle="What the strategy would risk if it were real — it is not."
        axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="INFORMATIONAL_UNPROVEN" />}
      >
        <dl className="tabular space-y-1 text-[12px]">
          <div className="flex items-baseline justify-between gap-2"><dt className="text-muted-foreground">Hypothetical exposure</dt><dd className="font-semibold">{g.riskPanel.hypotheticalExposure}</dd></div>
          <div className="flex items-baseline justify-between gap-2"><dt className="text-muted-foreground">Max drawdown (sim)</dt><dd className="font-semibold text-red-300">−{g.riskPanel.maxDrawdownSimulated}%</dd></div>
          <div className="flex items-baseline justify-between gap-2"><dt className="text-muted-foreground">VaR 95</dt><dd className="font-semibold">{g.riskPanel.var95}%</dd></div>
        </dl>
        <p className="mt-2 text-[10.5px] leading-4 text-slate-500">{g.riskPanel.disclaimer}</p>
      </Panel>

      <Panel
        title="Order path guard"
        subtitle="The hard edge between research and execution."
        axes={<Axes impl="VERIFIED_WIRED" data="AVAILABLE" proof="PROMOTED" />}
      >
        <ul className="space-y-1 text-[12px]">
          <li className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Live order routing</span><span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-px text-[10px] font-semibold text-emerald-300">DISABLED</span></li>
          <li className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Broker credentials</span><span className="rounded border border-slate-400/30 bg-slate-400/10 px-1.5 py-px text-[10px] font-semibold text-slate-300">ABSENT</span></li>
          <li className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Kill switch</span><span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-px text-[10px] font-semibold text-emerald-300">{g.orderPathGuard.killSwitchState}</span></li>
          <li className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Simulated orders</span><span className="rounded border border-sky-400/30 bg-sky-400/10 px-1.5 py-px text-[10px] font-semibold text-sky-300">ALLOWED (local)</span></li>
          <li className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Daily paper allowance</span>
            <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-px text-[10px] font-semibold text-amber-200" title="One paper attempt per symbol per session; an expired-blocked ticket does not consume allowance">
              1 per symbol · 0 used today
            </span>
          </li>
        </ul>
        <p className="mt-2 text-[10.5px] leading-4 text-slate-500">{g.orderPathGuard.blocksReason} Account limits: one paper attempt per symbol per session — once used, new tickets for that symbol are blocked for the session; the daily allowance and quantity/risk caps apply together.</p>
      </Panel>
    </div>
  );
}

/* ================= exported zone ================= */
export function DecisionZone({
  candidates, selected, onSelect,
}: { candidates: Candidate[]; selected: Candidate; onSelect: (id: string) => void }) {
  return (
    <>
      <Signal key={selected.id} c={selected}/>
      <DeskStrip candidates={candidates} selected={selected} onSelect={onSelect} />
      <div className="decision-grid">
        <Shortlist candidates={candidates} selectedId={selected.id} onSelect={onSelect} />
        <ChartPanel c={selected}/>
        <aside className="verification">
          <Evidence key={selected.id} c={selected}/>
          <D6Card c={selected} />
          <TraderBrief c={selected} />
        </aside>
      </div>
      <section id="verify" aria-label="Risk and verification" className="zone" tabIndex={-1}>
        <h2><b>02</b> Risk &amp; verification</h2>
        <RiskGuardPanel />
      </section>
    </>
  );
}

export { StatusChip };
