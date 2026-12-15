/**
 * Deterministic candle generation for demo fixtures.
 * Seeded PRNG + waypoint interpolation => identical chart on every load.
 * These are SYNTHETIC example values, never live or historical market data.
 * OR/level values shown on charts are fixture "receipts"; derived series
 * (VWAP, Bollinger) are computed here as visual-reference geometry only.
 */
import type { Candle } from "./types";

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WP {
  m: number;
  p: number;
  /** volume boost multiplier around this waypoint */
  vb?: number;
}

/** Linear-interpolated price path through waypoints. */
export function pathAt(wps: WP[], m: number): number {
  if (m <= wps[0].m) return wps[0].p;
  const last = wps[wps.length - 1];
  if (m >= last.m) return last.p;
  for (let i = 0; i < wps.length - 1; i++) {
    const a = wps[i];
    const b = wps[i + 1];
    if (m >= a.m && m <= b.m) {
      const t = (m - a.m) / (b.m - a.m);
      return a.p + (b.p - a.p) * t;
    }
  }
  return last.p;
}

export interface GenOpts {
  seed: number;
  open: number;
  wps: WP[];
  decisionMinute: number;
  baseVol: number; // shares/contracts per minute baseline
  wick: number; // typical wick size in price units
  noise: number; // path deviation in price units
  volDecimals?: number;
}

export function genCandles(opts: GenOpts): Candle[] {
  const { seed, open, wps, decisionMinute, baseVol, wick, noise } = opts;
  const rnd = mulberry32(seed);
  const out: Candle[] = [];
  const volProfile = (m: number) => (m < 15 ? 1.55 : m < 30 ? 1.05 : m < 55 ? 0.72 : 1.15);

  for (let m = 0; m <= decisionMinute; m++) {
    const o = m === 0 ? open : out[out.length - 1].c;
    const target = pathAt(wps, m + 1);
    const c = target + (rnd() - 0.5) * 2 * noise;
    const wU = wick * (0.4 + rnd());
    const wD = wick * (0.4 + rnd());
    let h = Math.max(o, c) + rnd() * wU;
    let l = Math.min(o, c) - rnd() * wD;

    // volume: baseline * U-shape profile * waypoint boosts
    let vb = 1;
    for (const wp of wps) {
      if (wp.vb && Math.abs(m - wp.m) <= 1) vb = Math.max(vb, wp.vb);
    }
    const v = Math.round(baseVol * volProfile(m) * vb * (0.7 + rnd() * 0.6));

    // forming candle at the decision minute
    const forming = m === decisionMinute;
    out.push({
      m,
      o: r2(o),
      h: r2(forming ? Math.max(o, h * 0.999 + c * 0.001) : h),
      l: r2(l),
      c: r2(forming ? o + (c - o) * 0.55 : c),
      v,
      forming,
    });
  }
  return out;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Force OR-window candles to respect receipt levels exactly. */
export function clampOrWindow(
  candles: Candle[],
  orEnd: number,
  orl: number,
  orh: number,
  touchHighM: number,
  touchLowM: number,
): Candle[] {
  for (const cd of candles) {
    if (cd.m >= orEnd) continue;
    cd.h = Math.min(cd.h, orh);
    cd.l = Math.max(cd.l, orl);
  }
  const th = candles.find((c) => c.m === touchHighM);
  if (th) th.h = orh;
  const tl = candles.find((c) => c.m === touchLowM);
  if (tl) tl.l = orl;
  return candles;
}

/** Session VWAP series (visual receipt geometry from fixture candles). */
export function vwapSeries(candles: Candle[]): number[] {
  let pv = 0;
  let vv = 0;
  const out: number[] = [];
  for (const c of candles) {
    const tp = (c.h + c.l + c.c) / 3;
    pv += tp * c.v;
    vv += c.v;
    out.push(r2(pv / Math.max(vv, 1)));
  }
  return out;
}

/** Bollinger 20/2 series on closes (visual reference only). */
export function bollinger(
  candles: Candle[],
  period = 20,
  mult = 2,
): { upper: number[]; mid: number[]; lower: number[] } {
  const upper: number[] = [];
  const mid: number[] = [];
  const lower: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    if (i < period - 1) {
      const c = candles[i].c;
      upper.push(r2(c));
      mid.push(r2(c));
      lower.push(r2(c));
      continue;
    }
    let s = 0;
    for (let j = i - period + 1; j <= i; j++) s += candles[j].c;
    const mean = s / period;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) sq += (candles[j].c - mean) ** 2;
    const sd = Math.sqrt(sq / period);
    mid.push(r2(mean));
    upper.push(r2(mean + mult * sd));
    lower.push(r2(mean - mult * sd));
  }
  return { upper, mid, lower };
}

/** minute offset -> clock label given "HH:MM" open (no break handling for demo). */
export function clockOf(openClock: string, m: number): string {
  const [hh, mm] = openClock.split(":").map(Number);
  const total = hh * 60 + mm + m;
  const h = Math.floor(total / 60) % 24;
  const mmn = total % 60;
  return `${String(h).padStart(2, "0")}:${String(mmn).padStart(2, "0")}`;
}
