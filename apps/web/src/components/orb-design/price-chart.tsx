"use client";
/**
 * ORB Command Center — main price/ORB chart (SVG, dependency-free).
 * Draws fixture receipts (OR levels, structure, events, decision time).
 * Derived series (VWAP/Bollinger) are visual-reference geometry computed
 * in the fixture module — never presented as engine-consumed evidence.
 */
import React, { useMemo, useState } from "react";
import type { ChartScenario, ChartEvent } from "./lib/types";
import { clockOf } from "./lib/candles";

const VIEW_W = 960;
const VIEW_H = 470;
const PAD_L = 26;
const PAD_R = 74;
const PRICE_TOP = 14;
const PRICE_H = 330;
const VOL_TOP = 352;
const VOL_H = 86;

export interface OverlayToggles {
  orb: boolean;
  prior: boolean;
  vwap: boolean;
  bollinger: boolean;
  cpr: boolean;
  structure: boolean;
}

export function PriceChart({
  sessionVwap, scenario, openClock, symbol, toggles, selectedEventId, onSelectEvent,
}: {
  sessionVwap?: number;
  scenario: ChartScenario;
  openClock: string;
  symbol: string;
  toggles: OverlayToggles;
  selectedEventId: string | null;
  onSelectEvent: (id: string | null) => void;
}) {
  const { candles, overlays, events, decisionMinute, orEndMinute } = scenario;
  const [hover, setHover] = useState<number | null>(null);

  const geom = useMemo(() => {
    const visible = candles.filter((c) => c.m <= decisionMinute);
    let lo = Math.min(...visible.map((c) => c.l));
    let hi = Math.max(...visible.map((c) => c.h));
    const span = hi - lo || 1;
    const band = 0.22 * span;
    // include overlays only when near the action (avoid squashing scale)
    const near: number[] = [];
    const consider = (v: number | null | undefined) => {
      if (v !== null && v !== undefined && v >= lo - band && v <= hi + band) near.push(v);
    };
    if (toggles.vwap) consider(sessionVwap);
    if (toggles.orb) { consider(overlays.orh); consider(overlays.orl); consider(overlays.orMid); }
    if (toggles.prior) { consider(overlays.pdh); consider(overlays.pdl); consider(overlays.pdc); consider(overlays.settlement); }
    if (toggles.cpr && overlays.cpr) { consider(overlays.cpr.pivot); consider(overlays.cpr.bc); consider(overlays.cpr.tc); }
    if (toggles.structure) overlays.structure.forEach((s) => consider(s.price));
    if (near.length) { lo = Math.min(lo, ...near); hi = Math.max(hi, ...near); }
    const pad = (hi - lo || 1) * 0.05;
    lo -= pad; hi += pad;
    const y = (p: number) => PRICE_TOP + PRICE_H - ((p - lo) / (hi - lo)) * PRICE_H;
    const x = (m: number) => PAD_L + (m / (decisionMinute + 1)) * (VIEW_W - PAD_L - PAD_R);
    const maxVol = Math.max(...visible.map((c) => c.v), 1);
    const vy = (v: number) => VOL_TOP + VOL_H - (v / maxVol) * VOL_H;
    const yPrice = (p: number) => y(p);
    return { visible, lo, hi, y, x, vy, yPrice };
  }, [candles, overlays, toggles, decisionMinute, sessionVwap]);

  const { x, y, vy, lo, hi } = geom;
  const cw = Math.max(((VIEW_W - PAD_L - PAD_R) / (decisionMinute + 1)) * 0.66, 1.5);

  const gridPrices = useMemo(() => {
    const n = 6;
    const out: number[] = [];
    for (let i = 0; i <= n; i++) out.push(lo + ((hi - lo) * i) / n);
    return out;
  }, [lo, hi]);

  const line = (v: number | null, color: string, dash?: string, label?: string, labelSide: "left" | "right" = "right") => {
    if (v === null || v === undefined) return null;
    if (v < lo || v > hi) return null;
    const yy = y(v);
    return (
      <g key={`${label}-${v}`}>
        <line x1={PAD_L} x2={VIEW_W - PAD_R} y1={yy} y2={yy} stroke={color} strokeWidth={1} strokeDasharray={dash} />
        {label ? (
          <text x={labelSide === "right" ? VIEW_W - PAD_R + 4 : PAD_L + 2} y={yy + 3} fontSize={9.5} fill={color}>
            {label}
          </text>
        ) : null}
      </g>
    );
  };

  const seriesPath = (arr: number[] | null): string | undefined => {
    if (!arr) return undefined;
    const pts = geom.visible
      .slice(0, Math.min(arr.length, decisionMinute + 1))
      .map((c, i) => `${i === 0 ? "M" : "L"}${x(c.m).toFixed(1)},${y(arr[i]).toFixed(1)}`)
      .join(" ");
    return pts;
  };

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const m = Math.round(((fx - PAD_L) / (VIEW_W - PAD_L - PAD_R)) * (decisionMinute + 1));
    setHover(Math.max(0, Math.min(decisionMinute, m)));
  };

  const hc = hover !== null ? geom.visible.find((c) => c.m === hover) : null;
  const eventColor = (ev: ChartEvent) =>
    ev.kind.includes("LONG") ? "#2ecc8f"
    : ev.kind.includes("SHORT") || ev.kind === "INVALIDATED" ? "#f0564a"
    : "#e8a33d";

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label={`${symbol} one-minute chart with opening-range overlays. Decision time ${clockOf(openClock, decisionMinute)}.`}
        className="block w-full select-none"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        style={{ aspectRatio: `${VIEW_W}/${VIEW_H}` }}
      >
        {/* price grid */}
        {gridPrices.map((p, i) => (
          <g key={i}>
            <line x1={PAD_L} x2={VIEW_W - PAD_R} y1={y(p)} y2={y(p)} stroke="#1c2330" strokeWidth={1} />
            <text x={VIEW_W - PAD_R + 4} y={y(p) + 3} fontSize={9.5} fill="#6b7280">
              {p.toFixed(scenario.tickSize < 1 ? 1 : 0)}
            </text>
          </g>
        ))}

        {/* opening range shading */}
        {toggles.orb && overlays.orh !== null && overlays.orl !== null && (
          <g>
            <rect
              x={x(0)} y={y(overlays.orh)}
              width={x(orEndMinute) - x(0)} height={y(overlays.orl) - y(overlays.orh)}
              fill="#e8a33d" fillOpacity={0.07} stroke="#e8a33d" strokeOpacity={0.35} strokeDasharray="3 3"
            />
            <text x={x(0) + 4} y={y(overlays.orh) - 4} fontSize={9.5} fill="#e8a33d">
              OR-{orEndMinute} · {clockOf(openClock, 0)}–{clockOf(openClock, orEndMinute)}
            </text>
          </g>
        )}

        {toggles.orb && <>
          {line(overlays.orh, "#dda34b", "5 5", "ORH")}
          {line(overlays.orl, "#dda34b", "5 5", "ORL")}
        </>}

        {toggles.vwap && sessionVwap!=null && line(sessionVwap,"#26adba","4 3","VWAP")}
        {/* prior-session levels */}
        {toggles.prior && (
          <>
            {line(overlays.pdh, "#8b94a6", "5 4", "PDH")}
            {line(overlays.pdl, "#8b94a6", "5 4", "PDL")}
            {line(overlays.pdc, "#8b94a6", "2 3", "PDC")}
            {line(overlays.settlement, "#e8a33d", "1 4", "SETL")}
          </>
        )}

        {/* CPR */}
        {toggles.cpr && overlays.cpr && (
          <>
            {line(overlays.cpr.pivot, "#b08d57", "6 3", "CPR-PIV")}
            {line(overlays.cpr.tc, "#b08d57", "2 4", "TC")}
            {line(overlays.cpr.bc, "#b08d57", "2 4", "BC")}
          </>
        )}

        {/* Bollinger (visual reference) */}
        {toggles.bollinger && overlays.bollinger && (
          <>
            <path d={seriesPath(overlays.bollinger.upper)} fill="none" stroke="#7c6bd6" strokeOpacity={0.55} strokeWidth={1} />
            <path d={seriesPath(overlays.bollinger.mid)} fill="none" stroke="#7c6bd6" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="4 3" />
            <path d={seriesPath(overlays.bollinger.lower)} fill="none" stroke="#7c6bd6" strokeOpacity={0.55} strokeWidth={1} />
          </>
        )}

        {/* session VWAP (visual receipt) */}
        {toggles.vwap && overlays.vwapSeries && (
          <path d={seriesPath(overlays.vwapSeries)} fill="none" stroke="#39c5cf" strokeWidth={1.4} />
        )}

        {/* validated structure levels */}
        {toggles.structure &&
          overlays.structure.map((s) => line(s.price, "#f0564a", "7 3", `${s.key} ${s.price.toFixed(1)}`))}

        {/* volume bars */}
        {geom.visible.map((c) => (
          <rect
            key={`v${c.m}`}
            x={x(c.m) - cw / 2}
            y={vy(c.v)}
            width={cw}
            height={VOL_TOP + VOL_H - vy(c.v)}
            fill={c.c >= c.o ? "#2ecc8f" : "#f0564a"}
            opacity={c.forming ? 0.25 : 0.4}
          />
        ))}
        <text x={PAD_L + 2} y={VOL_TOP - 4} fontSize={9.5} fill="#6b7280">Volume</text>

        {/* candles */}
        {geom.visible.map((c) => {
          const up = c.c >= c.o;
          const col = up ? "#2ecc8f" : "#f0564a";
          const bodyTop = y(Math.max(c.o, c.c));
          const bodyH = Math.max(Math.abs(y(c.o) - y(c.c)), 1);
          const highlighted = selectedEventId ? events.some((ev) => ev.id === selectedEventId && ev.minute === c.m) : false;
          return (
            <g key={`c${c.m}`} opacity={c.forming ? 0.75 : 1}>
              <line x1={x(c.m)} x2={x(c.m)} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth={1} />
              <rect
                x={x(c.m) - cw / 2} y={bodyTop} width={cw} height={bodyH}
                fill={up ? col : col}
                fillOpacity={c.forming ? 0.25 : 0.9}
                stroke={c.forming ? col : "none"}
                strokeDasharray={c.forming ? "2 2" : undefined}
              />
              {highlighted && (
                <rect
                  x={x(c.m) - cw} y={y(c.h) - 6} width={cw * 2} height={y(c.l) - y(c.h) + 12}
                  fill="none" stroke="#4c8dff" strokeWidth={1.2} rx={2}
                />
              )}
            </g>
          );
        })}

        {/* event markers */}
        {events.map((ev) => {
          const c = geom.visible.find((cc) => cc.m === ev.minute);
          if (!c) return null;
          const long = ev.kind.includes("LONG") || ev.kind === "REVERSAL_LONG";
          const cy = long ? y(c.l) + 14 : y(c.h) - 14;
          const col = eventColor(ev);
          const sel = selectedEventId === ev.id;
          return (
            <g
              key={ev.id}
              className="cursor-pointer" tabIndex={0}
              onKeyDown={e => { if(e.key==="Enter" || e.key===" "){e.preventDefault();onSelectEvent(sel ? null : ev.id);} }}
              onClick={() => onSelectEvent(sel ? null : ev.id)}
              role="button"
              aria-pressed={sel}
              aria-label={`Event: ${ev.label} at ${clockOf(openClock, ev.minute)}`}
            >
              <polygon
                points={long
                  ? `${x(ev.minute)},${cy - 7} ${x(ev.minute) - 5},${cy + 3} ${x(ev.minute) + 5},${cy + 3}`
                  : `${x(ev.minute)},${cy + 7} ${x(ev.minute) - 5},${cy - 3} ${x(ev.minute) + 5},${cy - 3}`}
                fill={col} stroke={sel ? "#4c8dff" : "none"} strokeWidth={2}
              />
              <text x={x(ev.minute)} y={long ? cy + 14 : cy - 10} textAnchor="middle" fontSize={9} fill={col}>
                {ev.label}
              </text>
            </g>
          );
        })}

        {/* decision-time line */}
        <g>
          <line x1={x(decisionMinute)} x2={x(decisionMinute)} y1={PRICE_TOP} y2={VOL_TOP + VOL_H}
            stroke="#e8eaf0" strokeOpacity={0.6} strokeWidth={1} strokeDasharray="5 4" />
          <text x={x(decisionMinute) - 4} y={PRICE_TOP + 10} fontSize={9.5} fill="#e8eaf0" fillOpacity={0.75} textAnchor="end">
            decision as-of {clockOf(openClock, decisionMinute)}
          </text>
        </g>

        {/* x axis ticks */}
        {Array.from({length: 1 + Math.floor(decisionMinute / (decisionMinute > 100 ? 60 : 15))}, (_, i) => i * (decisionMinute > 100 ? 60 : 15)).filter((m) => m <= decisionMinute).map((m) => (
          <text key={`t${m}`} x={x(m)} y={VIEW_H - 6} fontSize={9} fill="#6b7280" textAnchor="middle">
            {clockOf(openClock, m)}
          </text>
        ))}

        {/* crosshair */}
        {hover !== null && hc && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={PRICE_TOP} y2={VOL_TOP + VOL_H} stroke="#9aa3b2" strokeOpacity={0.5} strokeWidth={1} strokeDasharray="2 3" />
          </g>
        )}
      </svg>

      {/* tooltip */}
      {hover !== null && hc && (
        <div
          className="pointer-events-none absolute z-10 rounded border border-border bg-popover/95 px-2 py-1.5 text-[11px] leading-4 shadow-lg"
          style={{
            left: `min(calc(${(x(hover) / VIEW_W) * 100}% + 10px), calc(100% - 150px))`,
            top: 8,
            minWidth: 138,
          }}
        >
          <div className="font-medium text-foreground">{clockOf(openClock, hover)}{hc.forming ? " · forming" : ""}</div>
          <div className="tabular text-muted-foreground">
            O {hc.o.toFixed(2)} H {hc.h.toFixed(2)}
          </div>
          <div className="tabular text-muted-foreground">
            L {hc.l.toFixed(2)} C {hc.c.toFixed(2)}
          </div>
          <div className="tabular text-muted-foreground">Vol {scenario.volumeAvailable ? hc.v.toLocaleString("en-IN") : "unavailable"}</div>
        </div>
      )}
    </div>
  );
}

/** Receipt table of all level fixtures (incl. out-of-view ones). */
export function LevelsTable({ scenario, openClock }: { scenario: ChartScenario; openClock: string }) {
  const o = scenario.overlays;
  const rows: { k: string; v: number | null; note?: string }[] = [
    { k: `ORH (OR-${scenario.orEndMinute})`, v: o.orh, note: `${clockOf(openClock, 0)}–${clockOf(openClock, scenario.orEndMinute)}` },
    { k: "ORL", v: o.orl }, { k: "OR midpoint", v: o.orMid },
    { k: "PDH", v: o.pdh }, { k: "PDL", v: o.pdl }, { k: "PDC", v: o.pdc },
    { k: "Settlement", v: o.settlement, note: o.settlement === null ? "N/A for cash equity" : undefined },
    ...(o.cpr ? [{ k: "CPR pivot", v: o.cpr.pivot }, { k: "CPR TC/BC", v: o.cpr.tc }] : []),
    ...o.structure.map((s) => ({ k: `Structure ${s.key}`, v: s.price, note: s.note })),
  ];
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[11.5px] sm:grid-cols-3">
      {rows.map((rw, i) => (
        <li key={i} className="flex items-baseline justify-between gap-2 border-b border-border/40 py-0.5">
          <span className="truncate text-muted-foreground">{rw.k}</span>
          <span className="tabular shrink-0 font-mono">
            {rw.v === null || rw.v === undefined ? "—" : rw.v.toFixed(2)}
            {rw.note ? <span className="ml-1 text-[10px] text-slate-500">{rw.note}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
