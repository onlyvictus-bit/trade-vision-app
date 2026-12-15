export const ORB_TIMEFRAME_MINUTES: Record<string, number> = {
  "1m": 1,
  "5m": 5,
  "15m": 15,
  "1H": 60,
};

export type OrbPrimaryTimeframe = "1m" | "5m" | "15m";
export type OrbDirection = "long" | "short";

export function buildOrbGuidancePayload(
  importResult: any,
  primaryTimeframe: OrbPrimaryTimeframe,
  direction: OrbDirection,
  replayForwardBars = 0,
) {
  const source = importResult?.series;
  if (!source?.bars?.length) {
    throw new Error("Downloaded RELIANCE candle data is unavailable.");
  }
  const allSeries = buildOrbSeriesMap(source);
  const fullPrimary = allSeries[primaryTimeframe];
  const cutoff = Math.max(
    1,
    fullPrimary.bars.length - Math.max(0, replayForwardBars),
  );
  const primary = {
    ...fullPrimary,
    bars: fullPrimary.bars.slice(0, cutoff),
    snapshot_id: `${fullPrimary.snapshot_id ?? "local"}-decision-${cutoff}`,
  };
  if (!primary?.bars?.length) {
    throw new Error(`No complete ${primaryTimeframe} candles could be built.`);
  }
  const last = primary.bars[primary.bars.length - 1];
  const durationNs =
    ORB_TIMEFRAME_MINUTES[primaryTimeframe] * 60 * 1_000_000_000;
  const decisionTimeNs = Number(last.timestamp_ns) + durationNs;
  const hierarchy = ["1m", "5m", "15m", "1H"];
  const primaryIndex = hierarchy.indexOf(primaryTimeframe);
  const higher = hierarchy
    .slice(primaryIndex + 1)
    .map((timeframe) => ({
      ...allSeries[timeframe],
      bars: (allSeries[timeframe]?.bars ?? []).filter(
        (bar: any) =>
          Number(bar.timestamp_ns) +
            ORB_TIMEFRAME_MINUTES[timeframe] * 60 * 1_000_000_000 <=
          decisionTimeNs,
      ),
    }))
    .filter((series) => series?.bars?.length);
  return {
    symbol: String(primary.symbol ?? "RELIANCE").toUpperCase(),
    timeframe: primaryTimeframe,
    series: primary,
    decision_time_ns: decisionTimeNs,
    direction,
    higher_timeframe_series: higher,
    required_higher_timeframes: higher.map((series) => series.timeframe),
    include_kronos: false,
    include_orb_playbook: true,
    timezone_offset_minutes: 330,
  };
}

export function buildOrbSeriesMap(source: any): Record<string, any> {
  return {
    "1m": source,
    "5m": resampleNseSeries(source, "5m"),
    "15m": resampleNseSeries(source, "15m"),
    "1H": resampleNseSeries(source, "1H"),
  };
}

export function buildOrbLifecycleSeries(
  importResult: any,
  primaryTimeframe: OrbPrimaryTimeframe,
  decisionTimeNs: number,
) {
  const source = importResult?.series;
  if (!source?.bars?.length) {
    throw new Error("Replay candles are unavailable for lifecycle evaluation.");
  }
  const full = buildOrbSeriesMap(source)[primaryTimeframe];
  const bars = (full?.bars ?? []).filter(
    (bar: any) => Number(bar.timestamp_ns) >= decisionTimeNs,
  );
  if (!bars.length) {
    throw new Error(
      "No closed candles remain after the ORB decision. Increase Replay forward bars and analyze again.",
    );
  }
  return {
    ...full,
    bars,
    snapshot_id: `${full.snapshot_id ?? "local"}-outcome-${decisionTimeNs}`,
    schema_version: `${full.schema_version ?? "candles.v1"}.orb-outcome`,
  };
}

export function resampleNseSeries(source: any, timeframe: "5m" | "15m" | "1H") {
  const bucketMinutes = ORB_TIMEFRAME_MINUTES[timeframe];
  const groups = new Map<string, { startMs: number; bars: any[] }>();
  for (const bar of source.bars ?? []) {
    const utcMs = Number(bar.timestamp_ns) / 1_000_000;
    const localMs = utcMs + 330 * 60_000;
    const local = new Date(localMs);
    const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
    const sessionOffset = minutes - (9 * 60 + 15);
    if (sessionOffset < 0 || sessionOffset >= 375) continue;
    const bucket = Math.floor(sessionOffset / bucketMinutes);
    const dayStartLocalMs = Date.UTC(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate(),
    );
    const bucketStartLocalMs =
      dayStartLocalMs +
      (9 * 60 + 15 + bucket * bucketMinutes) * 60_000;
    const bucketStartUtcMs = bucketStartLocalMs - 330 * 60_000;
    const key = `${local.getUTCFullYear()}-${local.getUTCMonth()}-${local.getUTCDate()}-${bucket}`;
    const current = groups.get(key) ?? {
      startMs: bucketStartUtcMs,
      bars: [],
    };
    current.bars.push(bar);
    groups.set(key, current);
  }
  const bars = Array.from(groups.values())
    .filter((group) => group.bars.length === bucketMinutes)
    .sort((a, b) => a.startMs - b.startMs)
    .map((group, index) => {
      const rows = group.bars.sort(
        (a, b) => Number(a.timestamp_ns) - Number(b.timestamp_ns),
      );
      const first = rows[0];
      const last = rows[rows.length - 1];
      return {
        symbol: String(source.symbol ?? first.symbol ?? "RELIANCE").toUpperCase(),
        timeframe,
        timestamp_ns: Math.round(group.startMs * 1_000_000),
        open: Number(first.open),
        high: Math.max(...rows.map((row) => Number(row.high))),
        low: Math.min(...rows.map((row) => Number(row.low))),
        close: Number(last.close),
        volume: rows.reduce(
          (total, row) => total + Number(row.volume ?? 0),
          0,
        ),
        source: "user_csv",
        sequence_number: index + 1,
      };
    });
  return {
    symbol: String(source.symbol ?? "RELIANCE").toUpperCase(),
    timeframe,
    bars,
    snapshot_id: `${source.snapshot_id ?? "local-reliance"}:${timeframe}:closed`,
    schema_version: source.schema_version ?? "candles.v1",
  };
}
