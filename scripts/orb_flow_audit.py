"""D03 local features. Keep code occurrences distinct from user actions."""
import json
from pathlib import Path
from orb_status import OUT, UI, sha

SCREEN = "apps/web/public/quantum-order-flow.html"
CATALOG = """Candles view|OrbDesk|Show only the existing ORB chart
Split view|OrbDesk|Compare independent panes side by side or stacked on a narrow screen
Order Flow view|OrbDesk|Show the embedded terminal alone
Session identity|sessionLabel lastPrice priceChange adapterStatus|Read the instrument, demo source, last price and change
Footprint|footprint drawFootprints|Display bid and ask volume by price
Heatmap|heatmap drawHeat|Inspect depth intensity over time
Diagonal imbalances|imbalance diagonalImbalances|Compare opposite sides at adjacent price levels
Delta bars|delta drawDelta|Compare signed volume by bar
Cumulative volume delta (CVD)|cvdCanvas cvdValue computeCvd|Track accumulated signed session volume
Order flow path|orderflow drawPricePath|Trace the visible sequence of prices
Gamma exposure (GEX)|gex drawGex getGexLevels|Inspect supplied or simulated gamma levels
Stacked imbalances|stacked detectStackedImbalances drawStackZones|Find consecutive imbalanced levels
Absorption candidates|absorption detectAbsorption|Inspect heuristic candidates without treating them as confirmed trades
Depth of market (DOM)|dom renderDOM domRows domCurrentPrice|Inspect bid and ask sizes by price
Pull and stack|computeDomChanges bidChange askChange bookSummary|Compare displayed depth changes without inferring cancellations
Depth freshness|depthStatus domLag snapshotAtOrBefore|Inspect snapshot age and availability at the replay cursor
Import session JSON|importButton importFile validateSession|Choose a local session up to 20 MB and validate before replacing the demo
Export session JSON|exportButton|The standalone download requires browser download permission
Fit chart|fitButton fit|Reset the viewport and price range
Settings|settingsButton settingsDialog|Open chart controls and close with Done
Help|helpButton helpDialog|Read data limitations, shortcuts and controls
Same day expiry (0DTE)|0dte|Select the same-day GEX scope
All expiries|all|Inspect the combined expiry scope
Session volume profile|profile drawSessionProfile computeSessionProfile|Display volume grouped by price
Session VWAP|vwap sessionVwap computeSessionVwap drawVwap|Inspect the volume weighted price through the selected bar
Value area|value drawValueArea|Overlay the session value area
Unfinished auctions|auctions detectUnfinishedAuctions drawAuctions openAuctions|Inspect flagged auction endpoints
GEX curve|gexCurveButton drawGex|Toggle the exposure curve
Pan left|panLeftButton pan|Move the visible window earlier
Pan right|panRightButton pan|Move the visible window later
Zoom out|zoomOutButton zoom|Show more bars
Zoom in|zoomInButton zoom|Inspect fewer bars in detail
Latest bar|latestButton|Jump to the last available bar
Replay reset|resetButton reset|Return to the first frame
Replay step|stepButton step|Advance one frame
Replay and pause|playButton start stop|Run or stop the independent demo clock
Replay speed|speedSelect|Change playback rate
Replay scrubber|replayRange replayPosition|Choose the displayed session bar
Imbalance ratio|imbalanceRatio|Set the minimum diagonal ratio
Minimum volume|imbalanceMinimum|Set the imbalance volume threshold
Stack count|stackCount|Set the minimum consecutive levels
Heat opacity|heatOpacity|Adjust the heat layer intensity
Zone extension|extendZones|Control how far zones extend
Price trace|priceTrace|Toggle the price trace setting
Pointer inspection|chartCanvas inspectAt inspector|Inspect the bar and price under the pointer
Footprint detail|openFootprint footprintRows footprintDialog|Open the native level detail table
Footprint grouping|groupFootprintLevels|Combine levels at limited display resolution
Footprint point of control|nativeFootprintPoc footprintPoc|Distinguish the native tick peak from a grouped peak
Drag navigation|chartCanvas|Drag horizontally through the visible session
Wheel zoom|chartCanvas|Adjust the time scale with the wheel
Price scale zoom|chartCanvas|Use Shift and the wheel to change the price span
Keyboard inspection|chartCanvas openFootprint|Use arrows to inspect and Enter to open detail
Replay shortcuts|reset fit start stop|Use Space, R, F and Escape outside inputs and dialogs
Session POC|sessionPoc computeSessionProfile|Locate the session volume peak
Value area high|sessionVah|Inspect the upper boundary
Value area low|sessionVal|Inspect the lower boundary
Call wall|drawGex|Read the call wall from the selected GEX scope
Put wall|drawGex|Read the put wall from the selected GEX scope
Zero gamma|drawGex|Inspect the indicated gamma transition
Negative gamma|drawGex|Inspect the negative gamma level
Net gamma exposure|gexNet gexUnit gexSummaryTitle|Read the exposure number and its unit
Snapshot time|dataAsOf statusTime statusText gexStatus|Check source time and session status
Invalid session warning|showError errorBanner|Show an error for invalid imports and retain the previous session
Depth grouping|groupBook|Aggregate depth into displayed price bands
Session validation|validateSession onGrid alignPrice|Check tick alignment and session structure
Replay time boundaries|currentFrameEnd currentDepthIndex|Limit depth and GEX selection to the local frame
Responsive rendering|sizeCanvas makeChartLayout queueRender|Redraw chart and lower pane at the available size
Demo session generation|buildDemoSession seeded|Create repeatable sample data locally
Shared price and time axes|drawAxes grid|Align the layers within the terminal only
Label placement|drawLabels overlap|Reduce collisions between level labels
Footprint dialog close|footprintDialog|Return from the detail table
Settings dialog close|settingsDialog|Dismiss chart settings
Help dialog close|helpDialog|Dismiss the control guide"""


def extend_flow(rows):
    from collections import Counter
    source = json.loads((OUT/'ORB_SOURCE_OCCURRENCES.json').read_bytes())
    refs = {}
    for entry in source['occurrences']:
        if entry['relative_path'] == SCREEN:
            refs.setdefault(entry['function_name'], []).append(entry['line'])
    desk = UI+'OrbDesk.tsx'
    paths = [SCREEN, desk, UI+'desk.css']
    hashes = {p:sha(p) for p in paths}
    keys = next(x for x in rows if x['feature_id']=='D03.01')
    for n, line in enumerate(CATALOG.splitlines(),1):
        name, symbols, purpose = line.split('|')
        host = n <= 3
        loc = [i for sym in symbols.split() for i in refs.get(sym, [])]
        if host:
            loc = [i for i,s in enumerate(Path(desk).read_text(encoding='utf8').splitlines(),1) if 'setChartView(view)' in s]
        assert loc, name
        blocked = name == 'Export session JSON'
        reason = ('Download blocked by iframe sandbox. Standalone export exists.' if blocked else
                  'Local view. No Dhan feed, shared ORB replay or order permission.')
        row = {k:[] if isinstance(v,list) else 'Not applicable' for k,v in keys.items()}
        row.update(feature_id=f'D03.OF{n:02}', parent_id='D03', feature_name=name,
                   purpose=purpose, approved_scope='Order Flow · local preview', inventory_kind='Order Flow',
                   required_or_optional='optional', requirement_ids=['5','6','12','16'],
                   frontend_path=desk if host else SCREEN, frontend_symbol=symbols, frontend_component='OrbDesk' if host else 'Quantum Order Flow',
                   frontend_event=name, frontend_status='IMPLEMENTED', backend_status='NOT_APPLICABLE',
                   backend_engine='Browser only', data_status='LOCAL', data_source='Local view' if host else 'Simulated ES or imported JSON',
                   data_freshness_rule='Independent replay cursor', storage_owner='Browser memory',
                   permission_requirement='Local demo only', capability_status='SIMULATED',
                   data_transformation=purpose, connection_status='RESTRICTED' if blocked else 'LOCAL_UI',
                   verification_status='PARTIAL',overall_status='BLUE' if blocked else 'AMBER',
                   status_reason=reason,blocker=reason,blocker_category='Local scope',missing_work='Live data and synchronized replay outside this scope',
                   next_action='Verify with an approved recording before market use.',risk_level='Research only',estimated_scope='Local UI',
                   acceptance_criteria=purpose,verification_method='Source inventory and scoped browser checks',
                   runtime_observation='See receipt for the subset exercised. Individual numerical accuracy remains unverified.',
                   test_paths=['scripts/orb-checks/order-flow.cjs'],test_results='Source located. See scoped receipt.',
                   evidence_paths=['docs/fable/orb-integration/ORB_ORDER_FLOW.json'],
                   dependency_paths=paths,dependency_hashes=hashes,dependency_ids=[],
                   last_verified_at=None,verified_revision='8f9a788d40bd73c94bee1c06bf472759d087f4c4',
                   working_tree_identity=hashes[SCREEN],completed_work=purpose,source_lines=sorted(set(loc)),
                   queue='H' if blocked else 'F')
        rows.append(row)
    panel = next(r for r in rows if r['feature_id']=='D03')
    kids = [r for r in rows if r['parent_id']=='D03']
    panel['dependency_ids'] = [r['feature_id'] for r in kids]
    panel['child_counts'] = dict(Counter(r['overall_status'] for r in kids))
