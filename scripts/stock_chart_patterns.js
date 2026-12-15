/* Maps supplied-snapshot output into the original Stock App drawing functions.
 * Call after updateMainChart. No fetch occurs here. Every call replaces the
 * prior snapshot, including clear-on-deselect and replay movements. */
(function () {
  const color = { hp: "#f0abfc", curves: "#22d3ee", trendlines: "#22c55e", horizontalsr: "#f59e0b", elliottwave: "#a78bfa" };
  const timeFor = value => {
    const match = (window._chartData || []).find(row => row.date === value);
    return match ? match._t : null;
  };
  const clear = () => {
    _hpAllData = _hpData = null; _hpSelected = _hpSelectedSig = null;
    _curvesData = null; _curvesSelected = null;
    _trendlinesData = null; _trendlinesSelected = null;
    _hsrData = null; _hsrSelected = null; _ewData = null;
    drawHPCanvas(); drawCurvesCanvas(); drawTrendlinesCanvas(); drawHorizontalSRCanvas(); drawElliottWaveCanvas();
    ["hpTable", "curvesPanel", "trendlinesPanel", "hsrPanel", "elliottWavePanel"].forEach(id => document.getElementById(id)?.remove());
  };
  window.applyOrbExternalPatterns = function applyOrbExternalPatterns(raw) {
    clear();
    const results = raw || {};
    if (showIndicators.hp && results.hp?.patterns?.length) {
      const patterns = results.hp.patterns.map((pattern, index) => ({
        ...pattern, name: pattern.name || "Harmonic", family: pattern.family || "snapshot", timeframe: "snapshot",
        dates: pattern.points.map(point => point.date), points: pattern.points.map(point => point.price),
        formed: !!pattern.formed, _hpSig: `orb-hp-${index}`,
      }));
      _hpAllData = { tf_latest: { patterns } }; _hpActiveTf = "tf_latest"; _refreshHpData();
      _hpSelected = _pickHpPatternIndex(_hpData?.patterns || []); drawHPCanvas();
    }
    if (showIndicators.curves && results.curves?.patterns?.length) {
      _curvesData = { patterns: results.curves.patterns.map((pattern, index) => ({
        ...pattern, label: pattern.name || "Curve", color: color.curves,
        curve_points: pattern.points.map(point => [timeFor(point.date), point.price]).filter(point => point[0] != null),
      })), forming: [], trend_lines: [], ml_metrics: {} };
      drawCurvesCanvas();
    }
    if (showIndicators.trendlines && results.trendlines?.lines?.length) {
      _trendlinesData = { ...results.trendlines, lines: results.trendlines.lines.map(line => ({
        ...line, line_type: line.type, start_ts: timeFor(line.start.date), start_price: line.start.price,
        end_ts: timeFor(line.end.date), end_price: line.end.price,
      })).filter(line => line.start_ts != null && line.end_ts != null), ml_metrics: null, detector_mode: "snapshot" };
      drawTrendlinesCanvas();
    }
    if (showIndicators.horizontalsr && results.horizontalsr?.levels?.length) {
      _hsrData = results.horizontalsr; drawHorizontalSRCanvas();
    }
    if (showIndicators.elliottwave && results.elliottwave?.patterns?.length) {
      _ewData = { patterns: results.elliottwave.patterns.map(pattern => ({
        ...pattern, color: color.elliottwave,
        points: pattern.points.map((point, index) => ({ ...point, ts: timeFor(point.ts), label: point.label || String(index + 1) })).filter(point => point.ts != null),
      })) };
      drawElliottWaveCanvas();
    }
  };
})();
