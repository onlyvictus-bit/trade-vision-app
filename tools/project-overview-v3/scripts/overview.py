#!/usr/bin/env python3
"""Deterministic, offline Project Overview v3 generator.

This tool intentionally separates: what Git can inventory, what bytes were
mechanically read, what legacy documents *claim*, and what this audit verifies.
It never updates a review baseline during ``build``.
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path, PurePosixPath

SCHEMA = "project-overview/3.0"
VERSION = "3.0.0"
SENSITIVE = re.compile(r"(^|/)(\.env(?:\.|$)|.*(?:secret|credential|password|token|private[_-]?key).*)", re.I)
MARKDOWN = (".md", ".mdx", ".markdown")
LINK = re.compile(r"!?\[[^\]]*\]\(([^)#?\s]+)(?:[?#][^)]*)?\)")
URL = re.compile(r"https?://[^\s)]+")


class OverviewError(RuntimeError):
    pass


def utcnow() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def sha256(data: bytes | str) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def canonical(obj) -> bytes:
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


def atomic_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    encoded = json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False, prefix=".tmp-") as fh:
        fh.write(encoded)
        name = fh.name
    os.replace(name, path)


def read_json(path: Path, default=None):
    if not path.exists():
        return default
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


def git(repo: Path, *args: str, raw=False) -> bytes | str:
    command = ["git", "-c", f"safe.directory={repo.as_posix()}", "-C", str(repo), *args]
    result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise OverviewError("git " + " ".join(args) + ": " + result.stderr.decode("utf-8", "replace").strip())
    return result.stdout if raw else result.stdout.decode("utf-8", "replace").strip()


def git_optional(repo: Path, *args: str) -> str | None:
    try:
        return git(repo, *args)
    except OverviewError:
        return None


def parse_ls_tree(raw: bytes) -> list[dict]:
    entries = []
    for part in raw.split(b"\0"):
        if not part:
            continue
        left, path = part.split(b"\t", 1)
        mode, typ, oid = left.decode("ascii").split(" ", 2)
        entries.append({"path": path.decode("utf-8", "surrogateescape"), "mode": mode, "type": typ, "object_id": oid})
    return entries


def direct_tree_inventory(repo: Path) -> list[dict]:
    return parse_ls_tree(git(repo, "ls-tree", "-r", "-t", "-z", "--full-tree", CURRENT_REVISION or "HEAD", raw=True))


def recursive_tree_inventory(repo: Path) -> list[dict]:
    """Independent walk of each tree object; reconciliation checks path/type/OID/mode."""
    root = git(repo, "rev-parse", "HEAD^{tree}")
    output: list[dict] = []
    seen_trees: set[tuple[str, str]] = set()

    def walk(tree: str, prefix: str) -> None:
        marker = (tree, prefix)
        if marker in seen_trees:
            return
        seen_trees.add(marker)
        for item in parse_ls_tree(git(repo, "ls-tree", "-z", tree, raw=True)):
            full = prefix + item["path"]
            row = {**item, "path": full}
            output.append(row)
            if item["type"] == "tree":
                walk(item["object_id"], full + "/")
    walk(root, "")
    return output


def identity_set(entries: list[dict]) -> set[tuple[str, str, str, str]]:
    return {(x["path"], x["mode"], x["type"], x["object_id"]) for x in entries}


def blob_bytes(repo: Path, oid: str) -> bytes:
    return git(repo, "cat-file", "blob", oid, raw=True)


def safe_legacy(value):
    """Keep normal legacy material, suppress values keyed as secrets from browser data."""
    if isinstance(value, dict):
        return {str(k): ("[redacted]" if SENSITIVE.search(str(k)) else safe_legacy(v)) for k, v in value.items()}
    if isinstance(value, list):
        return [safe_legacy(v) for v in value]
    return value


def locator(path: str, oid: str, line: int | None = None) -> dict:
    result = {"path": path, "object_id": oid, "revision": CURRENT_REVISION, "locator": "whole-file" if not line else f"line:{line}"}
    return result


def status_pair(item: dict) -> tuple[str, str]:
    work = item.get("work_status", item.get("workStatus", item.get("status", "Unknown")))
    evidence = item.get("evidence_status", item.get("evidenceStatus", "document only"))
    # A status printed in a document is still document-only unless independently observed.
    if not isinstance(evidence, str) or not evidence.strip():
        evidence = "document only"
    if not isinstance(work, str) or not work.strip():
        work = "Unknown"
    return work, evidence


def stable_id(kind: str, value: object, used: set[str]) -> str:
    basis = canonical(value)
    stem = re.sub(r"[^a-z0-9]+", "-", kind.lower()).strip("-") or "record"
    candidate = f"{stem}-{sha256(basis)[:16]}"
    increment = 2
    while candidate in used:
        candidate = f"{stem}-{sha256(basis)[:16]}-{increment}"
        increment += 1
    used.add(candidate)
    return candidate


def legacy_records(legacy: dict) -> list[dict]:
    records, used = [], set()
    mapping = (("documents", "document"), ("nodes", "feature"), ("tasks", "task"), ("findings", "finding"),
               ("negEvidence", "observation"), ("unknowns", "unknown"), ("consolidation", "decision"),
               ("pythonModules", "component"), ("folders", "component"), ("countReconciliation", "observation"), ("similarity", "observation"), ("changedSinceLastReview", "observation"))
    for key, kind in mapping:
        values = legacy.get(key, [])
        if not isinstance(values, list):
            continue
        for index, item in enumerate(values):
            raw = item if isinstance(item, dict) else {"value": item}
            work, evidence = status_pair(raw)
            title = str(raw.get("title", raw.get("name", raw.get("label", raw.get("path", raw.get('file',raw.get('t', f"{key} {index + 1}")))))))
            source = raw.get("path", raw.get("file", raw.get("source")))
            refs = [{"path": str(source), "revision": "legacy-import", "locator": "legacy-state"}] if source else []
            records.append({
                "id": stable_id(kind, {"key": key, "index": index, "raw": raw}, used), "kind": kind,
                "title": title, "area": str(raw.get("area", "ORB" if "orb" in title.lower() else "Project")),
                "purpose": str(raw.get("purpose", raw.get("meaning", raw.get("description", raw.get('role',raw.get('function',raw.get('evNote',raw.get('d',"Imported legacy record; wording is not independently verified.")))))))),
                "example": str(raw.get("example", "")), "work_status": work, "evidence_status": evidence,
                "read_status": "imported_legacy", "readiness": str(raw.get("readiness", "unknown")),
                "source_refs": refs, "dependencies": list(raw.get("dependencies", [])) if isinstance(raw.get("dependencies", []), list) else [],
                "legacy_pointer": f"{key}[{index}]"
            })
    return records


def line_number(text: str, start: int) -> int:
    return text.count("\n", 0, start) + 1


def parse_markdown(repo: Path, inventory: list[dict]) -> tuple[dict, list[dict], list[dict], list[dict]]:
    path_rows = {row["path"]: row for row in inventory}
    content: dict[str, dict] = {}
    queue, relationships, conflicts = [], [], []
    for row in inventory:
        path = row["path"]
        is_md = row["type"] == "blob" and path.lower().endswith(MARKDOWN)
        if not is_md:
            continue
        q = {"id": f"read-{row['object_id'][:16]}", "path": path, "object_id": row["object_id"], "expected_bytes": None,
             "completed_intervals": [], "status": "queued", "content_hash": None, "error": None}
        if SENSITIVE.search(path):
            q.update(status="skipped_sensitive", error="Path matched sensitive-data policy")
            queue.append(q); continue
        try:
            data = blob_bytes(repo, row["object_id"])
            text = data.decode("utf-8")
            q.update(status="mechanically_read", expected_bytes=len(data), completed_intervals=[[0, len(data)]], content_hash=sha256(data),
                     line_count=text.count("\n") + (1 if text else 0))
            content[path] = {"text": text, "bytes": data, "row": row}
        except Exception as exc:  # covered in fixture checks; real Git failures remain explicit.
            q.update(status="unreadable", error=f"{type(exc).__name__}: {exc}")
        queue.append(q)
    # Links and lightly structured candidate conflicts are derived, not proof.
    for path, source in content.items():
        text, row = source["text"], source["row"]
        for match in LINK.finditer(text):
            raw_target = match.group(1).replace("\\", "/")
            target = str((PurePosixPath(path).parent / raw_target))
            target = str(PurePosixPath(target))
            if target.startswith("../"):
                relationships.append({"from": path, "to": raw_target, "label": "markdown-link", "origin": "mechanically_detected", "status": "out_of_scope"})
            elif target in path_rows:
                relationships.append({"from": path, "to": target, "label": "markdown-link", "origin": "mechanically_detected", "status": "resolved", "source_ref": locator(path, row["object_id"], line_number(text, match.start()))})
            else:
                relationships.append({"from": path, "to": target, "label": "markdown-link", "origin": "mechanically_detected", "status": "broken", "source_ref": locator(path, row["object_id"], line_number(text, match.start()))})
        # Exact table-style values for same key with opposite values are candidates only.
        seen: dict[str, set[str]] = defaultdict(set)
        for match in re.finditer(r"^\s*[-*]?\s*([A-Za-z][\w /-]{2,60})\s*:\s*(yes|no|true|false|pass|fail)\b", text, re.I | re.M):
            seen[match.group(1).strip().lower()].add(match.group(2).lower())
        for key, values in sorted(seen.items()):
            if len(values) > 1:
                conflicts.append({"id": f"candidate-{sha256(path + key)[:16]}", "kind": "candidate_text_conflict", "status": "candidate",
                                  "subject": key, "values": sorted(values), "source_refs": [locator(path, row["object_id"])],
                                  "note": "Same Markdown file has opposed structured-looking values; human scope/time review required."})
    return content, queue, relationships, conflicts


def find_cycles(relationships: list[dict]) -> list[dict]:
    graph: dict[str, list[str]] = defaultdict(list)
    for edge in relationships:
        if edge.get("status") == "resolved": graph[edge["from"]].append(edge["to"])
    cycles, active, done, stack = [], set(), set(), []
    def dfs(node):
        if node in active:
            at = stack.index(node)
            cycle = stack[at:] + [node]
            token = " -> ".join(cycle)
            cycles.append({"id": f"cycle-{sha256(token)[:16]}", "kind": "dependency_cycle", "status": "candidate", "path": cycle,
                           "note": "Mechanical link cycle; it is not automatically a design defect."})
            return
        if node in done: return
        active.add(node); stack.append(node)
        for child in sorted(graph[node]): dfs(child)
        stack.pop(); active.remove(node); done.add(node)
    for node in sorted(graph): dfs(node)
    unique = {item["id"]: item for item in cycles}
    return list(unique.values())


def collect_adapters(inventory: list[dict]) -> list[dict]:
    paths = [row["path"].lower() for row in inventory]
    answer = []
    for name in ("Groma", "Backlog"):
        markers = [p for p in paths if name.lower() in p][:20]
        answer.append({"name": name, "mode": "read-only import adapter", "availability": "markers_found" if markers else "absent_or_not_detected",
                       "status": "unknown" if not markers else "unverified", "markers": markers,
                       "last_successful_refresh": None, "validation_error": "No configured live adapter was executed by this offline build."})
    return answer


def diff_since(repo: Path, baseline: str | None, head: str) -> dict:
    if not baseline:
        return {"baseline": None, "baseline_state": "none", "entries": [], "summary": "No confirmed review baseline."}
    if git_optional(repo, "cat-file", "-e", baseline + "^{commit}") is None:
        return {"baseline": baseline, "baseline_state": "unavailable_in_local_history", "entries": [], "summary": "Baseline commit is unavailable in this shallow source checkout."}
    raw = git(repo, "diff", "--name-status", "-z", baseline, head, raw=True)
    parts = [x.decode("utf-8", "surrogateescape") for x in raw.split(b"\0") if x]
    entries, index = [], 0
    while index < len(parts):
        status = parts[index]; index += 1
        if status.startswith("R") or status.startswith("C"):
            if index + 1 > len(parts): break
            old, new = parts[index], parts[index + 1]; index += 2
            entries.append({"status": status, "old_path": old, "path": new})
        else:
            if index >= len(parts): break
            entries.append({"status": status, "path": parts[index]}); index += 1
    return {"baseline": baseline, "baseline_state": "available", "entries": entries, "summary": f"{len(entries)} changed paths relative to explicit baseline."}


def validate_intervals(queue: list[dict]) -> list[str]:
    problems = []
    for item in queue:
        if item.get("status") != "mechanically_read": continue
        intervals = sorted(item.get("completed_intervals", []))
        cursor = 0
        for start, end in intervals:
            if start != cursor or end < start: problems.append(f"{item['path']}: missing or overlapping byte interval")
            cursor = end
        if cursor != item.get("expected_bytes"): problems.append(f"{item['path']}: incomplete read coverage")
    return problems


def validate_project(data: dict) -> list[str]:
    errors = []
    if data.get("schema") != SCHEMA: errors.append("schema mismatch")
    inventory = data.get("inventory", [])
    identities = [(x.get("path"), x.get("mode"), x.get("type"), x.get("object_id")) for x in inventory]
    if len(identities) != len(set(identities)): errors.append("duplicate inventory identity")
    record_ids = [x.get("id") for x in data.get("records", [])]
    if len(record_ids) != len(set(record_ids)): errors.append("duplicate record id")
    if len(data.get("next_action", {})) == 0: errors.append("missing next action")
    if (data.get("checkpoint", {}).get("confirmed_review") or {}).get("commit") == data.get("snapshot", {}).get("commit") and not (data.get("checkpoint", {}).get("confirmed_review") or {}).get("explicit_confirmation"):
        errors.append("impossible: baseline equals head without explicit confirmation")
    errors.extend(validate_intervals(data.get("coverage", {}).get("queue", [])))
    return errors


def source_snapshot(repo: Path) -> dict:
    head = git(repo, "rev-parse", "HEAD")
    tree = git(repo, "rev-parse", "HEAD^{tree}")
    shallow = git(repo, "rev-parse", "--is-shallow-repository") == "true"
    return {"repo_path": str(repo.resolve()), "commit": head, "tree": tree, "branch": git(repo, "branch", "--show-current") or "detached",
            "scan_time": utcnow(), "timezone": "UTC", "history": "shallow" if shallow else "available", "local_changes": git(repo, "status", "--porcelain").splitlines(),
            "source_access": "local_git_checkout"}


def generate(repo: Path, legacy_path: Path, out: Path) -> dict:
    if not (repo / ".git").exists(): raise OverviewError(f"Not a Git worktree: {repo}")
    legacy = read_json(legacy_path)
    if not isinstance(legacy, dict): raise OverviewError("Legacy state must be a JSON object")
    global CURRENT_REVISION, BUILD_OUT
    snapshot = source_snapshot(repo)
    CURRENT_REVISION = snapshot["commit"]
    BUILD_OUT = out
    atomic_json(out/'private/source-access.json',{'repository':'onlyvictus-bit/trade-vision-app','checkout':str(repo.resolve()),'snapshot':snapshot,'remote_url':git_optional(repo,'remote','get-url','origin'),'untracked_paths':[p.decode('utf-8','surrogateescape') for p in git(repo,'ls-files','--others','--exclude-standard','-z',raw=True).split(b'\0') if p],'limits':'Ignored files and empty directories are outside Git enumeration; no untracked contents copied.'})
    direct, recursive = direct_tree_inventory(repo), recursive_tree_inventory(repo)
    direct_set, recursive_set = identity_set(direct), identity_set(recursive)
    reconcile = {"direct_entries": len(direct), "recursive_entries": len(recursive), "missing_from_recursive": sorted(direct_set - recursive_set),
                 "extra_in_recursive": sorted(recursive_set - direct_set), "exact_set_match": direct_set == recursive_set}
    if not reconcile["exact_set_match"] or len(direct_set)!=len(direct) or len(recursive_set)!=len(recursive): raise OverviewError("Tree enumeration reconciliation failed; output not written")
    inventory = sorted(direct, key=lambda x: (x["path"], x["type"], x["object_id"]))
    object_metadata(repo,inventory)
    content, queue, relationships, conflicts = parse_markdown(repo, inventory)
    relationships.extend({"from": a.get("from", a.get("source", "legacy")), "to": a.get("to", a.get("target", "unknown")),
                          "label": a.get("type", "legacy-edge"), "origin": "legacy_import", "status": "unverified"}
                         for a in legacy.get("edges", []) if isinstance(a, dict))
    conflicts.extend(find_cycles(relationships))
    records = legacy_records(legacy)
    # A traceable, conservative pilot record is injected only where source occurrence exists.
    for path, item in content.items():
        if "TV-ORB-003" in item["text"]:
            records.append({"id": "requirement-tv-orb-003", "kind": "requirement", "title": "TV-ORB-003", "area": "ORB",
                            "purpose": "Requirement occurrence located mechanically; semantic trace remains unreviewed in this build.", "example": "A promotion should be rejected when proof prerequisites are missing.",
                            "work_status": "reported complete", "evidence_status": "document only", "read_status": "mechanically_read", "readiness": "unknown",
                            "source_refs": [locator(path, item["row"]["object_id"], item["text"].index("TV-ORB-003") and line_number(item["text"], item["text"].index("TV-ORB-003")))], "dependencies": []})
            break
    checkpoint_path = out / "private" / "checkpoint.json"
    previous = read_json(checkpoint_path, {}) or {}
    confirmed = previous.get("confirmed_review") if isinstance(previous.get("confirmed_review"), dict) else None
    # The legacy last-reviewed value is imported separately and is explicitly not a user confirmation.
    if confirmed and confirmed.get("commit"):
        changes = diff_since(repo, confirmed["commit"], snapshot["commit"])
        next_action = {"title": "Review current changes after the confirmed baseline", "reasons": [changes["summary"], "A confirmed baseline exists but may be behind the latest scan."],
                       "finish_condition": "Inspect the listed changes and explicitly run end-session with the reviewed commit.", "record_id": None}
    else:
        changes = diff_since(repo, legacy.get("lastReviewedCommit"), snapshot["commit"])
        changes["legacy_imported_baseline"] = legacy.get("lastReviewedCommit")
        changes["legacy_imported_baseline_state"] = "reported_not_confirmed"
        next_action = {"title": "Confirm the current review baseline", "reasons": ["No user-confirmed stopping point was found in the isolated checkpoint.", "The legacy lastReviewedCommit is retained as reported history, not silently promoted to confirmation."],
                       "finish_condition": f"Review this snapshot and run: python scripts/overview.py end-session --out {out} --confirm-commit {snapshot['commit']}", "record_id": None}
    status_counts = Counter((x["type"] for x in inventory))
    coverage = {"queue": queue, "markdown_candidates": len(queue), "mechanically_read": sum(x["status"] == "mechanically_read" for x in queue),
                "semantic_review": 0, "unreadable": sum(x["status"] == "unreadable" for x in queue), "skipped_sensitive": sum(x["status"] == "skipped_sensitive" for x in queue),
                "definition": "mechanically_read means bytes decoded and fully interval-covered; it does not mean semantic understanding or behavioral verification."}
    project = {"schema": SCHEMA, "generator": {"name": "overview.py", "version": VERSION}, "snapshot": snapshot,
               "counts": {"tracked_entries": len(inventory), "by_git_type": dict(sorted(status_counts.items())), "records": len(records), "relationships": len(relationships), "conflicts": len(conflicts), "read_queue": len(queue)},
               "inventory": inventory, "records": records, "relationships": relationships, "conflicts": conflicts,
               "changes": changes, "checkpoint": {"confirmed_review": confirmed, "legacy_reported_last_reviewed_commit": legacy.get("lastReviewedCommit"), "latest_scan": snapshot["commit"], "last_stop": previous.get("last_stop") if previous.get("last_stop", {}).get("command") == "end-session" else None, "recovery": "private/checkpoint.json"},
               "next_action": next_action, "adapters": collect_adapters(inventory),
               "sync": {"state": "offline_generated", "last_successful_refresh": utcnow(), "warning": "This static export is not live. Run build again to scan a newer checked-out revision.", "legacy_workflow": "Imported only; no GitHub workflow was executed."},
               "coverage": coverage, "inventory_reconciliation": reconcile,
               "legacy_state": safe_legacy(copy.deepcopy(legacy)),
               "limitations": ["No application runtime, browser, API, CI, Groma, or Backlog integration was executed by this pipeline.", "Markdown byte reads are mechanical only; semantic review remains explicitly zero unless separately recorded.", "Source history is shallow; unavailable historical commits remain unavailable rather than inferred."]}
    project = augment(project, repo, out, content)
    if git(repo, 'rev-parse', 'HEAD') != snapshot['commit']:
        raise OverviewError('Source branch moved during this run; pinned content retained, export not replaced. Rebuild for a new snapshot.')
    errors = validate_project(project)
    if errors: raise OverviewError("Validation failed: " + "; ".join(errors))
    # Stable content digest deliberately excludes scan clock; immutable snapshot key includes source commit + digest.
    digest_basis = copy.deepcopy(project); digest_basis["snapshot"].pop("scan_time", None); digest_basis["sync"].pop("last_successful_refresh", None)
    digest = content_digest(project)
    project["content_digest"] = digest
    snap_id = f"{snapshot['commit'][:12]}-{digest[:16]}"
    project["snapshot_id"] = snap_id
    private = {"schema": "project-overview-checkpoint/1.0", "snapshot_id": snap_id, "latest_snapshot": snapshot, "content_digest": digest,
               "confirmed_review": confirmed, "last_stop": previous.get('last_stop') if previous.get('last_stop',{}).get('command')=='end-session' else {"command": "build", "at": utcnow(), "status": "generated", "next_command": "python scripts/overview.py verify --out ."},
               "queue_digest": sha256(canonical(queue)), "recovery_command": "python scripts/overview.py recover --out ."}
    snapshot_path=out/'private/snapshots'/f'{snap_id}.json'
    if snapshot_path.exists():
        saved=read_json(snapshot_path)
        if saved.get('content_digest')!=digest or content_digest(saved)!=digest:raise OverviewError('Immutable snapshot was changed: '+snap_id)
    else:atomic_json(snapshot_path,project)
    manifest_path=out/'private/manifests'/f"{snapshot['commit']}.json"
    manifest_entries=[{k:r[k] for k in ['path','mode','type','object_id']} for r in direct]
    manifest={'revision':snapshot['commit'],'tree':snapshot['tree'],'entries':manifest_entries,'sha256':sha256(canonical(manifest_entries))}
    if manifest_path.exists():
        if read_json(manifest_path)!=manifest:raise OverviewError('Immutable Git manifest mismatch')
    else:atomic_json(manifest_path,manifest)
    atomic_json(out / "private" / "queue.json", {"snapshot_id": snap_id, "queue": queue, "queue_digest": private["queue_digest"]})
    atomic_json(out / "private" / "checkpoint.json", private)
    atomic_json(out / "site" / "data" / "project.json", project)
    encoded = json.dumps(project, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    js = "/* Generated by scripts/overview.py; static, not live. */\nwindow.PROJECT_DATA = JSON.parse(" + json.dumps(encoded, ensure_ascii=False) + ");\n"
    (out / "site" / "data").mkdir(parents=True, exist_ok=True)
    tmp = out / "site" / "data" / ".project.js.tmp"; tmp.write_text(js, encoding="utf-8"); os.replace(tmp, out / "site" / "data" / "project.js")
    return project


def cmd_verify(out: Path) -> int:
    data = read_json(out / "site" / "data" / "project.json")
    errors = validate_project(data or {})
    checkpoint = read_json(out / "private" / "checkpoint.json", {}) or {}
    if data and data.get("content_digest") != content_digest(data): errors.append("generated content digest mismatch")
    if not checkpoint.get("content_digest"): errors.append("missing private checkpoint digest")
    if data and checkpoint.get("content_digest") != data.get("content_digest"): errors.append("static/private digest mismatch")
    result = {"schema": "project-overview-verification/1.0", "at": utcnow(), "result": "PASS" if not errors else "FAIL", "errors": errors,
              "checked": ["schema", "unique inventory identities", "unique record ids", "next action", "interval coverage", "private/static digest"]}
    atomic_json(out / "private" / "verification.json", result)
    print(json.dumps(result, indent=2))
    return 0 if not errors else 2


def cmd_end_session(out: Path, commit: str) -> int:
    checkpoint_path = out / "private" / "checkpoint.json"; checkpoint = read_json(checkpoint_path, {}) or {}
    data = read_json(out / "site" / "data" / "project.json", {}) or {}
    if not re.fullmatch(r"[0-9a-f]{7,64}", commit): raise OverviewError("--confirm-commit must be a hexadecimal commit id")
    if commit != data.get("snapshot", {}).get("commit"):
        raise OverviewError("Can only confirm the currently generated snapshot commit; rebuild first for another revision")
    checkpoint["confirmed_review"] = {"commit": commit, "explicit_confirmation": True, "confirmed_at": utcnow(), "method": "end-session CLI"}
    checkpoint["last_stop"] = {"command": "end-session", "at": utcnow(), "status": "confirmed_review_baseline", "next_command": "python scripts/overview.py build --repo <pinned-repo> --legacy originals/orb-state.json --out ."}
    atomic_json(checkpoint_path, checkpoint)
    print(json.dumps({"result": "PASS", "confirmed_review": checkpoint["confirmed_review"], "note": "Rebuild to show deltas from this explicitly confirmed baseline."}, indent=2))
    return 0


def cmd_recover(out: Path) -> int:
    checkpoint = read_json(out / "private" / "checkpoint.json")
    if not checkpoint: raise OverviewError("No checkpoint exists")
    snapshot_file = out / "private" / "snapshots" / f"{checkpoint.get('snapshot_id')}.json"
    exists = snapshot_file.exists()
    if exists:
        saved = read_json(snapshot_file)
        exists = saved.get("content_digest") == checkpoint.get("content_digest") == content_digest(saved)
    errors=[]
    if exists:
        errors=validate_project(saved)
        queue=read_json(out/'private/queue.json',{}) or {}
        if queue.get('queue_digest')!=checkpoint.get('queue_digest') or sha256(canonical(queue.get('queue',[])))!=checkpoint.get('queue_digest'):errors.append('Portable queue digest mismatch')
        manifest=read_json(out/'private/manifests'/f"{saved['snapshot']['commit']}.json",{})
        if manifest.get('sha256')!=sha256(canonical(manifest.get('entries',[]))):errors.append('Manifest digest mismatch')
        if identity_set(manifest.get('entries',[]))!=identity_set(saved['inventory']):errors.append('Manifest path/object mismatch')
        for q in saved['coverage']['queue']:
            if q['status']!='mechanically_read':continue
            source=out/'private/sources'/saved['snapshot']['commit']/q['path']
            if not source.exists():errors.append('Archived source missing: '+q['path']);continue
            raw=source.read_bytes()
            if sha256(raw)!=q['content_hash']:errors.append('Archived source changed: '+q['path'])
            if git_blob_digest(raw,q['object_id'])!=q['object_id']:errors.append('Archived Git object identity mismatch: '+q['path'])
            for section in q.get('sections',[]):
                if sha256(raw[section['start']:section['end']])!=section['sha256']:errors.append('Section hash mismatch: '+q['path'])
    exists=exists and not errors
    report = {"result": "PASS" if exists else "FAIL", "errors":errors,"checkpoint": checkpoint, "snapshot_file": str(snapshot_file), "snapshot_exists": exists,
              "next_command": checkpoint.get("last_stop", {}).get("next_command", checkpoint.get("recovery_command"))}
    print(json.dumps(report, indent=2)); return 0 if exists else 2


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    build = sub.add_parser("build"); build.add_argument("--repo", required=True); build.add_argument("--legacy", required=True); build.add_argument("--out", required=True); build.add_argument("--interrupt-after", type=int); build.add_argument("--review-file")
    verify = sub.add_parser("verify"); verify.add_argument("--out", required=True)
    end = sub.add_parser("end-session"); end.add_argument("--out", required=True); end.add_argument("--confirm-commit", required=True)
    recover = sub.add_parser("recover"); recover.add_argument("--out", required=True)
    args = parser.parse_args(argv)
    global INTERRUPT_AFTER
    INTERRUPT_AFTER = getattr(args, "interrupt_after", None)
    try:
        if args.command == "build":
            with build_lock(Path(args.out)):
                if args.review_file:
                    review=read_json(Path(args.review_file))
                    current=read_json(Path(args.out)/'site/data/project.json',{})
                    if not review or review.get('schema')!='project-overview-user-review/1' or review.get('repo')!='onlyvictus-bit/trade-vision-app' or review.get('explicit_confirmation') is not True or review.get('commit')!=git(Path(args.repo),'rev-parse','HEAD') or review.get('content_digest')!=current.get('content_digest'):
                        raise OverviewError('Review import requires the explicit exported confirmation of the current generated snapshot')
                    cp=read_json(Path(args.out)/'private/checkpoint.json',{}) or {};cp['confirmed_review']=review
                    cp['last_stop']={'command':'end-session','at':review.get('confirmed_at','Unknown'),'status':'confirmed_review_baseline','next_command':'python scripts/refresh.py'}
                    atomic_json(Path(args.out)/'private/checkpoint.json',cp)
                project = generate(Path(args.repo), Path(args.legacy), Path(args.out))
            print(json.dumps({"result": "PASS", "snapshot_id": project["snapshot_id"], "content_digest": project["content_digest"], "counts": project["counts"]}, indent=2)); return 0
        if args.command == "verify": return cmd_verify(Path(args.out))
        if args.command == "end-session":
            with build_lock(Path(args.out)):return cmd_end_session(Path(args.out), args.confirm_commit)
        return cmd_recover(Path(args.out))
    except (OverviewError, OSError, json.JSONDecodeError) as exc:
        if getattr(args, "out", None):
            atomic_json(Path(args.out) / "site/data/sync-status.json", {"state": "failed", "at": utcnow(), "error": str(exc)})
        print(json.dumps({"result": "FAIL", "error": f"{type(exc).__name__}: {exc}"}, indent=2), file=sys.stderr); return 2

# Integration extensions: no external services or dependencies.
import posixpath
from contextlib import contextmanager
CURRENT_REVISION = None
BUILD_OUT = None
INTERRUPT_AFTER = None

@contextmanager
def build_lock(out):
    lock = out / 'private/build.lock'
    lock.parent.mkdir(parents=True, exist_ok=True)
    try:
        fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        raise OverviewError('Another writer or an interrupted process owns private/build.lock; inspect its PID before removing a stale lock.')
    try:
        os.write(fd, canonical({'pid':os.getpid(),'created':utcnow()}));os.close(fd)
        yield
    finally:
        lock.unlink(missing_ok=True)

def content_digest(data):
    basis=copy.deepcopy(data)
    basis.pop('content_digest',None);basis.pop('snapshot_id',None)
    basis.get('snapshot',{}).pop('scan_time',None)
    basis.get('snapshot',{}).pop('scan_time_local',None)
    basis.get('sync',{}).pop('last_successful_refresh',None)
    return sha256(canonical(basis))

def recursive_tree_inventory(repo):
    root=git(repo,'rev-parse',(CURRENT_REVISION or 'HEAD')+'^{tree}')
    frontier=[('',root)];answer=[];cache={}
    while frontier:
        needed=list(dict.fromkeys(oid for _,oid in frontier if oid not in cache))
        if needed:
            proc=subprocess.run(['git','-c',f'safe.directory={repo.as_posix()}','-C',str(repo),'cat-file','--batch'],input=('\n'.join(needed)+'\n').encode(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
            raw=proc.stdout;offset=0
            for oid in needed:
                e=raw.index(b'\n',offset);head=raw[offset:e].decode().split()
                if len(head)!=3 or head[0]!=oid or head[1]!='tree':raise OverviewError('Tree access failed '+oid)
                n=int(head[2]);body=raw[e+1:e+1+n];offset=e+2+n;items=[];cursor=0
                while cursor<len(body):
                    sp=body.index(b' ',cursor);nul=body.index(b'\0',sp)
                    mode=body[cursor:sp].decode().zfill(6);name=body[sp+1:nul].decode('utf-8','surrogateescape');child=body[nul+1:nul+21].hex();cursor=nul+21
                    items.append((mode,name,child))
                cache[oid]=items
        new=[]
        for prefix,oid in frontier:
            for mode,name,child in cache[oid]:
                typ='tree' if mode=='040000' else 'commit' if mode=='160000' else 'blob'
                path=prefix+name;answer.append({'path':path,'mode':mode,'type':typ,'object_id':child})
                if typ=='tree':new.append((path+'/',child))
        frontier=new
    return answer

def reconcile(expected,actual):
    ec=Counter(x['path'] for x in expected);ac=Counter(x['path'] for x in actual)
    e={x['path']:x for x in expected};a={x['path']:x for x in actual}
    return {'missing':sorted(set(e)-set(a)),'extra':sorted(set(a)-set(e)),
            'duplicates':sorted(k for k,v in ac.items() if v>1),
            'mismatched':sorted(k for k in e.keys()&a.keys() if any(e[k].get(f)!=a[k].get(f) for f in ['mode','type','object_id'])),
            'equal_counts':len(expected)==len(actual)}

def area_for(path):
    if '/orb/' in path or 'orb_' in path.lower() or '/afre/' in path:return 'ORB'
    if path.startswith('apps/web/'):return 'Frontend'
    if path.startswith('apps/api/'):return 'Backend'
    if path.startswith('legacy/'):return 'Legacy'
    if path.startswith(('scripts/','.github/','configs/')):return 'Tooling'
    if path.startswith(('data/','packages/')):return 'Research'
    return 'Project'

def status_pair(item):
    raw=str(item.get('work_status',item.get('workStatus',item.get('status','Unknown'))))
    work={'implemented':'reported complete','recorded':'reported complete','archived':'retired','planned':'proposed','blocked':'in progress'}.get(raw.lower(),'Unknown')
    if isinstance(item.get('done'),bool):work='reported complete' if item['done'] else 'proposed'
    return work,'document only'

_old_legacy_records=legacy_records
def legacy_records(legacy):
    result=_old_legacy_records(legacy)
    for row in result:
        key,index=re.fullmatch(r'(\w+)\[(\d+)\]',row['legacy_pointer']).groups();original=legacy[key][int(index)]
        row['legacy_data']=safe_legacy(original)
        if isinstance(original,list) and original:
            row['title']=str(original[0]);row['purpose']=str(original[1]) if len(original)>1 else 'Imported record'
            row['id']=row['kind']+'-'+sha256(key+':'+str(original[0]))[:16]
        if key=='nodes':row['area']='ORB'
        elif isinstance(original,dict) and original.get('file',original.get('path')):row['area']=area_for(original.get('file',original.get('path')))
        if isinstance(original,dict) and original.get('file'):
            row['source_refs']=[{'path':original['file'],'revision':'legacy-import','locator':'legacy-state'}]
        row['historical_claim']=True
        if isinstance(original,dict):
            slot=original.get('id',original.get('path',original.get('title',original.get('name',row['legacy_pointer']))))
            row['id']=row['kind']+'-'+sha256(key+':'+str(slot))[:16]
            row['read_status']='partial' if 'PARTIAL' in str(original.get('evidenceStatus','')).upper() else 'unread'
            if key=='documents' and 'Needs recheck' in str(original.get('evidenceStatus','')):row['evidence_status']='stale'
    return result

def parse_markdown(repo,inventory):
    content={};queue=[];relations=[];conflicts=[];paths={r['path']:r for r in inventory}
    progress=BUILD_OUT/'private/read-progress.json';saved=read_json(progress,{}) or {}
    existing={x['path']:x for x in saved.get('queue',[]) if x.get('revision')==CURRENT_REVISION}
    candidates=[r for r in inventory if r['type']=='blob' and r['path'].lower().endswith(MARKDOWN)]
    for number,row in enumerate(candidates,1):
        path=row['path'];q={'id':'read-'+sha256(path)[:16],'path':path,'object_id':row['object_id'],'revision':CURRENT_REVISION,'expected_bytes':None,'completed_intervals':[],'status':'queued','content_hash':None,'error':None}
        if SENSITIVE.search(path):q.update(status='skipped_sensitive',error='Sensitive path; not read or exported')
        else:
            try:
                archive=BUILD_OUT/'private/sources'/CURRENT_REVISION/path
                cached=existing.get(path)
                raw=archive.read_bytes() if cached and cached.get('object_id')==row['object_id'] and archive.exists() else blob_bytes(repo,row['object_id'])
                if git_blob_digest(raw,row['object_id'])!=row['object_id']:raise OverviewError('Cached source hash changed or Git object identity mismatch: '+path)
                if cached and cached.get('object_id')==row['object_id'] and cached.get('content_hash') and sha256(raw)!=cached['content_hash']:raise OverviewError('Cached source hash changed: '+path)
                text=raw.decode('utf-8',errors='strict');intervals=[];units=[];start=0
                while start<len(raw):
                    end=min(start+65536,len(raw))
                    if end<len(raw):
                        newline=raw.find(b'\n',end)
                        end=len(raw) if newline<0 else newline+1
                    intervals.append([start,end]);units.append({'start':start,'end':end,'sha256':sha256(raw[start:end]),'line_start':raw[:start].count(b'\n')+1,'line_end':raw[:end].count(b'\n')+1});start=end
                q.update(status='mechanically_read',expected_bytes=len(raw),completed_intervals=intervals,sections=units,content_hash=sha256(raw),line_count=len(text.splitlines()))
                archive=BUILD_OUT/'private/sources'/CURRENT_REVISION/path;archive.parent.mkdir(parents=True,exist_ok=True)
                if not archive.exists():archive.write_bytes(raw)
                elif archive.read_bytes()!=raw:raise OverviewError('Immutable source archive differs: '+path)
                content[path]={'text':text,'bytes':raw,'row':row}
            except Exception as exc:q.update(status='unreadable',error=f'{type(exc).__name__}: {exc}')
        queue.append(q)
        atomic_json(progress,{'revision':CURRENT_REVISION,'queue':queue,'remaining':[r['path'] for r in candidates[number:]],'next_cursor':number,'complete':number==len(candidates)})
        if INTERRUPT_AFTER and number>=INTERRUPT_AFTER:raise OverviewError('Intentional interruption after validated source batch; rebuild resumes the same pinned inputs.')
    for path,item in content.items():
        text=item['text'].split('<!-- ORB_VERBATIM_SOURCES_BEGIN -->')[0]
        for match in LINK.finditer(text):
            target=match.group(1).replace('\\','/')
            if target.startswith(('http:','https:','mailto:','data:')):continue
            dest=posixpath.normpath(posixpath.join(posixpath.dirname(path),target))
            state='out_of_scope' if dest.startswith('../') or target.startswith(('/', 'C:','D:')) else 'resolved' if dest in paths else 'broken'
            relations.append({'from':path,'to':dest,'label':'references','origin':'mechanically_detected','status':state,'source_ref':locator(path,item['row']['object_id'],line_number(text,match.start()))})
        seen=defaultdict(list)
        for m in re.finditer(r'^\s*[-*]?\s*([A-Za-z][\w /-]{2,60})\s*:\s*(yes|no|true|false|pass|fail)\b',text,re.I|re.M):seen[m[1].strip().lower()].append({'value':m[2].lower(),'passage':m.group(0),'line':line_number(text,m.start()),'path':path})
        for key,claims in seen.items():
            if len(set(c['value'] for c in claims))>1:conflicts.append({'id':'conflict-'+sha256(path+key)[:16],'kind':'candidate_text_conflict','status':'candidate','subject':key,'claims':claims,'note':'Candidate only: check scope/time before resolving.','resolution_check':'Compare the cited passages and their version/context.'})
    return content,queue,relations,conflicts

_base_validate=validate_project
def validate_project(data):
    errors=_base_validate(data)
    for key in ['snapshot','inventory','records','relationships','conflicts','coverage','adapters','changes','sync','checkpoint','next_action']:
        if key not in data:errors.append('missing '+key)
    if len({x.get('path') for x in data.get('inventory',[])})!=len(data.get('inventory',[])):errors.append('duplicate inventory path')
    allowed_work={'Unknown','unknown','proposed','approved','in progress','reported complete','implemented','retired'}
    allowed_evidence={'unchecked','document only','code located','partial','verified for stated scope','failed','stale','conflicting'}
    for r in data.get('records',[]):
        for field in ['id','kind','title','work_status','evidence_status','read_status','source_refs','dependencies']:
            if field not in r:errors.append('record missing '+field)
        if r.get('work_status') not in allowed_work:errors.append('invalid work status '+str(r.get('id')))
        if r.get('evidence_status') not in allowed_evidence:errors.append('invalid evidence status '+str(r.get('id')))
        if r.get('evidence_status')=='verified for stated scope' and not r.get('run_evidence'):errors.append('verified record without run evidence '+str(r.get('id')))
        if r.get('work_status')=='approved' and not r.get('approval_evidence'):errors.append('approved record without approval evidence')
    return errors

def augment(p,repo,out,content):
    p['snapshot']['repo_path']='[private checkout; see private checkpoint]'
    p['snapshot']['scan_time_local']=dt.datetime.now(dt.timezone(dt.timedelta(hours=5,minutes=30))).isoformat()
    p['snapshot']['timezone']='Asia/Calcutta (+05:30); scan_time also UTC'
    p['snapshot']['scope_limits']={'other_branches':'not enumerated','issues_prs_ci':'not refreshed; imported claims only','untracked_files':'listed separately; not source-tree content','empty_directories':'not represented by Git','symlink_targets':'not followed','lfs_payloads':'pointer detection only when content read'}
    p['snapshot']['local_changes']=[{'state':'dirty checkout metadata; excluded from pinned inventory','count':len(p['snapshot']['local_changes'])}] if p['snapshot']['local_changes'] else []
    rows={r['path']:r for r in p['inventory']}
    for edge in p['legacy_state'].get('edges',[]):
        if isinstance(edge,list) and len(edge)==3:p['relationships'].append({'from':edge[0],'to':edge[1],'label':edge[2],'origin':'legacy_import','status':'historical claim','source_ref':{'path':'originals/orb-state.json','locator':'edges','revision':p['legacy_state'].get('headCommit','Unknown')}})
    for node in p['legacy_state'].get('nodes',[]):
        for target in node.get('docs',[]):p['relationships'].append({'from':node['id'],'to':target,'label':'references document','origin':'explicit legacy reference','status':'resolved' if target in rows else 'broken','source_ref':{'path':'originals/orb-state.json','locator':'node:'+node['id'],'revision':p['legacy_state'].get('headCommit','Unknown')}})
    for row in p['inventory']:
        row.update(area=area_for(row['path']),id='file-'+sha256(row['path'])[:16],access_state='object metadata enumerated',read_status='unread',purpose='Git directory' if row['type']=='tree' else 'Tracked source object; semantic purpose not reviewed',url=f"https://github.com/{p['legacy_state'].get('repo','onlyvictus-bit/trade-vision-app')}/blob/{p['snapshot']['commit']}/{row['path']}")
        if row['mode']=='120000':row['access_state']='symlink target not followed'
        elif row['mode']=='160000':row['access_state']='submodule target content unavailable in this scope'
    for q in p['coverage']['queue']:
        q['area']=area_for(q['path'])
        row=rows[q['path']];row.update(read_status='unread',content_read_status=q['status'],content_hash=q['content_hash'],expected_bytes=q['expected_bytes'])
        if q['path'] not in content:continue
        item=content[q['path']];ref=locator(q['path'],q['object_id'],1);ref.update(sha256=q['content_hash'],url=row['url']+'#L1')
        p['records'].append({'id':'doc-'+sha256(q['path'])[:16],'kind':'document','title':q['path'],'area':row['area'],'purpose':'Original Markdown source at the pinned snapshot. Full bytes preserved in the private source archive.','example':'Follow the source link and compare its statements with code and actual run records.','work_status':'Unknown','evidence_status':'document only','read_status':'unread','readiness':'dependency unknown','source_refs':[ref],'dependencies':[]})
        if q['path']=='docs/fable/DECISIONS.md':
            matches=list(re.finditer(r'^## (.+)$',item['text'],re.M))
            for i,m in enumerate(matches):
                body=item['text'][m.end():matches[i+1].start() if i+1<len(matches) else len(item['text'])].strip()
                p['records'].append({'id':'decision-'+sha256(q['path']+m[1])[:16],'kind':'decision','title':m[1],'area':'Project','purpose':'Original recorded design decision and rationale; preserved verbatim below.','original_reasoning':body,'work_status':'reported complete','evidence_status':'document only','read_status':'unread','readiness':'dependency unknown','source_refs':[{**ref,'locator':f'line:{line_number(item["text"],m.start())}'}],'dependencies':[]})
    for area,prefix,purpose in [('Backend','apps/api/','Validates inputs and provides the application APIs.'),('Frontend','apps/web/','Shows the application controls and explanations.'),('Tooling','scripts/','Builds, checks or maintains project artifacts.'),('Legacy','legacy/','Preserves earlier application components.'),('Research','data/','Stores recorded research inputs or outputs.')]:
        owned=[r['path'] for r in p['inventory'] if r['path'].startswith(prefix)]
        p['records'].append({'id':'area-'+area.lower(),'kind':'component','title':area,'area':area,'purpose':purpose,'example':'Select Files & folders to inspect the exact paths in this area.','work_status':'Unknown','evidence_status':'code located' if owned else 'unchecked','read_status':'unread','readiness':'dependency unknown','source_refs':[{'path':prefix,'revision':p['snapshot']['commit'],'locator':'tree prefix'}],'dependencies':[],'scope':'Folder presence only; individual behaviors remain unverified.'})
    pilot=read_json(out/'private/pilot-records.json',[]) or []
    if pilot:
        for record in pilot:
            for ref in record['source_refs']:
                if ref['path'] not in rows:record['evidence_status']='stale';continue
                body=blob_bytes(repo,rows[ref['path']]['object_id'])
                if sha256(body)!=ref.get('sha256'):record['evidence_status']='stale'
                if ref.get('revision')==p['snapshot']['commit']:
                    ref['object_id']=rows[ref['path']]['object_id']
                    source=out/'private/pilot-sources'/p['snapshot']['commit']/ref['path'];source.parent.mkdir(parents=True,exist_ok=True)
                    if not source.exists():source.write_bytes(body)
                    elif source.read_bytes()!=body:raise OverviewError('Immutable pilot source changed')
        p['records']=[r for r in p['records'] if r['id']!='requirement-tv-orb-003'];p['records'].extend(pilot)
        run=read_json(out/'reports/pilot-run.json',{})
        p['records'].append({'id':'run-tv-orb-003-current','kind':'run','title':'Proof-before-promotion synthetic test run','area':'ORB','purpose':'Actual focused test execution; scope and prior failure retained.','work_status':'reported complete','evidence_status':'verified for stated scope' if run.get('exit_code')==0 else 'failed','read_status':'reviewed for stated pilot scope','readiness':'Ready' if run.get('exit_code')==0 else 'blocked','source_refs':pilot[0]['source_refs'],'dependencies':['pilot:TV-ORB-003'],'run_evidence':'reports/pilot-run.json','details':run})
    for r in p['records']:
        if r.get('historical_claim'):
            r['source_refs'].append({'path':'originals/orb-state.json','revision':p['legacy_state'].get('headCommit','Unknown'),'locator':r['legacy_pointer'],'sha256':sha256(canonical(p['legacy_state'])),'hash_basis':'canonical JSON of complete imported state; original raw hash in originals/source-manifest.json'})
        if not r['source_refs']:r['source_refs']=[{'path':'originals/orb-state.json','locator':r.get('legacy_pointer','original import'),'revision':p['legacy_state'].get('headCommit'),'scope':'Imported assertion, not independent proof'}]
        for ref in r['source_refs']:
            path=ref.get('path','')
            if path in rows:
                if r.get('historical_claim'):
                    ref['revision']=p['legacy_state'].get('headCommit') or 'Unknown'
                    ref['scope']='Original imported claim; current path location does not verify it'
                    if re.fullmatch('[a-f0-9]{40}',ref['revision']):ref.setdefault('url',f"https://github.com/onlyvictus-bit/trade-vision-app/blob/{ref['revision']}/{path}")
                else:
                    prior_revision=ref.get('revision');prior_oid=ref.get('object_id')
                    if prior_revision and prior_revision!=p['snapshot']['commit'] and prior_revision!='Unknown':
                        if prior_oid and prior_oid!=rows[path]['object_id']:r['evidence_status']='stale';r.setdefault('gaps',[]).append('Supporting source changed since the recorded observation; rerun its bounded check.')
                    else:ref['revision']=p['snapshot']['commit']
                    ref.setdefault('object_id',rows[path]['object_id']);ref.setdefault('url',rows[path]['url'])
        if r.get('historical_claim') and isinstance(r.get('legacy_data'),dict):
            original=r['legacy_data'];work=str(original.get('workStatus',original.get('status','')));ev=str(original.get('evidenceStatus',''))
            if work.lower()=='implemented' and any(t in ev.lower() for t in ['doc','policy','unknown']):p['conflicts'].append({'id':'status-'+r['id'],'kind':'missing_evidence','status':'unverified','subject':r['title'],'claims':[{'statement':'Imported work status: '+work},{'statement':'Imported evidence status: '+ev}],'record_id':r['id'],'resolution_check':'Locate implementation and an applicable run; retain both original statuses. These independent fields are an evidence gap, not a logical contradiction.','source_refs':r['source_refs']})
            if r['kind']=='finding':p['conflicts'].append({**r,'kind':'historical_finding','status':'reported '+str(original.get('status','Unknown')),'subject':r['title'],'resolution_check':original.get('action','Review the original evidence and scope.'),'claims':[{'statement':original.get('evidence','Unknown'),'citations':original.get('citations',[])}]})
    p['conflicts'] += [{'id':'broken-'+sha256(e['from']+e['to'])[:16],'kind':'broken_link','status':'unresolved','subject':e['from']+' → '+e['to'],'source_refs':[e.get('source_ref',{})],'resolution_check':'Check whether the target moved, is outside repository scope, or is missing.'} for e in p['relationships'] if e['status']=='broken']
    p['conflicts']=list({x['id']:x for x in p['conflicts']}.values())
    p['counts'].update(files=sum(x['type']!='tree' for x in p['inventory']),folders=sum(x['type']=='tree' for x in p['inventory']),documents=len(content),records=len(p['records']),conflicts=len(p['conflicts']),features=sum(x['kind']=='feature' for x in p['records']),tasks=sum(x['kind']=='task' for x in p['records']),test_files=sum(x['path'].endswith('.py') and ('/tests/' in x['path'] or '/test_' in x['path']) for x in p['inventory']),test_runs=sum(x['kind']=='run' for x in p['records']),project_feature_total=None)
    p['coverage']['semantic_review']=len(pilot);p['coverage']['semantic_scope']='Pilot requirement only; original review counts remain historical claims. All other documents need interpretation review.'
    target=content.get('docs/NEXT_BUILD_TARGET.md')
    p['recorded_direction']={'status':'Unknown','milestones':[],'source_refs':[]}
    if target:
        p['recorded_direction']={'status':'Historical document claims; current implementation/approval unverified','milestones':[line.strip() for line in target['text'].splitlines() if re.match(r'^M\d+(?:\.\d+)?\s{2,}',line)],'source_refs':[{**locator('docs/NEXT_BUILD_TARGET.md',target['row']['object_id'],7),'url':rows['docs/NEXT_BUILD_TARGET.md']['url']+'#L7','sha256':sha256(target['bytes'])}],'warning':'M4 in this project direction is D6 orchestration; it is distinct from ORB-v2 M4. This record is not your confirmed stopping point.'}
    p['sync']['upstream_checked']=False;p['sync']['warning']='Static snapshot. Browser refresh reloads generated files; it does not scan GitHub. Run the local refresh command to scan your checkout.'
    if not p['checkpoint']['confirmed_review']:
        p['changes']['baseline_state']='reported_not_confirmed';p['changes']['summary']='Imported comparison only. No user-confirmed review baseline exists.'
        p['next_action']={'title':'Review the pilot evidence and establish your first stopping point','reasons':['The earlier last-reviewed revision is an imported claim, not your confirmed stopping point.','The proof-before-promotion pilot now has a reproducible bounded result to inspect.'],'finish_condition':'Inspect the pilot sources and result, then explicitly confirm/export your review and save it with end-session.','record_id':'pilot:TV-ORB-003' if pilot else None}
    if 'apps/api/app/orb/core.py' in rows and 'apps/api/app/orb/adaptive/variants.py' in rows:
        from orb_map import build_orb_map
        p['orb_flow']=build_orb_map(p,lambda path:blob_bytes(repo,rows[path]['object_id']),out)
        p['records'].extend(p['orb_flow']['nodes'])
        p['relationships'].extend(p['orb_flow']['edges'])
        run=read_json(out/'reports/orb-map-application-tests.json',{})
        if run.get('revision')==p['snapshot']['commit']:
            p['records'].append({'id':'run-orb-classic-adaptive-20261212','kind':'run','title':'Classic and adaptive ORB test run','area':'ORB','purpose':'Actual saved execution of the named classic and adaptive tests. Skipped installer checks are not passing checks.','work_status':'reported complete','evidence_status':'verified for stated scope' if run.get('exit_code')==0 else 'failed','read_status':'reviewed for stated test scope','readiness':'dependency unknown','source_refs':[ref for n in p['orb_flow']['nodes'] for ref in n['test_refs']][:1],'dependencies':[n['id'] for n in p['orb_flow']['nodes'] if n.get('run_evidence')],'run_evidence':'reports/orb-map-application-tests.json','verification_scope':run.get('scope','Unknown'),'details':{key:run.get(key) for key in ['started_at','ended_at','revision','files','exit_code','summary','scope']}})
            p['records'][-1]['details']['summary']=next((line for line in reversed(run.get('summary','').splitlines()) if line.strip()),'Unknown')
            p['records'][-1]['source_refs']=[{**r,'revision':run['revision'],'locator':'line:1','url':f"https://github.com/onlyvictus-bit/trade-vision-app/blob/{run['revision']}/{r['path']}#L1"} for r in p['orb_flow']['source_inventory'] if r['path'] in run['files']]
        p['counts']['test_runs']=sum(r['kind']=='run' for r in p['records'])
    # The guide reads only the navigation sections of the published index.  Its
    # verbatim appendix is a representation of the registered paths, not a
    # second set of documents or corroborating evidence.
    if 'docs/ORB_DOCUMENT_INDEX.md' in rows and 'docs/fable/orb-document-index.sources.json' in rows:
        from orb_documents import build_orb_documents
        p['orb_documents']=build_orb_documents(
            p, lambda path:blob_bytes(repo,rows[path]['object_id']),
            lambda revision, path:git(repo,'show',f'{revision}:{path}',raw=True))
        existing={record['id'] for record in p['records']}
        for record in p['orb_documents']['documents']:
            if record['id'] in existing: raise OverviewError('ORB document guide duplicate record ID: '+record['id'])
            p['records'].append(record);existing.add(record['id'])
    p['coverage']['orphan_records']=[r['id'] for r in p['records'] if not r.get('dependencies')]
    p=integrate_imports(p,out)
    reviews=read_json(out/'private/reviews.json',{'schema':'project-overview-reviews/1','entries':[]})
    active_reviews=[]
    for entry in reviews.get('entries',[]):
        q=next((q for q in p['coverage']['queue'] if q['path']==entry['path']),None)
        current=bool(q and entry['source_hash']==q['content_hash'] and all(rows.get(path,{}).get('object_id')==oid for path,oid in entry.get('dependency_objects',{}).items()))
        active_reviews.append({**entry,'freshness':'current' if current else 'stale'})
    p['review_ledger']=active_reviews
    for record in p['records']:
        applicable=[r for r in active_reviews if any(ref.get('path')==r['path'] for ref in record['source_refs'])]
        if applicable:
            record['interpretations']=applicable
            current=[r for r in applicable if r['freshness']=='current']
            if current:
                complete=[]
                for r in current:
                    q=next(q for q in p['coverage']['queue'] if q['path']==r['path'])
                    complete.append(not validate_intervals([{'path':q['path'],'status':'mechanically_read','expected_bytes':q['expected_bytes'],'completed_intervals':r['reviewed_ranges']}]))
                record['read_status']='partial' if not all(complete) or any(r['status']=='partial' for r in current) else 'reviewed for stated scope'
            else:record['read_status']='stale review'
            if len({r['statement'] for r in current})>1:p['conflicts'].append({'id':'interpretation-'+record['id'],'kind':'interpretation_conflict','status':'unresolved','subject':record['title'],'claims':current,'resolution_check':'Compare both interpretations against the same source. Preserve earlier accepted decisions until explicitly resolved.'})
    previous_data=read_json(out/'site/data/project.json',{}) or {}
    p['change_impact']=changed_impact(previous_data,p)
    p['claims']=[{'id':'claim-'+r['id'],'subject':r['id'],'statement':str(r.get('legacy_data',{})) if r.get('historical_claim') else r['purpose'],'scope':'historical imported record' if r.get('historical_claim') else r.get('verification_scope','stated record scope'),'revision':r['source_refs'][0].get('revision','Unknown'),'source_refs':r['source_refs'],'review_state':r['read_status'],'supporting_evidence_ids':[r['run_evidence']] if r.get('run_evidence') else [],'contradicting_evidence_ids':[]} for r in p['records']]
    for e in p['relationships']:
        e.setdefault('id','edge-'+sha256(canonical(e))[:16]);e.setdefault('direction','from → to');e.setdefault('source_ref',{'path':'originals/orb-state.json','locator':'edges','revision':p['legacy_state'].get('headCommit','Unknown')})
    p['counts'].update(records=len(p['records']),relationships=len(p['relationships']),tasks=sum(r['kind']=='task' for r in p['records']),issues=len(p['conflicts']),conflicts=sum('conflict' in x['kind'] for x in p['conflicts']))
    p['migration']={'from':p['legacy_state'].get('schema'),'to':SCHEMA,'original_state_preserved':True,'rule':'Original values remain under legacy_state; imported implementation/test claims are document-only until separately verified.'}
    p['limitations']=['The static page is a frozen export, not a live GitHub service.','Other branches, issues, PRs and exact-head CI are not refreshed by this offline generator.','Groma 0.8.0 and Backlog 1.57.4 are installed; native project integration is not established. Local export adapters remain available.','All tracked object identities are inventoried; binary content, symlink targets and submodules are not fully read.','Markdown byte coverage is mechanical. The ORB map reviews specific responsibilities and source links, not every line or whole application behavior.','Historical prose conflicts require human scope/version review. Link cycles are candidate navigation cycles, not necessarily design defects.']
    # Preserve initial source data and write stable ID/coverage bindings for the restart path.
    atomic_json(out/'site/data/sync-status.json',{'state':'generated','source_commit':p['snapshot']['commit'],'error':None})
    return p


def git_blob_digest(raw,oid):
    digest=hashlib.sha1 if len(oid)==40 else hashlib.sha256
    return digest(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()

def object_metadata(repo,entries):
    objects=list(dict.fromkeys(r['object_id'] for r in entries if r['type']=='blob'))
    if not objects:return
    command=['git','-c',f'safe.directory={repo.as_posix()}','-C',str(repo),'cat-file']
    proc=subprocess.run(command+['--batch-check=%(objectname) %(objecttype) %(objectsize)'],input=('\n'.join(objects)+'\n').encode(),capture_output=True,check=True)
    sizes={}
    for line in proc.stdout.decode('ascii').splitlines():
        oid,typ,size=line.split()
        if typ!='blob':raise OverviewError('Blob metadata unavailable '+oid)
        sizes[oid]=int(size)
    if set(sizes)!=set(objects):raise OverviewError('Truncated blob metadata enumeration')
    small=list(dict.fromkeys(r['object_id'] for r in entries if r['type']=='blob' and sizes[r['object_id']]<=4096 and not SENSITIVE.search(r['path'])))
    bodies={}
    if small:
        result=subprocess.run(command+['--batch'],input=('\n'.join(small)+'\n').encode(),capture_output=True,check=True);raw=result.stdout;offset=0
        for oid in small:
            end=raw.index(b'\n',offset);head=raw[offset:end].decode().split()
            if head[0]!=oid or head[1]!='blob':raise OverviewError('Small object inaccessible '+oid)
            size=int(head[2]);bodies[oid]=raw[end+1:end+1+size];offset=end+2+size
    for row in entries:
        row['bytes']=sizes.get(row['object_id']);row['lfs_pointer']='not inspected' if SENSITIVE.search(row['path']) else False
        body=bodies.get(row['object_id'])
        if body is not None and body.startswith(b'version https://git-lfs.github.com/spec/v1\n'):
            row['lfs_pointer']=True;row['lfs_target_access']='not retrieved'
        if row['mode']=='120000':row['link_target']=body.decode('utf-8','surrogateescape') if body is not None else 'Unknown';row['link_followed']=False

def changed_impact(previous,current):
    """Scope is mechanically recorded paths; unknown semantic dependencies remain unknown."""
    if not previous:return {'state':'no prior generated snapshot','changed_paths':[],'affected_record_ids':[],'unknown_dependencies':True}
    old={r['path']:r['object_id'] for r in previous.get('inventory',[]) if r['type']!='tree'}
    new={r['path']:r['object_id'] for r in current.get('inventory',[]) if r['type']!='tree'}
    changed=sorted(k for k in old.keys()|new.keys() if old.get(k)!=new.get(k))
    if not changed:return previous.get('change_impact',{'state':'unchanged','changed_paths':[],'affected_record_ids':[],'unknown_dependencies':True})
    affected=set(changed)
    # references mean the document at from depends on the located target at to.
    edges=current.get('relationships',[])+previous.get('relationships',[])
    while True:
        more={e['from'] for e in edges if e.get('to') in affected}
        if more<=affected:break
        affected|=more
    ids=sorted(r['id'] for r in current.get('records',[]) if any(ref.get('path') in affected for ref in r.get('source_refs',[])))
    return {'state':'review affected evidence','from_revision':previous.get('snapshot',{}).get('commit'),'to_revision':current.get('snapshot',{}).get('commit'),'changed_paths':changed,'affected_paths':sorted(affected),'affected_record_ids':ids,'unknown_dependencies':True,'interpretation':'Review flags only. A changed path does not prove a behavior failed; unrelated records are not automatically invalidated.'}

def integrate_imports(project,out):
    """Explicit versioned local JSON interchange; does not claim native tool installation."""
    settings=read_json(out/'private/adapters.json',{}) or {}
    for adapter in project['adapters']:
        name=adapter['name'];setting=settings.get(name.lower())
        adapter['native_tool_status']='UNVERIFIED; no native service was invoked'
        if not setting:continue
        try:
            path=Path(setting['path'])
            if not path.is_absolute():path=out/path
            raw=path.read_bytes();value=json.loads(raw.decode('utf-8'))
            if value.get('schema')!='project-overview-import/1' or value.get('provider')!=name or not isinstance(value.get('records'),list):raise OverviewError('Unsupported import schema/provider/records')
            ids=set()
            for row in value['records']:
                if not isinstance(row,dict) or not row.get('id') or not row.get('title') or row['id'] in ids:raise OverviewError('Import needs unique id and title for every record')
                ids.add(row['id'])
            for row in value['records']:
                project['records'].append({'id':'import-'+name.lower()+'-'+sha256(str(row['id']))[:16],'kind':'task' if name=='Backlog' else 'component','title':row['title'],'area':row.get('area','Project'),'purpose':row.get('description','Imported external record; interpretation unknown'),'example':row.get('example','Unknown'),'work_status':'Unknown','evidence_status':'document only','read_status':'unread','readiness':'dependency unknown','dependencies':[],'source_refs':[{'path':'private/imports/'+name.lower()+'/'+sha256(raw)+'.json','locator':'record:'+str(row['id']),'revision':value.get('revision','Unknown'),'sha256':sha256(raw)}],'external_record':safe_legacy(row)})
            archive=out/'private/imports'/name.lower()/(sha256(raw)+'.json')
            if not archive.exists():
                archive.parent.mkdir(parents=True,exist_ok=True);archive.write_bytes(raw)
            elif archive.read_bytes()!=raw:raise OverviewError('Immutable import archive changed')
            adapter.update(availability='local export imported',status='validated interchange; native integration unverified',last_successful_refresh=value.get('exported_at','Unknown'),validation_error=None,source_hash=sha256(raw),source_format=value['schema'],records=len(ids))
        except (KeyError,OSError,ValueError,OverviewError) as exc:
            adapter.update(availability='configured import failed',status='failed',validation_error=str(exc))
    return project

if __name__ == "__main__":
    raise SystemExit(main())
