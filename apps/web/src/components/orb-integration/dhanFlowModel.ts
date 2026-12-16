export type DhanDepthLevel = { price: number; quantity: number; orders?: number };
export type DhanTick = {
  time: number;
  price: number;
  quantity: number;
  /** Dhan's cumulative traded volume at this update. */
  volume: number;
  bids: DhanDepthLevel[];
  asks: DhanDepthLevel[];
};

export type DhanBar = { time: number; open: number; high: number; low: number; close: number; volume: number };
export type QuantumLevel = { price: number; bidVolume: number; askVolume: number };
export type QuantumBar = DhanBar & { levels: QuantumLevel[]; delta: number | null; totalVolume: number };
export type QuantumSession = {
  instrument: { symbol: string; venue: string; timezone: string; tickSize: number; description: string };
  provenance: { kind: "recorded"; label: string; source: string; asOf: string };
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
  imbalance: number | null;
  latestTime: number | null;
};

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function validTick(tick: DhanTick): boolean {
  return finite(tick.time) && tick.time > 0 && finite(tick.price) && tick.price > 0 &&
    finite(tick.quantity) && tick.quantity >= 0 && finite(tick.volume) && tick.volume >= 0 &&
    Array.isArray(tick.bids) && Array.isArray(tick.asks) && tick.bids.every(validLevel) && tick.asks.every(validLevel);
}

export function validLevel(level: DhanDepthLevel): boolean {
  return finite(level.price) && level.price > 0 && finite(level.quantity) && level.quantity >= 0 &&
    (level.orders === undefined || (finite(level.orders) && level.orders >= 0));
}

/** Tick-rule classification is an estimate. Dhan depth does not identify every aggressor. */
export function signedQuantity(tick: DhanTick, previous?: DhanTick): number {
  if (!previous) return 0;
  if (tick.price > previous.price) return tick.quantity;
  if (tick.price < previous.price) return -tick.quantity;
  const bid = previous.bids[0]?.price;
  const ask = previous.asks[0]?.price;
  if (finite(ask) && tick.price >= ask) return tick.quantity;
  if (finite(bid) && tick.price <= bid) return -tick.quantity;
  return 0;
}

export function summarizeTicks(input: readonly DhanTick[]): FlowSummary {
  const ticks = input.filter(validTick).slice().sort((a, b) => a.time - b.time);
  let delta = 0, cvd = 0, buyQuantity = 0, sellQuantity = 0;
  for (let index = 1; index < ticks.length; index += 1) {
    const signed = signedQuantity(ticks[index], ticks[index - 1]);
    delta += signed; cvd += signed;
    if (signed > 0) buyQuantity += signed;
    if (signed < 0) sellQuantity += -signed;
  }
  const latest = ticks.at(-1);
  const bid = latest?.bids.reduce((sum, row) => sum + row.quantity, 0) ?? 0;
  const ask = latest?.asks.reduce((sum, row) => sum + row.quantity, 0) ?? 0;
  return { delta, cvd, buyQuantity, sellQuantity, imbalance: bid + ask > 0 ? (bid - ask) / (bid + ask) : null, latestTime: latest?.time ?? null };
}

export function minuteBars(input: readonly DhanTick[]): DhanBar[] {
  const buckets = new Map<number, DhanBar>();
  for (const tick of input.filter(validTick).slice().sort((a, b) => a.time - b.time)) {
    const time = Math.floor(tick.time / 60) * 60;
    const current = buckets.get(time);
    if (!current) buckets.set(time, { time, open: tick.price, high: tick.price, low: tick.price, close: tick.price, volume: tick.quantity });
    else { current.high = Math.max(current.high, tick.price); current.low = Math.min(current.low, tick.price); current.close = tick.price; current.volume += tick.quantity; }
  }
  return [...buckets.values()].sort((a, b) => a.time - b.time);
}

/** Stable time and arrival order prevent same-second updates from being dropped. */
export function recordedTicks(input: readonly DhanTick[]): DhanTick[] {
  return input.map((tick, index) => ({ tick, index })).filter(({ tick }) => validTick(tick))
    .sort((left, right) => left.tick.time - right.tick.time || left.index - right.index)
    .map(({ tick }) => tick);
}

/** Volume is cumulative in the live packet. Use only positive deltas, never the full counter twice. */
export function incrementalVolume(tick: DhanTick, previous?: DhanTick): number {
  if (!previous) return tick.quantity;
  const change = tick.volume - previous.volume;
  return change >= 0 ? change : Math.max(0, tick.quantity);
}

export function inferTickSize(input: readonly DhanTick[]): number | null {
  const prices = recordedTicks(input).map(tick => tick.price).sort((a, b) => a - b);
  let smallest = Infinity;
  for (let index = 1; index < prices.length; index += 1) {
    const difference = Math.abs(prices[index] - prices[index - 1]);
    if (difference > 1e-8) smallest = Math.min(smallest, difference);
  }
  if (!Number.isFinite(smallest)) return null;
  return Number(smallest.toPrecision(10));
}

export function quantumSession(input: readonly DhanTick[], options: {
  symbol: string; securityId: string; tickSize?: number; timezone?: string; gex?: Record<string, unknown>;
}): QuantumSession | null {
  const all = recordedTicks(input);
  if(!all.length)return null;
  const day = (time:number) => Math.floor((time+19800)/86400);
  const ticks = all.filter(t=>day(t.time)===day(all.at(-1)!.time));
  const tickSize = options.tickSize ?? inferTickSize(ticks);
  if (!ticks.length || !tickSize || tickSize <= 0) return null;
  const normalized = (price: number) => Number((Math.round(price / tickSize) * tickSize).toFixed(10));
  const byMinute = new Map<number, { ticks: DhanTick[]; levels: Map<number, QuantumLevel>; volume: number; delta: number }>();
  for (let index = 0; index < ticks.length; index += 1) {
    const tick = ticks[index], prior = ticks[index - 1];
    const minute = Math.floor(tick.time / 60) * 60;
    const bucket = byMinute.get(minute) ?? { ticks: [] as DhanTick[], levels: new Map(), volume: 0, delta: 0 };
    const quantity = incrementalVolume(tick, prior), signed = signedQuantity({...tick,quantity}, prior);
    const price = normalized(tick.price), level = bucket.levels.get(price) ?? { price, bidVolume: 0, askVolume: 0 };
    if (signed > 0) level.askVolume += quantity; else if (signed < 0) level.bidVolume += quantity;
    bucket.levels.set(price, level); bucket.ticks.push(tick); bucket.volume += quantity; bucket.delta += signed; byMinute.set(minute, bucket);
  }
  const minutes = [...byMinute.keys()].sort((a, b) => a - b);
  if (!minutes.length) return null;
  const bars: QuantumBar[] = [];
  let priorClose = ticks[0].price;
  for (const minute of minutes) {
    const bucket = byMinute.get(minute)!;
    const prices = bucket.ticks.map(tick => normalized(tick.price));
    priorClose = prices.at(-1)!;
    bars.push({ time: minute * 1000, open: prices[0], high: Math.max(...prices), low: Math.min(...prices), close: priorClose, volume: bucket.volume, totalVolume: bucket.volume, delta: bucket.delta, levels: [...bucket.levels.values()].sort((a,b)=>a.price-b.price) });
  }
  const depth = ticks.map(tick => ({ time: tick.time * 1000, bids: tick.bids.map(row => ({ price: normalized(row.price), size: row.quantity })), asks: tick.asks.map(row => ({ price: normalized(row.price), size: row.quantity })) }));
  return { instrument: { symbol: options.symbol, venue: "DHAN", timezone: options.timezone ?? "Asia/Kolkata", tickSize, description: `Dhan recorded depth · ${options.securityId}` }, provenance: { kind: "recorded", label: "DHAN RECORDED / UNVERIFIED", source: "Dhan market data receiver", asOf: new Date(ticks.at(-1)!.time * 1000).toISOString() }, referenceClose: bars[0].open, barIntervalMs: 60_000, bars, depth, ...(options.gex ? {gex: options.gex} : {}) };
}

export function depthRows(input: readonly DhanTick[]): { bid: DhanDepthLevel | null; ask: DhanDepthLevel | null }[] {
  const latest = input.filter(validTick).slice().sort((a, b) => b.time - a.time)[0];
  const max = Math.max(latest?.bids.length ?? 0, latest?.asks.length ?? 0, 5);
  return Array.from({ length: max }, (_, index) => ({ bid: latest?.bids[index] ?? null, ask: latest?.asks[index] ?? null }));
}
