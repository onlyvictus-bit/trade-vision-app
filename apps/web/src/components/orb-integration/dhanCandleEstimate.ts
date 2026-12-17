import type {DhanBar, QuantumBar, QuantumLevel} from "./dhanFlowModel";

/**
 * Candle-only approximation used when no Dhan trade/depth recording exists.
 *
 * It allocates a closed candle's reported volume across its actual price ticks.
 * Direction comes solely from the close location inside the high/low range. It
 * does not reconstruct trades, bids, asks, a DOM, or an execution sequence.
 */
const MAX_LEVELS_PER_CANDLE = 512;
const MAX_VOLUME = Number.MAX_SAFE_INTEGER;

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function validBar(bar: DhanBar): boolean {
  return Number.isSafeInteger(bar.time) && bar.time > 0 &&
    [bar.open, bar.high, bar.low, bar.close, bar.volume].every(finite) &&
    bar.open > 0 && bar.high > 0 && bar.low > 0 && bar.close > 0 &&
    bar.high >= Math.max(bar.open, bar.close) && bar.low <= Math.min(bar.open, bar.close) &&
    Number.isSafeInteger(bar.volume) && bar.volume >= 0 && bar.volume <= MAX_VOLUME;
}

function normalize(price: number, tickSize: number): number {
  return Number((Math.round(price / tickSize) * tickSize).toFixed(10));
}

function distribute(total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({length: count}, (_, index) => base + (index < remainder ? 1 : 0));
}

function isCompleteMinuteSet(minutes: readonly DhanBar[], start: number, widthMinutes: number): DhanBar[] | null {
  const rows = new Map<number, DhanBar>();
  for (const row of minutes) {
    if (validBar(row) && row.time >= start && row.time < start + widthMinutes * 60 && row.time % 60 === 0) {
      if (rows.has(row.time)) return null;
      rows.set(row.time, row);
    }
  }
  const result = Array.from({length: widthMinutes}, (_, index) => rows.get(start + index * 60));
  return result.every((row): row is DhanBar => row !== undefined) ? result : null;
}

function estimateOne(bar: DhanBar, tickSize: number): QuantumLevel[] | null {
  const low = normalize(bar.low, tickSize);
  const high = normalize(bar.high, tickSize);
  const close = normalize(bar.close, tickSize);
  const levelCount = Math.round((high - low) / tickSize) + 1;
  if (!Number.isSafeInteger(levelCount) || levelCount < 1 || levelCount > MAX_LEVELS_PER_CANDLE) return null;

  const rows = distribute(bar.volume, levelCount);
  const flat = high === low;
  const buyFraction = flat ? 0 : Math.max(0, Math.min(1, (close - low) / (high - low)));
  // Round the running allocation so a small quantity per tick cannot
  // systematically bias a neutral candle toward the sell side.
  let assigned=0,used=0;
  return rows.map((volume, index) => {
    const price = normalize(low + index * tickSize, tickSize);
    if (flat) return {price, bidVolume: 0, askVolume: 0, unclassified: volume};
    used+=volume;
    const askVolume = Math.round(used*buyFraction)-assigned;
    assigned+=askVolume;
    return {price, bidVolume: volume - askVolume, askVolume};
  });
}

/**
 * Produces visible estimated footprint cells from OHLCV only.
 *
 * A history bar is used as the chart's candle. Complete one-minute candles
 * inside it refine the volume cells. Missing minute coverage falls back to the
 * aggregate candle and remains explicitly an estimate at the UI boundary.
 */
export function estimateBars(
  history: readonly DhanBar[], minutes: readonly DhanBar[], tickSize: number, widthMinutes: number,
): QuantumBar[] {
  if (!finite(tickSize) || tickSize <= 0 || !Number.isSafeInteger(widthMinutes) || widthMinutes < 1 || widthMinutes > 60) return [];
  const result: QuantumBar[] = [];
  let previous = -Infinity;
  for (const bar of history) {
    if (!validBar(bar) || bar.time <= previous) continue;
    previous = bar.time;
    const completeMinutes = isCompleteMinuteSet(minutes, bar.time, widthMinutes);
    // Provider corrections can make a complete set of minute rows disagree
    // with its aggregate candle. Preserve the aggregate receipt in that case.
    const source = completeMinutes &&
      completeMinutes[0].open === bar.open && completeMinutes.at(-1)?.close === bar.close &&
      Math.max(...completeMinutes.map(m => m.high)) === bar.high &&
      Math.min(...completeMinutes.map(m => m.low)) === bar.low &&
      completeMinutes.reduce((sum, row) => sum + row.volume, 0) === bar.volume
      ? completeMinutes : [bar];
    const levels = new Map<number, QuantumLevel>();
    let totalVolume = 0;
    let delta = 0;
    let usable = true;
    for (const row of source) {
      const estimated = estimateOne(row, tickSize);
      if (!estimated) { usable = false; break; }
      for (const level of estimated) {
        const existing = levels.get(level.price) ?? {price: level.price, bidVolume: 0, askVolume: 0, unclassified: 0};
        existing.bidVolume += level.bidVolume;
        existing.askVolume += level.askVolume;
        existing.unclassified = (existing.unclassified ?? 0) + (level.unclassified ?? 0);
        levels.set(level.price, existing);
        totalVolume += level.bidVolume + level.askVolume + (level.unclassified ?? 0);
        delta += level.askVolume - level.bidVolume;
      }
    }
    if (!usable || totalVolume !== bar.volume || !Number.isSafeInteger(delta)) continue;
    result.push({...bar, time: bar.time * 1000, levels: [...levels.values()].sort((a, b) => a.price - b.price),
      delta, totalVolume});
  }
  return result;
}
