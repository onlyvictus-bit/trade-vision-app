export type DhanDepthLevel = { price: number; quantity: number; orders?: number };
export type DhanTick = {
  time: number;
  stream_id?:string;
  price: number;
  quantity: number;
  /** Dhan's cumulative traded volume at this update. */
  volume: number;
  bids: DhanDepthLevel[];
  asks: DhanDepthLevel[];
};

export type DhanTimeframe = "1m" | "5m" | "15m";
export type DhanBar = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type QuantumLevel = { price: number; bidVolume: number; askVolume: number; unclassified?: number };
export type QuantumBar = DhanBar & { levels: QuantumLevel[]; delta: number | null; totalVolume: number };
export type QuantumSession = {
  instrument: { symbol: string; venue: string; timezone: string; tickSize: number; description: string };
  provenance: { kind: "recorded"; label: string; source: string; asOf: string; sessionDate: string };
  referenceClose: number;
  barIntervalMs: number;
  bars: QuantumBar[];
  depth: { time: number; bids: { price: number; size: number }[]; asks: { price: number; size: number }[] }[];
  gex?: Record<string, unknown>;
};

export type FlowSummary = {
  delta: number;
  cvd: number;
  buyQuantity: number;
  sellQuantity: number;
  unclassifiedQuantity: number;
  capturedQuantity: number;
  classifiedShare: number | null;
  imbalance: number | null;
  latestTime: number | null;
  sessionDate: string | null;
};

const IST_SECONDS = 5 * 60 * 60 + 30 * 60;
const SESSION_START = 9 * 60 + 15;
const SESSION_END = 15 * 60 + 30;
const INTERVAL_SECONDS: Record<DhanTimeframe, number> = { "1m": 60, "5m": 300, "15m": 900 };
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function validTick(tick: DhanTick): boolean {
  return Number.isSafeInteger(tick.time) && tick.time > 0 && tick.time < 253402300800 && finite(tick.price) && tick.price > 0 &&
    Number.isSafeInteger(tick.quantity) && tick.quantity >= 0 && Number.isSafeInteger(tick.volume) && tick.volume >= 0 &&
    Array.isArray(tick.bids) && Array.isArray(tick.asks) && tick.bids.every(validLevel) && tick.asks.every(validLevel);
}

export function validLevel(level: DhanDepthLevel): boolean {
  return finite(level.price) && level.price > 0 && Number.isSafeInteger(level.quantity) && level.quantity >= 0 &&
    (level.orders === undefined || (finite(level.orders) && level.orders >= 0));
}

export function istSessionDate(time: number): string {
  return new Date((time + IST_SECONDS) * 1000).toISOString().slice(0, 10);
}

/** The market hours shared by the Dhan NSE equity and listed-derivative feeds. */
export function isNseRegularSession(time: number): boolean {
  const secondsInDay = (time + IST_SECONDS) % 86_400;
  const minute = Math.floor(secondsInDay / 60);
  return minute >= SESSION_START && minute < SESSION_END;
}

/** @deprecated Use isNseRegularSession. Kept for current callers. */
export const isNseCashSession = isNseRegularSession;

/** Stable arrival order keeps same-second depth updates. It deliberately does not invent missing trades. */
export function recordedTicks(input: readonly DhanTick[]): DhanTick[] {
  return input.map((tick, index) => ({ tick, index })).filter(({ tick }) => validTick(tick))
    .sort((left, right) => left.tick.time - right.tick.time || left.index - right.index)
    .map(({ tick }) => tick);
}

/** Use a selected IST session or the most recent observed regular cash-market session. */
export function sessionTicks(input: readonly DhanTick[], sessionDate?: string): DhanTick[] {
  const regular = recordedTicks(input).filter(tick => isNseRegularSession(tick.time));
  const date = sessionDate && /^\d{4}-\d{2}-\d{2}$/.test(sessionDate) ? sessionDate : regular.at(-1) && istSessionDate(regular.at(-1)!.time);
  return date ? regular.filter(tick => istSessionDate(tick.time) === date) : [];
}

/** Tick-rule classification is an estimate. Five-level depth does not identify every aggressor. */
export function signedQuantity(tick: DhanTick, previous?: DhanTick, quantity = tick.quantity): number {
  if (!previous || quantity <= 0) return 0;
  if (tick.price > previous.price) return quantity;
  if (tick.price < previous.price) return -quantity;
  const bid = previous.bids[0]?.price;
  const ask = previous.asks[0]?.price;
  if (finite(ask) && tick.price >= ask) return quantity;
  if (finite(bid) && tick.price <= bid) return -quantity;
  return 0;
}

/** Cumulative volume is authoritative after the first update. A reset falls back to last-trade quantity. */
export function incrementalVolume(tick: DhanTick, previous?: DhanTick): number {
  if (!previous || previous.stream_id !== tick.stream_id) return tick.quantity;
  const change = tick.volume - previous.volume;
  // A cumulative jump across a minute boundary could include earlier trades.
  // Attribute only the latest reported quantity to the new minute.
  if (change >= 0 && Math.floor(tick.time/60) !== Math.floor(previous.time/60))
    return Math.min(change, tick.quantity);
  return change >= 0 ? change : tick.quantity;
}

export function summarizeTicks(input: readonly DhanTick[], sessionDate?: string): FlowSummary {
  const ticks = sessionTicks(input, sessionDate);
  let delta = 0, buyQuantity = 0, sellQuantity = 0, unclassifiedQuantity = 0, capturedQuantity = 0;
  for (let index = 0; index < ticks.length; index += 1) {
    const quantity = incrementalVolume(ticks[index], ticks[index - 1]);
    const signed = signedQuantity(ticks[index], ticks[index - 1], quantity);
    capturedQuantity += quantity;
    delta += signed;
    if (signed > 0) buyQuantity += signed;
    else if (signed < 0) sellQuantity += -signed;
    else unclassifiedQuantity += quantity;
  }
  const latest = ticks.at(-1);
  const bid = latest?.bids.reduce((sum, row) => sum + row.quantity, 0) ?? 0;
  const ask = latest?.asks.reduce((sum, row) => sum + row.quantity, 0) ?? 0;
  const classified = buyQuantity + sellQuantity;
  return { delta, cvd: delta, buyQuantity, sellQuantity, unclassifiedQuantity, capturedQuantity,
    classifiedShare: capturedQuantity ? classified / capturedQuantity : null,
    imbalance: bid + ask > 0 ? (bid - ask) / (bid + ask) : null,
    latestTime: latest?.time ?? null, sessionDate: latest ? istSessionDate(latest.time) : null };
}

export function minuteBars(input: readonly DhanTick[], timeframe: DhanTimeframe = "1m", sessionDate?: string): DhanBar[] {
  const ticks = sessionTicks(input, sessionDate);
  const duration = INTERVAL_SECONDS[timeframe];
  const buckets = new Map<number, DhanBar>();
  for (let index = 0; index < ticks.length; index += 1) {
    const tick = ticks[index];
    const time = Math.floor(tick.time / duration) * duration;
    const current = buckets.get(time);
    const quantity = incrementalVolume(tick, ticks[index - 1]);
    if (!current) buckets.set(time, { time, open: tick.price, high: tick.price, low: tick.price, close: tick.price, volume: quantity });
    else { current.high = Math.max(current.high, tick.price); current.low = Math.min(current.low, tick.price); current.close = tick.price; current.volume += quantity; }
  }
  return [...buckets.values()].sort((a, b) => a.time - b.time);
}

export function inferTickSize(input: readonly DhanTick[]): number | null {
  const prices = sessionTicks(input).map(tick => tick.price).sort((a, b) => a - b);
  let smallest = Infinity;
  for (let index = 1; index < prices.length; index += 1) {
    const difference = Math.abs(prices[index] - prices[index - 1]);
    if (difference > 1e-8) smallest = Math.min(smallest, difference);
  }
  return Number.isFinite(smallest) ? Number(smallest.toPrecision(10)) : null;
}

export function quantumSession(input: readonly DhanTick[], options: {
  symbol: string; securityId: string; tickSize?: number; timezone?: string; gex?: Record<string, unknown>;
  timeframe?: DhanTimeframe; sessionDate?: string;
}): QuantumSession | null {
  const timeframe = options.timeframe ?? "1m";
  const ticks = sessionTicks(input, options.sessionDate);
  const tickSize = options.tickSize ?? inferTickSize(ticks);
  if (!ticks.length || !tickSize || tickSize <= 0) return null;
  const normalized = (price: number) => Number((Math.round(price / tickSize) * tickSize).toFixed(10));
  const duration = INTERVAL_SECONDS[timeframe];
  const byBar = new Map<number, { ticks: DhanTick[]; levels: Map<number, QuantumLevel>; volume: number; delta: number }>();
  for (let index = 0; index < ticks.length; index += 1) {
    const tick = ticks[index], prior = ticks[index - 1]?.stream_id===tick.stream_id?ticks[index-1]:undefined;
    const time = Math.floor(tick.time / duration) * duration;
    const bucket = byBar.get(time) ?? { ticks: [] as DhanTick[], levels: new Map<number, QuantumLevel>(), volume: 0, delta: 0 };
    const quantity = incrementalVolume(tick, prior), signed = signedQuantity(tick, prior, quantity);
    const price = normalized(tick.price), level = bucket.levels.get(price) ?? { price, bidVolume: 0, askVolume: 0 };
    if (signed > 0) level.askVolume += quantity;
    else if (signed < 0) level.bidVolume += quantity;
    else level.unclassified=(level.unclassified??0)+quantity;
    bucket.levels.set(price, level); bucket.ticks.push(tick); bucket.volume += quantity; bucket.delta += signed; byBar.set(time, bucket);
  }
  const bars: QuantumBar[] = [...byBar.entries()].sort(([left], [right]) => left - right).map(([time, bucket]) => {
    const prices = bucket.ticks.map(tick => normalized(tick.price));
    return { time: time * 1000, open: prices[0], high: Math.max(...prices), low: Math.min(...prices), close: prices.at(-1)!,
      volume: bucket.volume, totalVolume: bucket.volume, delta: bucket.delta, levels: [...bucket.levels.values()].sort((a, b) => a.price - b.price) };
  });
  const depth = ticks.map(tick => ({ time: tick.time * 1000,
    bids: tick.bids.map(row => ({ price: normalized(row.price), size: row.quantity })),
    asks: tick.asks.map(row => ({ price: normalized(row.price), size: row.quantity })) }));
  const date = istSessionDate(ticks.at(-1)!.time);
  return { instrument: { symbol: options.symbol, venue: "DHAN", timezone: options.timezone ?? "Asia/Kolkata", tickSize,
      description: `Dhan five-level depth · ${options.securityId} · ${timeframe}` },
    provenance: { kind: "recorded", label: "DHAN RECORDED / ESTIMATED FLOW", source: "Dhan market data receiver", asOf: new Date(ticks.at(-1)!.time * 1000).toISOString(), sessionDate: date },
    referenceClose: bars[0].open, barIntervalMs: duration * 1000, bars, depth, ...(options.gex ? { gex: options.gex } : {}) };
}

export function depthRows(input: readonly DhanTick[], sessionDate?: string): { bid: DhanDepthLevel | null; ask: DhanDepthLevel | null }[] {
  const latest = sessionTicks(input, sessionDate).at(-1);
  const max = Math.max(latest?.bids.length ?? 0, latest?.asks.length ?? 0, 5);
  return Array.from({ length: max }, (_, index) => ({ bid: latest?.bids[index] ?? null, ask: latest?.asks[index] ?? null }));
}

// Compare tick indices, not binary floats. A book receipt and a trade use
// different clocks. Only mix the two when the inside quotes actually agree.
export function depthDecision(tick:DhanTick|undefined, book:{observed_at:number;bids:DhanDepthLevel[];asks:DhanDepthLevel[]}|undefined,
                              now:number, step:number|undefined) {
  if (!book || !step || step<=0 || !Number.isFinite(book.observed_at) ||
      book.observed_at>now+2 || now-book.observed_at>15) return "Depth delayed";
  if (!tick || tick.time>now+2 || now-tick.time>15) return "Trade delayed";
  for(const side of ["bids","asks"] as const){
    const a=tick[side].find(r=>r.quantity>0&&r.price>0), b=book[side][0];
    if(!a||!b||b.quantity<=0||Math.round(a.price/step)!==Math.round(b.price/step))return "Quotes differ";
  }
  return "Matched";
}

// Prior candles have no observed order flow. Keep a real gap for delta,
// footprint, VWAP and depth. Never use the same minute twice.
export function withPriorCandles(session:QuantumSession, history:readonly DhanBar[]):QuantumSession {
  const first=session.bars[0]?.time;
  if(!first)return session;
  let prev=0;
  const merged=new Map(session.bars.map(b=>[b.time,b]));
  for(const b of history){
    const time=b.time*1000;
    if(!Number.isSafeInteger(time)||time<=prev||
       time%session.barIntervalMs!==0||istSessionDate(b.time)!==session.provenance.sessionDate||
       !isNseRegularSession(b.time)||![b.open,b.high,b.low,b.close,b.volume].every(finite)||
       b.low<=0||b.volume<0||b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close))continue;
    const captured=merged.get(time);
    // Provider OHLCV can fill intervening and later closed minutes, even on a quiet contract.
    const ok=captured&&captured.totalVolume<=b.volume&&captured.high<=b.high+1e-6&&captured.low>=b.low-1e-6;
    merged.set(time,{time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume,
      levels:ok?captured.levels:[],delta:ok?captured.delta:null,totalVolume:ok?captured.totalVolume:0});
    prev=time;
  }
  if(!prev)return session;
  const bars=[...merged.values()].sort((a,b)=>a.time-b.time);
  return {...session,bars,referenceClose:bars[0].open};
}
