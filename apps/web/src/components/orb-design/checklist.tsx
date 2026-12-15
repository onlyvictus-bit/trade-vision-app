/**
 * Compact decision-adjacent list for facts still needed before the fixture
 * can be reassessed. The full, source-worded fact remains behind the native
 * disclosure control so the first screen stays scanable.
 */
import type { Candidate } from "./lib/types";

const captions: Record<string,string[]> = {
  alphamot: ["5m close · 10:25", "Relative volume · after 10:15", "Options · stale since 10:14"],
  betastl: ["2 more closes above OR high", "Second-chance playbook"],
  gammapharm: ["Prior close", "Conflicting end-of-day sources", "Confirmed range event"],
  deltacem: ["Recheck after 14:00", "Results-day rule proof"],
  epsilonfmg: ["Close above range high", "Volume & relative volume", "Timing fit"],
  crudeoil: ["Settlement check", "Confirmation candle", "October open interest < 45%"],
  synvolt: ["Timing study · ≥ 240 sessions", "Playbook approval", "Robustness proof"],
};

function PendingIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-amber-300">
      <path d="M8 1.5 15 14H1L8 1.5Z" fill="currentColor" opacity="0.18" />
      <path d="M8 4.5v4.1M8 11.35v.15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8 1.5 15 14H1L8 1.5Z" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180">
      <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Checklist({ c }: { c: Candidate }) {
  const facts = c.d6.criticalMissing;

  return (
    <div className="pending-checks rounded-md bg-secondary/40 px-2.5 py-2">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Pending checks</p>
        <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-px text-[10px] font-medium text-amber-200">
          {facts.length}
        </span>
      </div>
      {facts.length > 0 ? (
        <div className="space-y-1">
          {facts.map((fact, index) => (
            <details key={`${c.id}-${index}`} className="pending-item group rounded border border-border/70 bg-background/20">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-2 py-1.5 text-[11px] marker:hidden hover:bg-accent/50 [&::-webkit-details-marker]:hidden">
                <PendingIcon />
                <span className="pending-label min-w-0 flex-1 truncate font-medium text-foreground">{captions[c.id]?.[index] ?? fact}</span>
                <Chevron />
              </summary>
              <p className="border-t border-border/60 px-2 py-1.5 text-[11px] leading-4 text-muted-foreground">{fact}</p>
            </details>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground">No pending checks in this fixture.</p>
      )}
    </div>
  );
}
