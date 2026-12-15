"use client";
/**
 * ORB Command Center — one coherent workspace (single route /).
 * Top: identity, mode, session, source health, safety, global actions.
 * Decision zone → Context zone → Research zone → Review zone + drawer.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { WorkbenchContext, DrawerPayload } from "./primitives";
import { DecisionZone } from "./decision-zone";
import { ContextZone } from "./context-zone";
import { ResearchZone, PlaybookPanel, ProofPanel } from "./research-zone";
import { ReviewZone, PaperLifecycle, ReplayPanel, ReplayEvidence, SourceHealth } from "./review-zone";
import { CORE_CANDIDATES } from "./lib/candidates";
import { MORE_CANDIDATES } from "./lib/candidates2";
import { HELP_FLOW, WHY_RULES } from "./lib/research";
import { KNOWN_DISAGREEMENTS, DOC_GUIDE } from "./lib/parity";
import type { Candidate, AuditApproval } from "./lib/types";
import { clockOf } from "./lib/candles";
import { cn } from "./lib/utils";

const CANDIDATES: Candidate[] = [...CORE_CANDIDATES, ...MORE_CANDIDATES];

const NAV = [
  { id: "decision", label: "Decision" },
  { id: "verify", label: "Verify" },
  { id: "context", label: "Context" },
  { id: "paper", label: "Paper" },
  { id: "research", label: "Research" },
  { id: "review", label: "Review" },
];

function Drawer({ payload, onClose }: { payload: DrawerPayload | null; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (payload) {
      lastFocus.current = document.activeElement as HTMLElement;
      closeRef.current?.focus();
      const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    lastFocus.current?.focus?.();
  }, [payload, onClose]);

  if (!payload) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={payload.title}>
      <button type="button" aria-label="Close inspector" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default bg-black/50" />
      <aside className="orb-scroll absolute right-0 top-0 flex h-full w-full max-w-[520px] flex-col overflow-y-auto border-l border-border bg-popover shadow-2xl">
        <header className="sticky top-0 flex items-start justify-between gap-3 border-b border-border bg-popover px-4 py-3">
          <div>
            <h2 className="text-[14px] font-semibold">{payload.title}</h2>
            {payload.subtitle ? <p className="mt-0.5 text-[11px] text-muted-foreground">{payload.subtitle}</p> : null}
          </div>
          <button ref={closeRef} type="button" onClick={onClose}
            className="rounded border border-border bg-secondary px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent">
            Close (Esc)
          </button>
        </header>
        <div className="px-4 py-3">{payload.body}</div>
      </aside>
    </div>
  );
}

export function Workbench() {
  const [selectedId, setSelectedId] = useState("alphamot");
  const [drawer, setDrawer] = useState<DrawerPayload | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const selected = CANDIDATES.find((c) => c.id === selectedId) ?? CANDIDATES[0];

  const [actions,setActions]=useState<Record<string,AuditApproval>>({});
  const [ticketRequest,setTicketRequest]=useState<{id:string}|null>(null);
  const [expanded,setExpanded]=useState(false);
  const reveal = useCallback((id:string)=>{
    const el=document.getElementById(id || "decision");
    if(!el || !el.closest("main"))return;
    for(let p:HTMLElement|null=el;p;p=p.parentElement) if(p instanceof HTMLDetailsElement)p.open=true;
    if(el.classList.contains("zone") && id!=="decision"){
      const first=el.querySelector<HTMLDetailsElement>(".desk-panel");
      if(first) first.open=true;
    }
    requestAnimationFrame(()=>{
      el.scrollIntoView({block:"start"});
      (el.querySelector<HTMLElement>(":scope > summary")??el).focus({preventScroll:true});
    });
  },[]);
  useEffect(()=>{
    const visit=()=>reveal(location.hash.slice(1));
    if(location.hash)visit();
    window.addEventListener("hashchange",visit);
    return ()=>window.removeEventListener("hashchange",visit);
  },[reveal]);
  const jump=(id:string)=>{
    if(!expanded)setToolsOpen(false);
    if(location.hash==="#"+id)reveal(id);
    else location.hash=id;
  };
  const showTicket=(id:string)=>{setTicketRequest({id});jump("records");};
  const openAll=()=>document.querySelectorAll<HTMLDetailsElement>("main details").forEach(el=>el.open=true);
  useEffect(()=>{if(expanded)openAll()},[selectedId,expanded]);
  const fold=(all:boolean)=>{
    document.body.dataset.view=all?"all":"focus";
    setExpanded(all);setToolsOpen(all);
    if(all){openAll();requestAnimationFrame(()=>window.scrollTo(0,0));}
    else{
      document.querySelectorAll<HTMLDetailsElement>("main details").forEach(el=>{
        el.open=el.id==="chart" || (el.id==="shortlist" && window.innerWidth>=1100);
      });
      if(location.hash!=="#decision")location.hash="decision";
      requestAnimationFrame(()=>window.scrollTo(0,0));
    }
  };
  const openDrawer = useCallback((p: DrawerPayload) => setDrawer(p), []);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  const helpDrawer = useCallback(() => setDrawer({
    title: "Understand ORB — Help",
    subtitle: "How the system works · what is built vs pending · why rules exist · recorded disagreements · where each answer lives",
    body: (
      <div className="space-y-4 text-[12px] leading-5">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">How ORB works (docs/ORB_SIMPLE_FLOW.md)</p>
          <ol className="space-y-1">
            {HELP_FLOW.map((b) => (
              <li key={b.n} className="flex items-baseline gap-2">
                <span className="font-mono text-[10.5px] text-slate-500">{b.n}.</span>
                <span><b>{b.box}:</b> {b.plain} —{" "}
                  <span className={b.status === "BUILT" ? "text-emerald-300" : "text-amber-200"}>{b.status === "BUILT" ? "built" : "partial"}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-1 text-[11px] text-muted-foreground">In one line: data → range → setup → proof &amp; checks → decision → human confirmation → paper record → outcome.</p>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Why a rule exists</p>
          <ul className="space-y-1">
            {WHY_RULES.map((r) => (
              <li key={r.rule}><b>{r.rule}</b> — {r.why}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Known disagreements (recorded, not hidden)</p>
          <ul className="space-y-1">
            {KNOWN_DISAGREEMENTS.map((d) => (
              <li key={d.id}><b>{d.topic}:</b> {d.sides} <span className="text-slate-500">({d.where})</span></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Related documents — where each answer lives</p>
          <ul className="space-y-1">
            {DOC_GUIDE.map((g) => (
              <li key={g.doc}><span className="font-mono text-[11px]">{g.doc}</span> — {g.answers}</li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-muted-foreground">What is built vs pending per stage: Review zone → 15-stage capability explorer, capability manifest and parity map.</p>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Document registry status (project audit snapshot)</p>
          <ul className="space-y-1">
            <li>68/68 registered original documents verified (byte-length + SHA-256); the frozen original appendix is intact.</li>
            <li className="text-amber-200">Known issue: the current document verifier FAILS — the registered hash of FILE_DOCUMENT_INDEX.md is stale after the overview link change.</li>
            <li className="text-amber-200">23 newer Markdown files are not yet registered in the declared source/publication sets — deliberate accounting is pending.</li>
            <li>The Trading Desk plan is local-only (not yet published to GitHub or registered as a shared searchable record) — find-everything-from-one-place does not cover it yet.</li>
          </ul>
        </div>
      </div>
    ),
  }), []);

  return (
    <WorkbenchContext.Provider value={{ openDrawer, closeDrawer, actions,setActions,jump,showTicket }}>
      <div className={cn("flex min-h-screen flex-col", compact && "density-compact")}>
        <header className={expanded?"mast expanded":"mast"}>
          <div className="frame">
            <div className="brand">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" stroke="currentColor" strokeWidth="1.6">
                <path d="M5 8v15m8-20v17m8-18v13"/><path strokeWidth="4" d="M5 11v8m8-13v10m8-11v6"/>
              </svg>
              <span>Trade Vision</span><span className="product">ORB Command Center</span>
            </div>
            <nav aria-label="Page sections">{NAV.map(n =>
              <a key={n.id} href={"#"+n.id} onClick={e=>{e.preventDefault();jump(n.id)}}>{n.label}</a>)}</nav>
            <div className="controls">
              <span className="demo">DEMO · No orders</span>
              <button onClick={helpDrawer} aria-label="Help" title="Understand ORB" className="help">?</button>
              <button className="more" aria-expanded={toolsOpen} aria-controls="tools" onClick={()=>setToolsOpen(!toolsOpen)}>Tools <span className="fold-icon" aria-hidden="true"/></button>
            </div>
          </div>
          <div id="tools" hidden={!toolsOpen}>
            <div role="note" className="px-3 pt-2 text-[11px] text-amber-200">DEMO MODE — deterministic synthetic fixtures · example-only values · no live feed, no broker connectivity · research only</div>
          <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2">
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-bold tracking-tight">Trade Vision</span>
              <span className="text-[13px] text-muted-foreground">/ ORB Command Center</span>
            </div>
            <span className="rounded border border-sky-400/40 bg-sky-400/10 px-2 py-0.5 text-[11.5px] font-semibold text-sky-200">
              {selected.symbol} · {selected.venue}{selected.kind === "COMMODITY_FUT" ? ` · ${selected.identity.contract}` : ""}
            </span>
            <span className="tabular text-[11px] text-muted-foreground">
              Session 2026-10-23 ({selected.identity.timezone.split(" ")[0]}) · decision as-of {selected.d6.asOf.split(" ").slice(1).join(" ")} · last closed candle {clockOf(selected.scenario.sessionOpenClock, selected.scenario.decisionMinute - 1)}
            </span>
            <span className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-200">MODE: DEMO</span>
            <span className="rounded border border-emerald-400/30 bg-emerald-400/5 px-1.5 py-0.5 text-[10.5px] text-emerald-200">source freshness 18s (candles)</span>
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => {setToolsOpen(false); helpDrawer()}}
                className="rounded border border-sky-400/40 bg-sky-400/10 px-2 py-1 text-[11px] text-sky-200 hover:bg-sky-400/20"
                title="How ORB works, why rules exist, known disagreements, document guide">
                Help · Understand ORB
              </button>
              <button type="button" className="rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent"
                title="Local-only: re-renders fixture receipts (no network in prototype)">
                Refresh (local)
              </button>
              <button onClick={() => jump("replay")} className="rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent">Open replay</button>
              <button onClick={() => jump("timing")} className="rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent">Timing research</button>
              <button type="button" disabled title="Export: local-only stub in prototype — no private data leaves the page"
                className="cursor-not-allowed rounded border border-border bg-secondary px-2 py-1 text-[11px] text-slate-500">
                Export receipt (stub)
              </button>
              <button type="button" aria-pressed={compact} onClick={() => setCompact((v) => !v)}
                className="rounded border border-border bg-secondary px-2 py-1 text-[11px] hover:bg-accent" title="Density: comfortable / compact">
                {compact ? "Compact" : "Comfortable"}
              </button>
            </div>
          </div>
          {/* safety strip */}
          <div className="border-t border-border/60 bg-secondary/40 px-3 py-1">
            <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-muted-foreground">
              <span className="font-semibold text-foreground">Research only — live orders blocked</span>
              <span className="font-mono">research_only = true</span>
              <span className="font-mono">trade_allowed = false</span>
              <span className="font-mono">order_routing_enabled = false</span>
              <span className="font-mono">live_trading_blocked = true</span>
              <span className="font-mono">human_approval_required = true</span>
              <span>D6 owns final guidance · vocabulary WAIT / WATCH / PAPER-CANDIDATE · no Buy/Sell/Execute controls exist</span>
            </div>
          </div>
          </div>
        </header>
        <main className="frame">
          <section aria-label="Decision" id="decision" tabIndex={-1} className="zone">
            <div className="selector">
              <h1><b>01</b> Decision</h1>
              <select aria-label="Active symbol" value={selected.id} onChange={e=>setSelectedId(e.target.value)}>
                {CANDIDATES.map(c=><option key={c.id} value={c.id}>{c.symbol}</option>)}
              </select>
              <span className="venue">{selected.venue} {selected.identity.contract}</span>
              <span className="time"><span>23 Oct 2026 · </span>{selected.d6.asOf.slice(11,16)} IST</span>
              <div className="fold-actions">
                <a className="graph-link" href="#system-graph" onClick={e=>{e.preventDefault();jump("system-graph")}}>
                  <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" fill="none" aria-hidden="true"><path d="M6 1h4v4H6zM1 11h4v4H1zM11 11h4v4h-4zM8 5v3M3 11V8h10v3"/></svg>
                  System dependency graph
                </a>
                <button onClick={()=>fold(true)} title="Expand all panels">Expand all</button>
                <button onClick={()=>fold(false)} title="Return to the decision and chart">Focus view</button>
              </div>
            </div>
            <div className="data-strip">
              <span>Last closed <b>{clockOf(selected.scenario.sessionOpenClock,selected.scenario.decisionMinute-1)} IST</b></span>
              <span>Candles <b>18s · demo</b></span>
              <span className="quality">{selected.d6.dataQuality}</span>
              <span>Human approval required · Live orders blocked</span>
            </div>
            <DecisionZone candidates={CANDIDATES} selected={selected} onSelect={id=>{setSelectedId(id);jump("decision")}} />
            <div className="topic-grid">
              <SourceHealth />
              <PlaybookPanel selected={selected}/>
              <ProofPanel/>
            </div>
          </section>
          <section aria-label="Context" id="context" tabIndex={-1} className="zone">
            <h2><b>03</b> Context <span>Market &amp; setup</span></h2>
            <ContextZone c={selected} />
          </section>
          <section aria-label="Paper" id="paper" tabIndex={-1} className="zone">
            <h2><b>04</b> Paper <span>Records &amp; replay</span></h2>
            <div className="topic-grid"><PaperLifecycle request={ticketRequest}/><ReplayPanel/><ReplayEvidence/></div>
          </section>
          <section aria-label="Research" id="research" tabIndex={-1} className="zone">
            <h2><b>05</b> Research <span>Timing, rules &amp; evidence</span></h2>
            <ResearchZone selected={selected} />
          </section>
          <section aria-label="Review" id="review" tabIndex={-1} className="zone">
            <h2><b>06</b> Review <span>System &amp; audit</span></h2>
            <ReviewZone />
          </section>
        </main>

        <footer className="mt-auto border-t border-border bg-secondary/30 px-3 py-2">
          <div className="mx-auto flex max-w-[1720px] flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-muted-foreground">
            <span>Prototype — design &amp; interaction model for the ORB Command Center brief (BUILD-0..14, V01–V18, 50 archived rules represented)</span>
            <span className="font-mono">branch m4-d6-orchestration-redesign · ref 29e9e12 (verify current head)</span>
            <span>Implementation statuses UNVERIFIED until wired to the repository · no fabricated GREEN/LOCKED badges</span>
          </div>
        </footer>

        <Drawer payload={drawer} onClose={closeDrawer} />
      </div>
    </WorkbenchContext.Provider>
  );
}
