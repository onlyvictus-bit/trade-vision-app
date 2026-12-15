"use client";
/**
 * Research zone: timing/TF lab (BUILD-5), variant library (V01–V18) +
 * 50 archived decision rules, frozen playbook & parameters (BUILD-7/10),
 * discovery & proof (BUILD-8), analogs & memory (BUILD-9), advisors and
 * optional calibrated ML (BUILD-12).
 */
import React, { useMemo, useState } from "react";
import { Panel, Axes, KV, Note, Val, InspectorButton, useWorkbench, tone } from "./primitives";
import { TIMING_MATRIX, TIMING_OR_VALUES, TIMING_TF_VALUES, TIMING_VERDICT, VARIANTS, ADAPTIVE_ORB_MODE, ADAPTIVE_POLICY, SETUP_TEMPLATES, SAVED_RUNS, RULES, PLAYBOOK, PROOF, ANALOGS, ADVISORS, ML_PANEL } from "./lib/research";
import { TIMING_LEADERBOARD, KRONOS, TWIN, INDICATOR_RELIABILITY, INDICATOR_CACHE } from "./lib/parity";
import type { Candidate, TimingCell } from "./lib/types";
import { cn } from "./lib/utils";

/* ================= timing lab (BUILD-5) ================= */
function cellTone(cell: TimingCell): string {
  if (cell.verdict !== "OK" || cell.netR === null) return "bg-secondary/60 text-slate-500";
  if (cell.netR >= 0.15) return "bg-emerald-400/15 text-emerald-200 border-emerald-400/30";
  if (cell.netR >= 0.08) return "bg-sky-400/10 text-sky-200 border-sky-400/25";
  return "bg-secondary/60 text-slate-300";
}
function TimingLab({ selected }: { selected: Candidate }) {
  const { openDrawer } = useWorkbench();
  const [frozenView, setFrozenView] = useState(false);
  const cellAt = (or: number, tf: number) => TIMING_MATRIX.find((c) => c.or === or && c.tf === tf);

  return (
    <Panel
      id="timing" title="Timing & confirmation research lab"
      subtitle="OR duration vs confirmation timeframe — three distinct controls that never collapse into one."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="INSUFFICIENT_HISTORY" proof="RESEARCH_CANDIDATE" />}
      actions={<InspectorButton label="Job details" onClick={() => openDrawer({
        title: "Research job",
        subtitle: TIMING_VERDICT.job.id,
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p>State: <b className="text-foreground">{TIMING_VERDICT.job.state}</b> · requested {TIMING_VERDICT.job.requested} symbols, completed {TIMING_VERDICT.job.completed}, errors {TIMING_VERDICT.job.errors}.</p>
            <p>Deterministic run identity: {TIMING_VERDICT.job.determinism}. Export available for completed runs.</p>
            <p>Cancel/resume endpoints are not invented — only backend-declared states are shown. Unsupported combinations were excluded before submission, never silently skipped.</p>
          </div>
        ),
      })} />}
    >
      <div className="orb-scroll overflow-x-auto">
        <table className="w-full min-w-[560px] text-center text-[11px]">
          <caption className="sr-only">OR duration vs confirmation timeframe heatmap — net expectancy R with sample counts</caption>
          <thead>
            <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="p-1.5 text-left font-medium">OR ↓ · TF →</th>
              {TIMING_TF_VALUES.map((tf) => <th scope="col" key={tf} className="p-1.5 font-medium">{tf}m</th>)}
            </tr>
          </thead>
          <tbody>
            {TIMING_OR_VALUES.map((or) => (
              <tr key={or}>
                <th scope="row" className="p-1.5 text-left text-[11px] font-medium text-foreground">OR-{or}</th>
                {TIMING_TF_VALUES.map((tf) => {
                  const cell = cellAt(or, tf);
                  if (!cell) return <td key={tf} className="p-0.5"><div className="rounded bg-secondary/60 py-2 text-slate-500">—</div></td>;
                  const label = cell.verdict === "OK" && cell.netR !== null
                    ? `${cell.netR >= 0 ? "+" : ""}${cell.netR.toFixed(2)}R`
                    : cell.verdict === "INSUFFICIENT_DATA" ? "insuff." : "unsupp.";
                  const sub = cell.sample !== null ? `n=${cell.sample}` : cell.verdict === "INSUFFICIENT_DATA" ? "n<floor" : "no route";
                  return (
                    <td key={tf} className="p-0.5">
                      <button
                        type="button"
                        onClick={() => openDrawer({
                          title: `Cell OR-${or} × ${tf}m`,
                          subtitle: "Exact configuration & metrics",
                          body: (
                            <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
                              <p>Configuration: instrument {selected.symbol} · selector scope: historical selector required · session profile NSE_EQ v2026.10 · cost set 0.06% RT + 1 tick.</p>
                              <p className="tabular">Sample n={cell.sample ?? "—"} · net expectancy {cell.netR === null ? "—" : `${cell.netR}R`} · win {cell.winRate === null ? "—" : `${cell.winRate}%`} · PF {cell.pf === null ? "—" : cell.pf} · MAE/MFE, false-break rate, buffer/no-chase sensitivity, period/regime/roll stability and holdout results are attached in the proof store for supported cells.</p>
                              <p>Exploratory rank is NOT a frozen CLOCK_TF_FIT. Never copy another instrument&apos;s fit silently.</p>
                            </div>
                          ),
                        })}
                        className={cn("w-full rounded border border-transparent px-1 py-1.5 leading-tight transition-transform hover:scale-[1.02]", cellTone(cell))}
                      >
                        <span className="block font-semibold">{label}</span>
                        <span className="block text-[9.5px] opacity-80">{sub}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-2 rounded border border-border bg-secondary/40 p-2">
        <p className="text-[11px] font-semibold">Matrix verdict: <span className="text-amber-300">{TIMING_VERDICT.state}</span></p>
        <p className="mt-0.5 text-[11.5px] leading-5 text-muted-foreground">{TIMING_VERDICT.note}</p>
      </div>

      {/* per-symbol leaderboard (repo v1.97) */}
      <div className="mt-2 rounded border border-sky-400/25 bg-sky-400/5 p-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-semibold text-sky-200">Per-symbol clock-window leaderboard <span className="ml-1 rounded border border-sky-400/30 bg-sky-400/10 px-1 py-px text-[9.5px]">v1.97 · {TIMING_LEADERBOARD.state}</span></p>
          <span className="ml-auto flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-slate-500">{TIMING_LEADERBOARD.runId}</span>
            <button type="button" disabled title="Export: local-only stub in prototype — no run artifact exists to download"
              className="cursor-not-allowed rounded border border-border bg-secondary px-2 py-0.5 text-[10.5px] text-slate-500">Download CSV (stub)</button>
          </span>
        </div>
        <div className="orb-scroll mt-1.5 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[11px]">
            <caption className="sr-only">ORB timing leaderboard per symbol</caption>
            <thead className="text-[10px] uppercase text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 pr-2 font-medium">Symbol</th>
                <th scope="col" className="py-1 pr-2 font-medium">Verdict</th>
                <th scope="col" className="py-1 pr-2 font-medium">Best window pair</th>
                <th scope="col" className="py-1 pr-2 font-medium">Composite</th>
                <th scope="col" className="py-1 pr-2 font-medium">Spread</th>
                <th scope="col" className="py-1 font-medium">Days</th>
              </tr>
            </thead>
            <tbody>
              {TIMING_LEADERBOARD.entries.map((e) => (
                <tr key={e.symbol} className="border-t border-border/40">
                  <td className="py-1 pr-2 font-semibold">{e.symbol}</td>
                  <td className="py-1 pr-2">
                    <span className={cn("rounded border px-1 py-px text-[9.5px] font-semibold",
                      e.verdict === "OK" ? tone.pos : tone.warn)}>{e.verdict}</span>
                  </td>
                  <td className="py-1 pr-2 font-mono">{e.bestWindow ? `${e.bestWindow[0]}–${e.bestWindow[1]}` : <Val value={null} reason="verdict is not OK" />}</td>
                  <td className="tabular py-1 pr-2">{e.topCompositeScore?.toFixed(2) ?? "—"}</td>
                  <td className="tabular py-1 pr-2">{e.compositeSpread?.toFixed(2) ?? "—"}</td>
                  <td className="tabular py-1">{e.sessionDays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-[10.5px] leading-4 text-slate-500">
          Window wins: {Object.entries(TIMING_LEADERBOARD.windowWinCounts).map(([w, n]) => `${w}→${n}`).join(" · ")}. Default windows {TIMING_LEADERBOARD.defaultWindows.join(" / ")}. {TIMING_LEADERBOARD.note}
        </p>
      </div>


      <div className="mt-2">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Legacy timing profiles (kept separate — never merged into the advanced matrix)</p>
        <ul className="space-y-0.5 text-[11.5px] text-muted-foreground">
          {TIMING_VERDICT.legacy.map((l) => (
            <li key={l.name}>• <b className="text-foreground">{l.name}:</b> {l.detail}</li>
          ))}
        </ul>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <button type="button" aria-pressed={frozenView} onClick={() => setFrozenView((v) => !v)}
          className={cn("rounded border px-2 py-1 text-[11px]", frozenView ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-border bg-secondary text-muted-foreground hover:bg-accent")}>
          {frozenView ? "Showing frozen CLOCK_TF_FIT view" : "Show frozen CLOCK_TF_FIT view"}
        </button>
        <span className="text-[10.5px] text-slate-500">{frozenView ? "No frozen fit exists for the selected instrument — empty result stays empty." : "Exploratory rank shown by default."}</span>
      </div>
    </Panel>
  );
}

/* ================= variants + rules ================= */
function VariantLibrary() {
  const { openDrawer } = useWorkbench();
  const [ruleQ, setRuleQ] = useState("");
  const [fam, setFam] = useState<string>("ALL");
  const families = useMemo(() => ["ALL", ...Array.from(new Set(RULES.map((r) => r.family)))], []);
  const rules = RULES.filter((r) => (fam === "ALL" || r.family === fam) && (r.condition + r.threshold).toLowerCase().includes(ruleQ.toLowerCase()));

  const dispTone = (d: string) =>
    d === "ARCHIVED" ? tone.neutral : d === "RESEARCH_CANDIDATE" ? tone.info
    : d === "CONFLICT_NEEDS_PROOF" ? tone.warn : "text-red-300 border-red-400/30 bg-red-400/10";

  return (
    <>
      <div className="contents">
      <Panel
        title="Adaptive ORB — 18 named assessments"
        subtitle="Assessment catalogue, not 18 approved strategies. Name · meaning · state · missing inputs · paper eligibility."
        axes={<Axes impl="PARTIAL" data="DEGRADED" proof="RESEARCH_CANDIDATE" />}
      >
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded border border-amber-400/30 bg-amber-400/5 px-2 py-1.5">
          <span className="rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-px text-[10px] font-semibold text-amber-200">MODE: {ADAPTIVE_ORB_MODE.label}</span>
          <p className="min-w-0 flex-1 text-[11px] leading-4 text-amber-200/90">{ADAPTIVE_ORB_MODE.note}</p>
        </div>
        <div className="mb-2 rounded border border-border bg-secondary/30 p-2">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Six setup templates — investigation paths, not strategies
          </p>
          <div className="flex flex-wrap gap-1">
            {SETUP_TEMPLATES.map((tpl) => (
              <span key={tpl.id} title={tpl.plain}
                className="rounded border border-sky-400/30 bg-sky-400/10 px-1.5 py-px font-mono text-[10px] text-sky-200">
                {tpl.id}
              </span>
            ))}
          </div>
          <p className="mt-1 text-[10.5px] leading-4 text-slate-400">
            {SETUP_TEMPLATES.map((t) => `${t.id} = ${t.plain}`).join(" · ")}.
            The 18 assessments describe <b>situations</b>; these six templates describe the supported ways to <b>investigate/form a candidate</b> — two different things, never one undifferentiated list of approved strategies.
          </p>
          <p className="mt-1 text-[10.5px] leading-4 text-amber-200/80">
            Adaptive policy (fixed): {ADAPTIVE_POLICY.reEntry} {ADAPTIVE_POLICY.note}
          </p>
        </div>
        <div className="orb-scroll max-h-[300px] overflow-y-auto pr-1">
          <table className="w-full text-left text-[11px]">
            <caption className="sr-only">Variant registry</caption>
            <thead className="sticky top-0 bg-card text-[10px] uppercase text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 pr-2 font-medium">ID</th>
                <th scope="col" className="py-1 pr-2 font-medium">Assessment</th>
                <th scope="col" className="py-1 pr-2 font-medium">Meaning</th>
                <th scope="col" className="py-1 pr-2 font-medium">Missing inputs</th>
                <th scope="col" className="py-1 font-medium">Statuses · paper</th>
              </tr>
            </thead>
            <tbody>
              {VARIANTS.map((v) => (
                <tr key={v.id} className="border-t border-border/40 align-top">
                  <td className="py-1 pr-2 font-mono">{v.id}</td>
                  <td className="py-1 pr-2 font-medium">{v.name}</td>
                  <td className="py-1 pr-2 text-muted-foreground">{v.purpose}</td>
                  <td className="py-1 pr-2 text-muted-foreground">
                    {v.missingInputs.length === 0 ? <span className="text-slate-500">none outstanding</span> : v.missingInputs.join("; ")}
                  </td>
                  <td className="py-1">
                    <Axes impl={v.impl} data={v.data} proof={v.proof} />
                    <div className="mt-0.5">
                      {v.paperEligible ? (
                        <span className="text-[10.5px] font-semibold text-emerald-300" title="Verified wiring + promoted proof + available data">paper: ELIGIBLE</span>
                      ) : (
                        <span className="text-[10.5px] text-slate-400" title={v.paperBlockReason}>paper: not eligible — {v.paperBlockReason}</span>
                      )}
                      {v.proof === "PROOF_ELIGIBLE" ? (
                        <button type="button" onClick={() => openDrawer({
                          title: `Request promotion · ${v.id} ${v.name}`,
                          subtitle: "Fail-closed promotion request — the backend decides, the UI can only ask",
                          body: (
                            <div className="space-y-2 text-[12px] leading-5">
                              <p><b>What promotion requires (repo gates):</b> verified wiring, promoted proof on the exact strategy/settings, completed sample ≥ configured minimum, and governance sign-off. None of these can be granted from this page.</p>
                              <p><b>Current state:</b> proof PROOF_ELIGIBLE, but {v.paperBlockReason}. The request is therefore <b>blocked</b> until the missing inputs close.</p>
                              <p><b>What this button does:</b> records a promotion-review request only. It never activates a rule, never changes a band and never offers a paper ticket.</p>
                            </div>
                          ),
                        })} className="ml-1.5 rounded border border-border bg-secondary px-1.5 py-px text-[10px] text-muted-foreground hover:bg-accent hover:text-foreground">Request promotion</button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note kind="honest">OR-10/20 are timing values, not replacements for missing variants. Afternoon research keeps its own range/statistics and never reuses stale morning levels.</Note>
      </Panel>

      <Panel
        title="Archived decision-rule registry — 50 rows"
        subtitle="Sourced candidates; archived thresholds never silently become active rules."
        axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
        actions={<InspectorButton label="Failure taxonomy" onClick={() => openDrawer({
          title: "Failure taxonomy filters",
          subtitle: "Regime · signal · event · instrument · data/execution-simulation · derivatives · statistical",
          body: (
            <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
              <p>Historical research measures — SKIP_DAY, DELAY_ENTRY, HALF_SIZE, TIGHTEN_TARGET, WIDEN_STOP, FLIP_BIAS, VETO_DIRECTION, ALERT_ONLY — are displayed strictly as research/paper-policy semantics.</p>
              <p>They are never order commands, and the UI exposes no control that could send one.</p>
            </div>
          ),
        })} />}
      >
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <input value={ruleQ} onChange={(e) => setRuleQ(e.target.value)} placeholder="Filter conditions…"
            aria-label="Filter archived rules"
            className="w-40 rounded border border-input bg-secondary px-2 py-1 text-[11px] placeholder:text-slate-500" />
          {families.map((f) => (
            <button key={f} type="button" aria-pressed={fam === f} onClick={() => setFam(f)}
              className={cn("rounded border px-1.5 py-0.5 text-[10px]", fam === f ? "border-sky-400/40 bg-sky-400/10 text-sky-200" : "border-border bg-secondary text-muted-foreground hover:bg-accent")}>
              {f}
            </button>
          ))}
          <span className="ml-auto text-[10.5px] text-slate-500">{rules.length} / {RULES.length} rows</span>
        </div>
        <div className="orb-scroll max-h-[300px] overflow-y-auto pr-1">
          <table className="w-full text-left text-[11px]">
            <caption className="sr-only">Archived decision rule candidates</caption>
            <thead className="sticky top-0 bg-card text-[10px] uppercase text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 pr-2 font-medium">#</th>
                <th scope="col" className="py-1 pr-2 font-medium">Condition</th>
                <th scope="col" className="py-1 pr-2 font-medium">Threshold</th>
                <th scope="col" className="py-1 pr-2 font-medium">Feed</th>
                <th scope="col" className="py-1 font-medium">Disposition</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-t border-border/40 align-top">
                  <td className="py-1 pr-2 text-slate-500">{r.id}</td>
                  <td className="py-1 pr-2 font-medium">{r.condition}<span className="block text-[10px] text-slate-500">{r.family}</span></td>
                  <td className="tabular py-1 pr-2 font-mono text-muted-foreground">{r.threshold}</td>
                  <td className="py-1 pr-2 text-muted-foreground">{r.requiredFeed}</td>
                  <td className="py-1"><span className={cn("rounded border px-1 py-px text-[9.5px]", dispTone(r.disposition))}>{r.disposition}</span><span className="mt-0.5 block text-[9.5px] text-slate-500">{r.proof}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      </div>

      <Panel
        title="Saved runs, export & failed ideas"
        subtitle="Reopen or export a particular run; negative findings are kept with their exact sample/settings."
        axes={<Axes impl="VERIFIED_WIRED" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
      >
        <div className="orb-scroll max-h-[240px] overflow-y-auto pr-1">
          <table className="w-full text-left text-[11px]">
            <caption className="sr-only">Saved research runs</caption>
            <thead className="sticky top-0 bg-card text-[10px] uppercase text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 pr-2 font-medium">Run</th>
                <th scope="col" className="py-1 pr-2 font-medium">Scope</th>
                <th scope="col" className="py-1 pr-2 font-medium">Dates</th>
                <th scope="col" className="py-1 pr-2 font-medium">Status</th>
                <th scope="col" className="py-1 font-medium">After-cost net</th>
              </tr>
            </thead>
            <tbody>
              {SAVED_RUNS.map((r) => (
                <tr key={r.id} className="border-t border-border/40 align-top">
                  <td className="py-1 pr-2 font-mono">
                    {r.id}
                    <button type="button" onClick={() => openDrawer({
                      title: `Run receipt · ${r.id}`,
                      subtitle: "Settings, sample and export path",
                      body: (
                        <div className="space-y-2 text-[12px] leading-5">
                          <p><b>Scope:</b> {r.scope} · window {r.window}</p>
                          <p><b>Dates:</b> {r.dates}</p>
                          <p><b>Status:</b> {r.status} — {r.note}</p>
                          <p><b>Export:</b> <span className="font-mono text-[11px]">{r.exportPath}</span> (backend v1.97 CSV export; the prototype shows the receipt — no file is fetched)</p>
                        </div>
                      ),
                    })} className="mt-0.5 block rounded border border-border bg-secondary px-1.5 py-px text-[10px] text-muted-foreground hover:bg-accent hover:text-foreground">receipt</button>
                  </td>
                  <td className="py-1 pr-2">{r.scope}<span className="block text-[10px] text-slate-500">window {r.window}</span></td>
                  <td className="py-1 pr-2 font-mono text-muted-foreground">{r.dates}</td>
                  <td className="py-1 pr-2">
                    <span className={cn("rounded border px-1 py-px text-[9.5px]",
                      r.status === "COMPLETED" ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                      : r.status === "PARTIAL" ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
                      : "border-red-400/30 bg-red-400/10 text-red-300")}>{r.status}</span>
                  </td>
                  <td className="tabular py-1 font-mono">
                    {r.netR === null ? <Val value={null} reason="insufficient completed outcomes" /> : `${r.netR.toFixed(2)}R`}
                    <span className="block text-[9.5px] text-slate-500">{r.note}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note kind="warn">"Best result" does not mean "profitable" — a run can rank first and still lose after costs. Failed and partial runs are kept, never deleted, so the same idea is not blindly re-tested.</Note>
      </Panel>
    </>
  );
}

/* ================= playbook & parameters (BUILD-7/10) ================= */
export function PlaybookPanel({ selected }: { selected: Candidate }) {
  const { openDrawer } = useWorkbench();
  const active = selected.playbook;
  return (
    <Panel
      title="Frozen playbook & parameters"
      subtitle="Which pre-proven recipe applies, and how it becomes invalid."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="PROMOTED" />}
      actions={<InspectorButton label="Lifecycle" onClick={() => openDrawer({
        title: "Playbook lifecycle",
        subtitle: "research → challenger → proof-eligible → promoted → active → degraded → retired/invalidated",
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p>No one-click promotion exists from a good-looking backtest; promotion requires the proof pipeline. A what-if edit creates an explicitly isolated research draft — never an active decision.</p>
            <p>Metric universes: PRE_E3_FIX and POST_E3_FIX rows are shown separately; incompatible results are never combined.</p>
            <p>Partial-at-1R, breakeven/trailing and loss-budget ideas remain proof-bound simulation candidates.</p>
          </div>
        ),
      })} />}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded border border-border bg-secondary/40 p-2 text-[11.5px]">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Global active playbook</p>
          <p className="mt-1 font-semibold">{PLAYBOOK.id} <span className="font-mono text-muted-foreground">{PLAYBOOK.version}</span></p>
          <p className="mt-0.5 text-muted-foreground">{PLAYBOOK.scope}</p>
          <p className="mt-1 text-muted-foreground"><b className="text-foreground">Favorable:</b> {PLAYBOOK.favorable}</p>
          <p className="text-muted-foreground"><b className="text-foreground">Hostile:</b> {PLAYBOOK.hostile}</p>
          <p className="mt-1 text-muted-foreground"><b className="text-foreground">Selector dependency:</b> {PLAYBOOK.selectorDependency}</p>
          <p className="text-muted-foreground"><b className="text-foreground">Timing fit:</b> {PLAYBOOK.timingFit}</p>
          <p className="text-muted-foreground"><b className="text-foreground">Proof hashes:</b> <span className="font-mono text-[10.5px]">{PLAYBOOK.proofHashes}</span></p>
          <p className="text-muted-foreground"><b className="text-foreground">Drift:</b> {PLAYBOOK.drift}</p>
        </div>
        <div className={cn("rounded border p-2 text-[11.5px]", active.status.includes("ACTIVE") ? "border-emerald-400/30 bg-emerald-400/5" : "border-amber-400/30 bg-amber-400/5")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Applies to {selected.symbol}</p>
          <p className="mt-1 font-semibold">{active.id ?? "No frozen playbook"} {active.version ? <span className="font-mono text-muted-foreground">{active.version}</span> : null}</p>
          <p className="mt-0.5">Status: <b>{active.status}</b></p>
          <p className="mt-0.5 text-muted-foreground">{active.note}</p>
          <p className="mt-1 text-[10.5px] text-slate-500">No manual slider can mutate an active frozen playbook; what-if creates an isolated research draft.</p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        <dl>
          {PLAYBOOK.params.slice(0, 8).map((p) => <KV key={p.k} k={p.k} v={p.v} />)}
        </dl>
        <dl>
          {PLAYBOOK.params.slice(8).map((p) => <KV key={p.k} k={p.k} v={p.v} />)}
        </dl>
      </div>
      <Note kind="honest">Metric universe: {PLAYBOOK.metricsUniverse}. All risk numbers here are simulation-only hints — research/paper semantics, never order instructions.</Note>
    </Panel>
  );
}

/* ================= proof (BUILD-8) ================= */
export function ProofPanel() {
  const { openDrawer } = useWorkbench();
  const maxR = Math.max(...PROOF.folds.map((f) => f.netR));
  return (
    <Panel
      title="Discovery & proof"
      subtitle="Did the result survive tests — not merely look good historically?"
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="PROOF_ELIGIBLE" />}
      actions={<InspectorButton label="Inspect trades / folds" onClick={() => openDrawer({
        title: "Proof detail views",
        subtitle: "inspect-trades · inspect-folds · compare-configurations · export-results",
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p>Folds are chronological: train → validation → walk-forward → untouched holdout. Costs, selector reconstruction, dataset/profile/code versions, independent session/trade counts, censored outcomes and concentration risk are attached to each fold.</p>
            <p>Equity/drawdown charts carry labelled units, period and gross/net distinction. No fabricated smooth equity curve is drawn; empty results remain empty; synthetic or historical data stays labelled.</p>
            <p>Differentiate Discover, Prove, Playbook, Decide and Paper — the frontend displaying a number never validates statistical proof.</p>
          </div>
        ),
      })} />}
    >
      <div className="grid gap-2 sm:grid-cols-4">
        {PROOF.folds.map((f) => (
          <div key={f.name} className="rounded border border-border bg-secondary/40 p-2">
            <p className="text-[11px] font-semibold">{f.name}</p>
            <p className="text-[10px] text-muted-foreground">{f.period}</p>
            <p className="tabular mt-1 text-[16px] font-bold text-emerald-300">{f.netR >= 0 ? "+" : ""}{f.netR.toFixed(2)}R</p>
            <div className="mt-1 h-1.5 rounded bg-secondary">
              <div className="h-1.5 rounded bg-emerald-400/60" style={{ width: `${(f.netR / maxR) * 100}%` }} />
            </div>
            <p className="tabular mt-1 text-[10px] text-muted-foreground">n={f.trades} trades · net of costs</p>
          </div>
        ))}
      </div>
      <dl className="mt-2">
        <KV k="Registered search size" v={`${PROOF.searchSize.toLocaleString()} configs`} note={PROOF.multipleTesting} />
        <KV k="Concentration" v={PROOF.concentration} />
        <KV k="Censored outcomes" v={PROOF.censored} />
        <KV k="Versions" v={PROOF.versions} mono />
      </dl>
      <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Baseline-vs-feature ablations (negative results retained)</p>
      <ul className="mt-1 space-y-1">
        {PROOF.ablations.map((a) => (
          <li key={a.feature} className="flex flex-wrap items-baseline gap-2 rounded border border-border bg-secondary/30 px-2 py-1 text-[11.5px]">
            <b>{a.feature}</b>
            <span className="tabular text-muted-foreground">{a.delta}</span>
            <span className="ml-auto text-[10.5px] text-slate-400">{a.verdict}</span>
          </li>
        ))}
      </ul>
      <Note kind="honest">Lane: {PROOF.lane}. Historical gap/CPR NO-GO results are never rewritten into &quot;narrow CPR guarantees expansion&quot;.</Note>
    </Panel>
  );
}

/* ================= analogs (BUILD-9) ================= */
function AnalogsPanel() {
  return (
    <Panel
      title="Historical analogs & memory"
      subtitle="Genuinely comparable situations — failures included."
      axes={<Axes impl="PARTIAL" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
    >
      <div className="mb-2 flex flex-wrap gap-2 text-[11px]">
        <span className="rounded border border-border bg-secondary/40 px-2 py-0.5">raw neighbors: <b className="tabular">{ANALOGS.rawNeighbors}</b></span>
        <span className="rounded border border-border bg-secondary/40 px-2 py-0.5">independent episodes: <b className="tabular">{ANALOGS.independentEpisodes}</b></span>
        <span className="rounded border border-border bg-secondary/40 px-2 py-0.5">corpus cutoff: <b className="font-mono">{ANALOGS.corpusCutoff}</b></span>
        <span className="rounded border border-amber-400/30 bg-amber-400/5 px-2 py-0.5 text-amber-200">sparse — treat as context only</span>
      </div>
      <div className="orb-scroll overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-[11px]">
          <caption className="sr-only">Comparable historical cases</caption>
          <thead className="text-[10px] uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-2 font-medium">Date / inst</th>
              <th scope="col" className="py-1 pr-2 font-medium">Context</th>
              <th scope="col" className="py-1 pr-2 font-medium">Match / mismatch</th>
              <th scope="col" className="py-1 pr-2 font-medium">Similarity</th>
              <th scope="col" className="py-1 pr-2 font-medium">Outcome</th>
            </tr>
          </thead>
          <tbody>
            {ANALOGS.cases.map((cs) => (
              <tr key={cs.date} className="border-t border-border/40 align-top">
                <td className="py-1 pr-2"><b>{cs.date}</b><span className="block text-slate-500">{cs.inst}</span></td>
                <td className="py-1 pr-2 text-muted-foreground">{cs.context}<span className="block text-[10px] text-slate-500">regime: {cs.regime}</span></td>
                <td className="py-1 pr-2 text-muted-foreground"><span className="text-emerald-300">+ {cs.match}</span><br /><span className="text-red-300">− {cs.mismatch}</span></td>
                <td className="tabular py-1 pr-2 font-mono">{cs.sim.toFixed(2)}<span className="block text-[9.5px] text-slate-500">not a probability</span></td>
                <td className="py-1 font-medium">{cs.outcome}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note kind="honest">{ANALOGS.note} Clicking a case would open synchronized historical replay or a clearly labelled preview.</Note>
    </Panel>
  );
}

/* ================= advisors + ML (BUILD-12) ================= */
function AdvisorsMlPanel() {
  const stTone = (s: string) =>
    s === "MOCK" ? tone.warn : s === "NOT_RUN" || s === "UNAVAILABLE" || s === "NOT_REGISTERED" ? tone.neutral : tone.info;
  return (
    <div className="contents">
      <Panel
        title="Advisors (review evidence)"
        subtitle="Source-identified review — mock outputs never look like real independent votes."
        axes={<Axes impl="PARTIAL" data="DEGRADED" proof="INFORMATIONAL_UNPROVEN" />}
      >
        <ul className="space-y-1.5">
          {ADVISORS.map((a) => (
            <li key={a.name} className="rounded border border-border bg-secondary/30 px-2 py-1.5 text-[11.5px]">
              <div className="flex items-center justify-between gap-2">
                <b>{a.name}</b>
                <span className={cn("rounded border px-1.5 py-px text-[10px] font-semibold", stTone(a.status))}>{a.status}</span>
              </div>
              <p className="mt-0.5 text-muted-foreground">{a.note}</p>
            </li>
          ))}
        </ul>
        <Note kind="honest">No provider requests and no credentials exist in this prototype. Agreement/disagreement display requires real model/input identity and timestamps.</Note>
      </Panel>

      <Panel
        title="Optional calibrated ML"
        subtitle="Named event/horizon probability with governance state — no header confidence gauge, by design."
        axes={<Axes impl="PARTIAL" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
      >
        <div className="rounded border border-border bg-secondary/40 p-2 text-[11.5px]">
          <p className="font-semibold">{ML_PANEL.model} <span className="font-mono text-muted-foreground">{ML_PANEL.version}</span>
            <span className={cn("ml-2 rounded border px-1.5 py-px text-[10px]", ML_PANEL.promoted ? tone.pos : tone.neutral)}>
              {ML_PANEL.promoted ? "PROMOTED" : "NOT PROMOTED"}
            </span>
          </p>
          <p className="mt-0.5 text-muted-foreground">{ML_PANEL.target}</p>
        </div>
        <dl className="mt-2">
          <KV k="Brier (test)" v={<span className="tabular">{ML_PANEL.brier}</span>} note={`baseline ${ML_PANEL.baselineBrier} — improvement is thin, hence challenger`} />
          <KV k="Log loss" v={<span className="tabular">{ML_PANEL.logLoss}</span>} />
          <KV k="Support" v={<span className="tabular">{ML_PANEL.support.toLocaleString()} outcomes</span>} />
          <KV k="Ranges" v={`train ${ML_PANEL.ranges.train} · calib ${ML_PANEL.ranges.calib} · test ${ML_PANEL.ranges.test}`} />
          <KV k="Calibration" v={ML_PANEL.calibration} />
          <KV k="Drift watch" v={ML_PANEL.drift} />
          <KV k="OOD guard" v={ML_PANEL.ood} />
        </dl>
        <Note kind="honest">{ML_PANEL.verdict}. &quot;Model not promoted&quot; and &quot;rejected: no incremental value&quot; are legitimate, first-class states.</Note>
      </Panel>
    </div>
  );
}

/* ================= Kronos + Twin + indicator reliability (repo parity) ================= */
function KronosPanel({ selected }: { selected: Candidate }) {
  const k = KRONOS[selected.id];
  if (!k) return <Panel title="Kronos forecast engine" hint={<span className="unavailable">Unavailable</span>}>
    <p className="text-sm text-muted-foreground">No sample data for {selected.symbol}. No result is available for this topic.</p>
  </Panel>;
  return (
    <Panel
      title="Kronos forecast engine"
      subtitle="Research-only forecast prior — receives point-in-time candle context, cannot execute orders, override no-trade, or override risk."
      axes={<Axes impl="PARTIAL" data={k.serviceStatus === "RESERVED" ? "UNAVAILABLE" : "DEGRADED"} proof="INFORMATIONAL_UNPROVEN" />}
      actions={<span className="rounded border border-border bg-secondary px-1.5 py-px text-[10px] font-semibold text-muted-foreground">{k.serviceStatus}</span>}
    >
      <dl>
        <KV k="Mode / model" v={`${k.mode} · ${k.modelName ?? "—"}`} />
        <KV k="Input guard" v={
          <span>
            <span className={k.inputValidation.passed ? "text-emerald-300" : "text-red-300"}>{k.inputValidation.passed ? "PASS" : "BLOCKED"}</span>
            <span className="ml-2 text-muted-foreground">candles {k.inputValidation.candleCount} · future-candle rejected: {String(k.inputValidation.futureCandleRejected)} · granularity mismatch rejected: {String(k.inputValidation.granularityMismatchRejected)}</span>
          </span>
        } />
        {k.inputValidation.blockers.length > 0 && (
          <KV k="Guard blockers" v={k.inputValidation.blockers.join("; ")} />
        )}
        <KV k="Sampled forecast path" v={k.sampledPath
          ? <span className="tabular">{k.sampledPath.trend} · return {k.sampledPath.expectedReturnPct}% · move {k.sampledPath.expectedMoveAtr} ATR</span>
          : <Val value={null} reason="no forecast consumed" />} />
        <KV k="Uncertainty" v={k.uncertainty.score === null
          ? <Val value={null} reason="not computed" />
          : <span className="tabular">{Math.round(k.uncertainty.score * 100)}% · {k.uncertainty.discardedForHighUncertainty
            ? <span className="text-red-300">DISCARDED for high uncertainty</span>
            : <span className="text-emerald-300">usable</span>}{k.uncertainty.validUntil ? ` · valid until ${k.uncertainty.validUntil}` : ""}</span>} />
        <KV k="Isolation" v={`dependency isolated: ${String(k.isolation.dependencyIsolated)} · heavy ML imports in main API: ${String(k.isolation.heavyMlInMainApi)}`} />
      </dl>
      <Note kind="warn">{k.note}</Note>
    </Panel>
  );
}

function TwinPanel({ selected }: { selected: Candidate }) {
  const t = TWIN[selected.id];
  if (!t) return <Panel title="Twin machine arbiter" hint={<span className="unavailable">Unavailable</span>}>
    <p className="text-sm text-muted-foreground">No sample data for {selected.symbol}. No result is available for this topic.</p>
  </Panel>;
  const agreeTone = t.agreementState === "AGREE" ? tone.pos : t.agreementState === "DISAGREE" ? tone.neg : tone.neutral;
  return (
    <Panel
      title="Twin machine arbiter"
      subtitle="Behavior DNA vs Kronos prior: conflict reduces action to WAIT/NO-TRADE — it never upgrades an unsafe setup."
      axes={<Axes impl="PARTIAL" data="DEGRADED" proof="INFORMATIONAL_UNPROVEN" />}
      actions={<span className={cn("rounded border px-1.5 py-px text-[10px] font-semibold", agreeTone)}>{t.agreementState}</span>}
    >
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        <div className="rounded border border-border bg-secondary/40 px-2 py-1.5">
          <p className="text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">Behavior decision</p>
          <p className="mt-0.5 text-[12px] font-bold">{t.behaviorDecision}</p>
        </div>
        <div className="rounded border border-border bg-secondary/40 px-2 py-1.5">
          <p className="text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">Kronos direction</p>
          <p className="mt-0.5 text-[12px] font-bold">{t.kronosDirection}</p>
        </div>
        <div className="rounded border border-border bg-secondary/40 px-2 py-1.5">
          <p className="text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">Arbiter action</p>
          <p className="mt-0.5 text-[12px] font-bold">{t.arbiterAction.replace("_", "-")}</p>
        </div>
      </div>
      <dl className="mt-2">
        <KV k="Agreement" v={<span className="tabular">{t.agreementScore === null ? <Val value={null} reason="no comparable prior" /> : `${Math.round(t.agreementScore * 100)}%`} · trade allowed: {String(t.tradeAllowed)} · order routing: {t.orderRoutingEnabled ? "enabled" : "disabled"}</span>} />
        <KV k="Conflict / evidence" v={t.conflictReasons.join("; ")} />
        <KV k="Evidence hash" v={<span className="font-mono text-[10.5px]">{t.evidenceHash}{t.twinAgreementHash ? ` · ${t.twinAgreementHash}` : ""}</span>} />
      </dl>
      <Note kind="honest">Agreement is NOT permission. The final band stays D6-owned; the twin comparison is diagnostic context.</Note>
    </Panel>
  );
}

function IndicatorReliabilityPanel() {
  const { openDrawer } = useWorkbench();
  return (
    <Panel
      title="Indicator reliability drilldown v1.83 + result cache"
      subtitle="History source, counted samples, lag weight and reliability multiplier — display-only; it cannot approve trades."
      axes={<Axes impl="CODE_PRESENT_UNVERIFIED" data="AVAILABLE" proof="RESEARCH_CANDIDATE" />}
      actions={<InspectorButton label="Ingest rules" onClick={() => openDrawer({
        title: "Indicator reliability — ingest & completion rules",
        subtitle: "v1.83–v1.85 contract behaviour",
        body: (
          <div className="space-y-2 text-[12px] leading-5 text-muted-foreground">
            <p><b className="text-foreground">Ingest current signals</b> stores the current closed-candle indicator signals as PENDING history rows; they never count toward reliability until a later completed outcome label exists.</p>
            <p><b className="text-foreground">Pending outcome completion (v1.85)</b> completes pending rows only from explicitly supplied future bars — deliberately not a casual trader button.</p>
            <p>Cache actions (save / force recompute / clear one row) can never enable probability or trading, and can never bypass manifest/hash checks.</p>
          </div>
        ),
      })} />}
    >
      <div className="space-y-2">
        {INDICATOR_RELIABILITY.map((r) => (
          <div key={r.indicatorId} className="rounded border border-border bg-secondary/30 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <b className="font-mono text-[12px]">{r.indicatorId}</b>
              {r.fixtureFallback && <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-px text-[9.5px] font-semibold text-amber-200">FIXTURE FALLBACK</span>}
              <span className="ml-auto tabular text-[10.5px] text-muted-foreground">multiplier {r.reliabilityMultiplier}</span>
            </div>
            <p className="tabular mt-1 text-[11.5px] text-muted-foreground">
              source: {r.historySource} · persisted rows {r.persistedRows} · counted samples {r.countedSamples} · pending {r.pendingRows} · lag weight {r.lagWeight}
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {r.latestLabels.map((l, i) => (
                <span key={i} className={cn("rounded border px-1.5 py-px text-[9.5px] font-semibold",
                  l.label === "WIN" ? tone.pos : tone.neg)}>
                  {l.label} · {l.when} · {l.counted ? "counted" : "not counted yet"}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Indicator result cache</p>
      <div className="orb-scroll mt-1 overflow-x-auto">
        <table className="w-full min-w-[460px] text-left text-[11px]">
          <caption className="sr-only">Indicator result cache rows</caption>
          <thead className="text-[10px] uppercase text-muted-foreground">
            <tr><th scope="col" className="py-1 pr-2 font-medium">Symbol</th><th scope="col" className="py-1 pr-2 font-medium">TF</th><th scope="col" className="py-1 pr-2 font-medium">Status</th><th scope="col" className="py-1 pr-2 font-medium">Version</th><th scope="col" className="py-1 pr-2 font-medium">Hash</th><th scope="col" className="py-1 font-medium">Saved</th></tr>
          </thead>
          <tbody>
            {INDICATOR_CACHE.map((row, i) => (
              <tr key={i} className="border-t border-border/40">
                <td className="py-1 pr-2 font-semibold">{row.symbol}</td>
                <td className="py-1 pr-2">{row.timeframe}</td>
                <td className="py-1 pr-2"><span className={cn("rounded border px-1 py-px text-[9.5px] font-semibold",
                  row.status === "FRESH" ? tone.pos : row.status === "STALE" ? tone.warn : tone.neutral)}>{row.status}</span></td>
                <td className="py-1 pr-2 font-mono">{row.artifactVersion}</td>
                <td className="py-1 pr-2 font-mono text-[10px]">{row.hash}</td>
                <td className="py-1 tabular text-muted-foreground">{row.savedAt ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note kind="honest">Buttons from the reference app (Save results / Force recompute / Clear first failed) are intentionally not rendered as working controls here — this prototype makes no backend writes.</Note>
    </Panel>
  );
}

export function ResearchZone({ selected }: { selected: Candidate }) {
  return (
    <div className="topic-grid">
      <TimingLab selected={selected} />
      <VariantLibrary />
      <AnalogsPanel />
      <AdvisorsMlPanel />
      <div className="contents">
        <KronosPanel selected={selected} />
        <TwinPanel selected={selected} />
      </div>
      <IndicatorReliabilityPanel />
    </div>
  );
}
