#!/usr/bin/env python3
"""Build a source-only reconciliation for the Stock App chart indicator menu.

The script deliberately does not import the legacy Stock App server.  Importing
that application starts a scheduler and has unrelated data/network dependencies.
It reads the menu and registries as syntax, then records what an ORB adapter may
offer without changing permission or paper-guidance policy.
"""
from __future__ import annotations

import argparse
import ast
import csv
import hashlib
import json
import re
from collections.abc import Iterable
from datetime import datetime, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "fable" / "orb-integration"
DEFAULT_STOCK_APP = Path(r"D:\Projects\trading-platforms\stock-app")


def source_hash(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ast_list(path: Path, name: str) -> list[str]:
    tree = ast.parse(path.read_text(encoding="utf-8-sig"), filename=str(path))
    for item in tree.body:
        if isinstance(item, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in item.targets):
            value = ast.literal_eval(item.value)
            if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
                raise ValueError(f"{path}: {name} is not a string list")
            return value
    raise ValueError(f"{path}: missing {name}")


def ast_dict_keys(path: Path, name: str) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8-sig"), filename=str(path))
    for item in tree.body:
        target_matches = (
            isinstance(item, ast.Assign)
            and any(isinstance(t, ast.Name) and t.id == name for t in item.targets)
        ) or (
            isinstance(item, ast.AnnAssign)
            and isinstance(item.target, ast.Name)
            and item.target.id == name
        )
        if target_matches:
            value = item.value
            if not isinstance(value, ast.Dict):
                raise ValueError(f"{path}: {name} is not a dictionary")
            keys = []
            for key in value.keys:
                if not isinstance(key, ast.Constant) or not isinstance(key.value, str):
                    raise ValueError(f"{path}: non-string {name} key")
                keys.append(key.value)
            return set(keys)
    raise ValueError(f"{path}: missing {name}")


def optional_ast_dict_keys(path: Path, name: str) -> set[str]:
    """A historical external wrapper may predate its named registry."""
    try:
        return ast_dict_keys(path, name)
    except ValueError as error:
        if "missing" not in str(error):
            raise
        return set()


def js_block(text: str, const_name: str) -> str:
    match = re.search(rf"const\s+{re.escape(const_name)}\s*=\s*\{{", text)
    if not match:
        raise ValueError(f"missing JavaScript constant {const_name}")
    start = text.find("{", match.start())
    depth = 0
    quote: str | None = None
    escaped = False
    for index in range(start, len(text)):
        char = text[index]
        if quote:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
            continue
        if char in "'\"`":
            quote = char
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return text[start + 1:index]
    raise ValueError(f"unterminated JavaScript constant {const_name}")


def chart_menu(path: Path) -> dict[str, dict[str, str | bool]]:
    block = js_block(path.read_text(encoding="utf-8-sig"), "INDICATORS")
    entry = re.compile(
        r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*\{\s*label\s*:\s*'([^']*)'\s*,\s*category\s*:\s*'([^']*)'\s*,\s*color\s*:\s*'([^']*)'\s*,\s*active\s*:\s*(true|false)",
        re.MULTILINE,
    )
    result = {
        match.group(1): {
            "label": match.group(2),
            "category": match.group(3),
            "color": match.group(4),
            "default_active": match.group(5) == "true",
        }
        for match in entry.finditer(block)
    }
    if len(result) < 80:
        raise ValueError(f"only {len(result)} menu records parsed")
    return result


def js_aliases(path: Path) -> dict[str, str]:
    block = js_block(path.read_text(encoding="utf-8-sig"), "INDICATOR_BACKEND_KEYS")
    return dict(re.findall(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*'([^']+)'", block, flags=re.MULTILINE))


def promoted_ids(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8-sig"), filename=str(path))
    for item in tree.body:
        if isinstance(item, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "REAL_RUNTIME_PROMOTED_INDICATORS" for t in item.targets):
            return set(ast.literal_eval(item.value))
    raise ValueError("missing REAL_RUNTIME_PROMOTED_INDICATORS")


def dependency_for(identifier: str, category: str) -> str:
    if identifier in {"hp", "curves", "trendlines", "horizontalsr", "elliottwave"}:
        return "30 or more closed OHLCV bars and local Stock App detectors."
    if identifier.startswith("pta_"):
        return "OHLCV. pandas-ta marker implementation may have its own dependency."
    if identifier.startswith("si_"):
        return "OHLCV. See the named self_indc wrapper and its external library dependency."
    if identifier in {"vp", "vwap", "obv", "mfi"} or category == "volume":
        return "OHLCV with usable positive volume."
    return "OHLCV closed candles."


def render_for(identifier: str, category: str) -> str:
    if identifier in {"rsi", "macd", "stoch", "cci", "wr", "adx", "atr", "mfi", "aroon", "fisher", "pta_rsx", "pta_fisher_sig", "pta_kdj", "pta_tsi", "pta_zscore", "pta_skew", "pta_log_ret", "pta_ebsw", "pta_dsp"}:
        return "sub-pane"
    if identifier in {"ma", "ema", "supertrend", "psar", "trf", "bb", "keltner", "vwap", "pivot", "fib", "donchian", "hma"}:
        return "price-overlay"
    if identifier in {"hp", "curves", "trendlines", "horizontalsr", "elliottwave"}:
        return "external-overlay"
    if identifier.startswith(("si_", "pta_")) or category in {"pattern", "smc"}:
        return "adapter-defined marker, level, overlay or sub-pane"
    return "chart-defined"


def source_display(path: Path) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return path.as_posix()


def write_csv(path: Path, rows: Iterable[dict[str, object]]) -> None:
    rows = list(rows)
    fields = [
        "id", "display_name", "original_chart_menu", "original_chart_menu_ids", "orb_chart_menu_current", "orb_chart_menu_target", "registered", "promoted_for_snapshot_runtime",
        "backend_key", "calculation_source", "required_input_and_dependencies", "chart_rendering_type",
        "current_runtime_availability", "verification_result", "remaining_blocker", "category", "source_provenance",
    ]
    with path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--stock-app-root", type=Path, default=DEFAULT_STOCK_APP)
    parser.add_argument("--observations", type=Path, help="Directory with chart-calculations.json and chart-smoke.json")
    args = parser.parse_args()
    statuses, exercise = {}, {}
    if args.observations:
        statuses = json.loads((args.observations / "chart-calculations.json").read_text(encoding="utf8"))["statuses"]
        exercise = json.loads((args.observations / "chart-smoke.json").read_text(encoding="utf8"))
        assert set(statuses)==set(exercise) and len(exercise)==124
    stock_root = args.stock_app_root.resolve()
    chart = stock_root / "static" / "index.html"
    server = stock_root / "server.py"
    readiness = ROOT / "apps/api/app/behavior/runtime_readiness.py"
    adapter = ROOT / "apps/api/app/behavior/real_indicator_adapter.py"
    app_self = ROOT / "apps/api/app/vendor/stock_app/shared/indicators/self_indc.py"
    app_pta = ROOT / "apps/api/app/vendor/stock_app/shared/indicators/pta_signal_markers.py"
    ext_self = stock_root / "shared/indicators/self_indc.py"
    ext_pta = stock_root / "shared/indicators/pta_signal_markers.py"
    needed = [chart, server, readiness, adapter, app_self, app_pta, ext_self, ext_pta]
    missing = [str(p) for p in needed if not p.is_file()]
    if missing:
        raise SystemExit("missing required source:\n" + "\n".join(missing))
    def registry(path, name):
        for node in ast.parse(path.read_text(encoding="utf8")).body:
            if isinstance(node, (ast.Assign, ast.AnnAssign)) and isinstance(node.value, ast.Dict):
                target = node.targets[0] if isinstance(node,ast.Assign) else node.target
                if getattr(target,"id","") == name:
                    return {k.value:v for k,v in zip(node.value.keys,node.value.values)}
        return {}
    custom = registry(app_self,"SELF_INDC_REGISTRY")
    markers = registry(ext_pta,"PTA_SIGNAL_REGISTRY")
    menu = chart_menu(chart)
    aliases = js_aliases(chart)
    # The original API normalizes this alias after its JS client.
    aliases["si_rsidiv"]="si_rsi_div"
    self_groups = set(ast_list(readiness, "SELF_INDICATOR_GROUPS"))
    pta_groups = set(ast_list(readiness, "PTA_MARKER_GROUPS"))
    registered = self_groups | pta_groups
    promoted = promoted_ids(adapter)
    vendor_sets = {
        "app_self": ast_dict_keys(app_self, "SELF_INDC_REGISTRY"),
        "app_pta": ast_dict_keys(app_pta, "PTA_SIGNAL_REGISTRY"),
        "external_self": optional_ast_dict_keys(ext_self, "SELF_INDC_REGISTRY"),
        "external_pta": optional_ast_dict_keys(ext_pta, "PTA_SIGNAL_REGISTRY"),
    }
    # An original menu alias such as ``fmfm300`` must not become a second
    # indicator beside its canonical backend key ``si_fmfm300``.
    menu_by_backend: dict[str, list[tuple[str, dict[str, str | bool]]]] = {}
    for menu_id, record in menu.items():
        menu_by_backend.setdefault(aliases.get(menu_id, menu_id), []).append((menu_id, record))
    rows: list[dict[str, object]] = []
    all_ids = sorted(set(menu_by_backend) | registered)
    for canonical in all_ids:
        menu_records = menu_by_backend.get(canonical, [])
        item, menu_record = menu_records[0] if menu_records else (canonical, None)
        is_registered = canonical in registered
        in_external_registry = canonical in vendor_sets["external_self"] or canonical in vendor_sets["external_pta"]
        in_app_registry = canonical in vendor_sets["app_self"] or canonical in vendor_sets["app_pta"]
        category = str(menu_record["category"]) if menu_record else "registered-only"
        if canonical.startswith("si_"):
            source = "apps/api/app/vendor/stock_app/shared/indicators/self_indc.py::compute_selected"
        elif canonical.startswith("pta_"):
            source = "apps/api/app/vendor/stock_app/shared/indicators/pta_signal_markers.py::compute_selected"
        elif item in {"hp", "curves", "trendlines", "horizontalsr", "elliottwave"}:
            source = "scripts/stock_chart_patterns.py::"+dict(hp="harmonics",curves="curves",trendlines="trendlines",horizontalsr="horizontal_sr",elliottwave="elliott_wave")[item]
        else:
            source = "D:/Projects/trading-platforms/stock-app/server.py::_compute_single_indicator"
        if menu_record and item in {"hp", "curves", "trendlines", "horizontalsr", "elliottwave"}:
            availability = "SEPARATE_EXTERNAL_ROUTE"
            verification = "SOURCE_ONLY"
            blocker = "The original chart calls a separate server route. It cannot be claimed as ORB-snapshot data yet."
        elif is_registered and canonical in promoted:
            availability = "REGISTERED_AND_PROMOTED"
            verification = "SOURCE_ONLY"
            blocker = "Requires adapter calculation and selected-snapshot runtime check. Display never grants trade authority."
        elif is_registered:
            availability = "REGISTERED_NOT_PROMOTED"
            verification = "SOURCE_ONLY"
            blocker = "Registered output is retained as disabled until its input, runtime status and rendering are checked."
        elif menu_record:
            availability = "MENU_ONLY_PENDING_ADAPTER"
            verification = "SOURCE_ONLY"
            blocker = "Original chart menu source found. Local ORB adapter and data-equivalence check are pending."
        else:
            availability = "UNKNOWN"
            verification = "UNVERIFIED"
            blocker = "No current chart or registry source found."
        label = str(menu_record["label"]) if menu_record else canonical.replace("_", " ") + " · registered"
        render = render_for(item,category)
        dependency = dependency_for(canonical,category) + " Stock App Python environment with numpy and pandas."
        if canonical in custom:
            args_meta = custom[canonical].args
            render = args_meta[3].value
            source = source.replace("compute_selected", ast.unparse(args_meta[4]))
            if not menu_record:
                label = args_meta[1].value
        elif canonical in markers:
            render = "signal markers"
            source = source_display(ext_pta) + "::" + ast.unparse(markers[canonical])
        elif canonical in {"ma","rsi","macd","trf","bb","ema","vwap"}:
            source = source_display(server)+"::_compute_base_indicators"
        elif canonical in {"hma","donchian","mfi","aroon","fisher","cdl"}:
            source = source_display(server)+"::_compute_pta_home_overlays → shared/indicators/pta.py::"+dict(hma="hma_line",donchian="donchian",mfi="mfi_line",aroon="aroon_lines",fisher="fisher_line",cdl="cdl_patterns")[canonical]
            dependency += " pandas-ta-classic."
        render = {"smc":"structure overlay","vp":"volume profile","cdl":"pattern markers","zigzag":"line","obv":"sub-pane"}.get(canonical,render)
        if canonical in {"si_cpr","si_cpr_v4","si_mp_va"}:dependency+=" Verified full prior session required."
        if canonical in {"si_kc_pyti","si_sar_tapy","si_chandelier","si_mp_va","si_pta_cdl"}:
            dependency+=" "+dict(si_kc_pyti="pyti",si_sar_tapy="ta-py",si_chandelier="finta",si_mp_va="py-market-profile",si_pta_cdl="TA-Lib")[canonical]
        if canonical in {"si_harmonic","si_har_zz","si_mp_va","si_curve","si_hybrid_ml","si_fib","si_zz_swing","si_chandelier"}:
            render="signal markers"
        if canonical=="si_vwap_conf":render="price overlay lines"
        if canonical in statuses:
            obs=exercise[canonical]
            availability=statuses[canonical]
            verification="Selected and removed in chart" if canonical!="ma" else "Default MA checked at replay cursor"
            if availability == "AVAILABLE" and obs["active"] and not obs["notice"] and not obs["errors"]:
                blocker="Value accuracy and visual details not individually certified."
            else:
                blocker=obs["notice"] or str(obs["errors"]) or "No usable data"
                verification+=" · no usable output or error"
            if availability=="EMPTY_OUTPUT":
                verification="Selected and removed. No current event."
                blocker="No current marker. See the comparison run on independent INFY history in the repair evidence."
            if canonical in {"hp","curves","trendlines","horizontalsr","elliottwave"}:
                blocker="Chart geometry only. Independent ML scoring and trade detail panels are not bound to this snapshot."

            if availability=="NEEDS_PREVIOUS_SESSION":
                blocker="Select 800 rows or CSV with a complete prior session."
            if obs["panes"]:render="sub-pane"
        elif canonical=="si_flowscope":
            availability,verification,blocker="BLOCKED_BY_POLICY","Disabled","Constant placeholder is blocked by runtime_readiness.py."
        elif canonical=="si_pta_cdl":
            availability,verification,blocker="MISSING_TALIB","Disabled","The existing engulfing wrapper needs TA-Lib."
        elif not menu_record:
            availability,verification,blocker="NO_RENDERER","Disabled","No original chart renderer for this registered group."
        elif exercise:
            verification="Disabled"
        rows.append({
            "id": canonical,
            "display_name": label,
            "original_chart_menu": bool(menu_records),
            "original_chart_menu_ids": [raw_id for raw_id, _ in menu_records],
            "orb_chart_menu_current": bool(exercise),
            "orb_chart_menu_target": "selectable" if canonical in statuses else "disabled" if exercise else "unverified",
            "registered": is_registered,
            "promoted_for_snapshot_runtime": canonical in promoted,
            "backend_key": canonical,
            "calculation_source": source,
            "required_input_and_dependencies": dependency,
            "chart_rendering_type": render,
            "current_runtime_availability": availability,
            "verification_result": verification,
            "remaining_blocker": blocker,
            "category": category,
            "source_provenance": "external chart menu" if menu_record else "runtime readiness inventory",
            "external_registry_present": in_external_registry,
            "app_registry_present": in_app_registry,
            "default_active": bool(menu_record and menu_record["default_active"]),
            "color": menu_record["color"] if menu_record else None,
        })
    OUT.mkdir(parents=True, exist_ok=True)
    menu_doc = {
        "schema_version": "orb-chart-menu.v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scope": "Historical RELIANCE 375 x 1m, with preceding verified session where needed. AVAILABLE means nonempty payload only. Display never grants trade authority." if exercise else "Source reconciliation only.",
        "source": {
            "chart": source_display(chart), "chart_sha256": source_hash(chart),
            "server": source_display(server), "server_sha256": source_hash(server),
            "runtime_readiness": source_display(readiness), "runtime_readiness_sha256": source_hash(readiness),
        },
        "counts": {
            "original_menu": len(menu), "original_menu_canonical": len(menu_by_backend), "registered_groups": len(registered), "self_groups": len(self_groups),
            "pta_groups": len(pta_groups), "combined_discoverable": len(rows),
            "menu_and_registered": sum(bool(r["original_chart_menu"] and r["registered"]) for r in rows),
            "registered_only": sum(bool(not r["original_chart_menu"] and r["registered"]) for r in rows),
            "menu_only": sum(bool(r["original_chart_menu"] and not r["registered"]) for r in rows),
            "promoted": sum(bool(r["promoted_for_snapshot_runtime"]) for r in rows),
        },
        "items": rows,
    }
    (OUT / "ORB_CHART_MENU.json").write_text(json.dumps(menu_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    write_csv(OUT / "ORB_CHART_INDICATORS.csv", rows)
    print(json.dumps(menu_doc["counts"], sort_keys=True))


if __name__ == "__main__":
    main()
