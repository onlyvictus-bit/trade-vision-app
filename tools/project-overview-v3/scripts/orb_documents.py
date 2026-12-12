"""Source-bound ORB document guide.

This reads the navigation material of the published ORB index.  The verbatim
appendix is deliberately ignored: it is a preserved second representation of
the selected sources, never 68 additional documents or independent proof.
"""
from __future__ import annotations

import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path, PurePosixPath


INDEX = "docs/ORB_DOCUMENT_INDEX.md"
REGISTRY = "docs/fable/orb-document-index.sources.json"
LINK = re.compile(r"\[[^\]]+\]\(([^)#?\s]+)(?:#[^)]*)?\)")


def _sha(raw: bytes) -> str:
    return hashlib.sha256(raw).hexdigest()


def _plain(value: str) -> str:
    value = re.sub(r"<br\s*/?>", " ", value, flags=re.I)
    value = re.sub(r"`([^`]*)`", r"\1", value)
    value = re.sub(r"\*+", "", value)
    return re.sub(r"\s+", " ", value).strip()


def _path(value: str, base: str = "docs") -> str | None:
    if value.startswith(("http://", "https://", "#")):
        return None
    return str(PurePosixPath(base, value)).replace("\\", "/").replace("docs/../", "")


def _links(value: str, base: str = "docs") -> list[str]:
    found = []
    for target in LINK.findall(value):
        path = _path(target, base)
        if path and path not in found:
            found.append(path)
    return found


def _table_rows(text: str, heading: str) -> list[list[str]]:
    start = text.find(heading)
    if start < 0:
        raise ValueError("ORB guide source heading is missing: " + heading)
    next_heading = text.find("\n## ", start + len(heading))
    section = text[start:next_heading if next_heading >= 0 else len(text)]
    rows = []
    for line in section.splitlines():
        if not line.startswith("|") or re.fullmatch(r"[| -]+", line):
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if cells and cells[0] not in {"Folder in `main`", "Group", "Subject checked", "Question"}:
            rows.append(cells)
    return rows


def _first_heading(raw: bytes, fallback: str) -> str:
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return fallback
    for line in text.splitlines():
        if line.startswith("#"):
            return _plain(line.lstrip("# "))
    return fallback


def build_orb_documents(project: dict, reader, historical_reader=None) -> dict:
    """Return selected documents, source-table meaning, activity groups and guardrails."""
    rows = {row["path"]: row for row in project["inventory"]}
    index_raw = reader(INDEX)
    registry_raw = reader(REGISTRY)
    index_text = index_raw.decode("utf-8")
    registry = json.loads(registry_raw.decode("utf-8"))
    revision = project["snapshot"]["commit"]
    source_revision = registry.get("source_commit", revision)
    selected = [item for item in registry.get("sources", []) if item.get("indexed")]
    if not selected:
        raise ValueError("ORB guide registry has no selected sources")
    paths = [item["path"] for item in selected]
    if len(paths) != len(set(paths)):
        raise ValueError("ORB guide registry has duplicate selected paths")
    missing = sorted(set(paths) - set(rows))
    if missing:
        raise ValueError("ORB guide source path missing from snapshot: " + ", ".join(missing))

    descriptions = {}
    for section in ("## 1. The 18 dedicated ORB Markdown documents", "## 2. Adaptive ORB documentation", "## 3. Shared application documents", "## 4. Shared planning documents", "## 5. Existing Fable campaign records", "## 6. Eight additional supporting Markdown files"):
        for cells in _table_rows(index_text, section):
            if len(cells) < 4:
                continue
            linked = [p for p in _links(cells[1]) if p in paths]
            if len(linked) != 1:
                continue
            if linked[0] in descriptions: raise ValueError("Duplicate source table row: " + linked[0])
            descriptions[linked[0]] = {"folder": _plain(cells[0]).strip("`"), "data": _plain(cells[2]), "purpose": _plain(cells[3])}
    if set(descriptions) != set(paths):
        omitted = sorted(set(paths) - set(descriptions))
        extra = sorted(set(descriptions) - set(paths))
        raise ValueError("ORB guide table/registry mismatch; missing=" + repr(omitted) + " extra=" + repr(extra))

    groups = []
    for cells in _table_rows(index_text, "## 7. Documents covering the same group of activity"):
        if len(cells) < 3:
            continue
        group_paths = [p for p in _links(cells[1]) if p in paths]
        if not group_paths:
            raise ValueError("ORB guide activity group has no selected paths: " + _plain(cells[0]))
        groups.append({"id": "orb-doc-group-" + re.sub(r"[^a-z0-9]+", "-", _plain(cells[0]).lower()).strip("-"),
                       "title": _plain(cells[0]), "paths": group_paths,
                       "recommendation": _plain(cells[2])})
    if len({g["id"] for g in groups}) != len(groups): raise ValueError("Duplicate group ID")

    corrections = []
    for cells in _table_rows(index_text, "## 8. Corrections and limits found while verifying the supplied AI answer"):
        if len(cells) >= 2:
            corrections.append({"subject": _plain(cells[0]), "finding": _plain(cells[1])})
    questions = []
    for cells in _table_rows(index_text, "## 9. Which file should I open?"):
        if len(cells) >= 2:
            questions.append({"question": _plain(cells[0]), "paths": [p for p in _links(cells[1]) if p in paths]})

    group_for = defaultdict(list)
    for group in groups:
        for path in group["paths"]:
            group_for[path].append(group["title"])
    node_by_path = defaultdict(list)
    for node in project.get("orb_flow", {}).get("nodes", []):
        for ref in node.get("source_refs", []):
            node_by_path[ref.get("path")].append(node["id"])

    documents = []
    for item in selected:
        path = item["path"]
        raw = historical_reader(source_revision, path) if historical_reader else reader(path)
        actual = _sha(raw)
        if actual != item.get("sha256"):
            raise ValueError("ORB guide source hash mismatch: " + path)
        desc = descriptions[path]
        related = sorted(set(node_by_path[path]))
        if related:
            linked = [node for node in project.get("orb_flow", {}).get("nodes", []) if node["id"] in related]
            work = sorted({node.get("work_status", "Unknown") for node in linked})
            evidence = sorted({node.get("evidence_status", "Unknown") for node in linked})
            checks = sorted({node.get("check_status", "Not run") for node in linked})
        else:
            work, evidence, checks = ["Unknown"], ["document only"], ["No map responsibility directly linked"]
        documents.append({
            "id": "orb-document:" + hashlib.sha256(path.encode()).hexdigest()[:16], "kind": "document", "area": "ORB",
            "title": _first_heading(raw, PurePosixPath(path).name), "path": path,
            "folder": desc["folder"] or str(PurePosixPath(path).parent), "file_name": PurePosixPath(path).name,
            "data": desc["data"], "purpose": desc["purpose"], "groups": group_for[path],
            "source_sha256": actual, "source_bytes": len(raw), "source_commit": source_revision,
            "source_refs": [{"path": path, "revision": source_revision, "object_id": item.get("git_blob", rows[path]["object_id"]), "sha256": actual,
                             "locator": "line:1", "url": f"https://github.com/onlyvictus-bit/trade-vision-app/blob/{source_revision}/{path}#L1"}],
            "work_status": "Unknown", "evidence_status": "document only", "check_status": "; ".join(checks), "linked_work_status": "; ".join(work), "linked_evidence_status": "; ".join(evidence), "dependencies": related,
            "read_status": "preserved source; prior review scope: " + item.get("prior_review_scope", "Unknown"),
            "readiness": "dependency unknown", "related_node_ids": related,
            "verification_scope": "This guide validates selection and source bytes. It preserves the index's recorded interpretation; it does not freshly re-review every source or prove implementation.",
            "groups_note": "Same-topic membership is editorial navigation, not a byte duplicate or independent corroboration."
        })
    hashes = defaultdict(list)
    for doc in documents:
        hashes[doc["source_sha256"]].append(doc["path"])
    exact_duplicates = [value for value in hashes.values() if len(value) > 1]


    group_members = {path for group in groups for path in group["paths"]}
    ungrouped = sorted(set(paths) - group_members)
    if ungrouped: raise ValueError("Ungrouped selected source: " + repr(ungrouped))
    # Groups overlap by design.  A nonempty ungrouped list is shown rather than silently treated as a group error.
    return {
        "schema": "orb-document-guide/1.0", "index_path": INDEX, "registry_path": REGISTRY,
        "source_commit": source_revision, "indexed_document_count": len(documents),
        "documents": documents, "groups": groups, "corrections": corrections, "question_guide": questions,
        "reading_order": [p for p in _links(index_text[index_text.find("## Easy reading order"):index_text.find("## 1.")]) if p in paths],
        "ungrouped_paths": ungrouped,
        "duplicate_analysis": {"exact_byte_duplicate_sets": exact_duplicates,
          "thematic_overlap": "Documents in the same activity group discuss related work. They can share a topic without repeating the same evidence or decision.",
          "implementation_duplication": "Unknown. This guide audits documentation overlap, not every code path. A document or two parallel code paths do not prove a double build.",
          "appendix_representation": "The 68 verbatim appendix blocks are preserved copies of these same 68 source paths. They are not 68 extra documents or independent proof."},
        "status_notes": [
            "A document claim is not proof that code ran. Code located, test result, and full-path completion remain separate fields.",
            "The classic core/discovery reversal stops differ in the source map. This is a rule-alignment review item, not proof of a duplicate implementation.",
            "Classic ORB and adaptive AFRE have parallel roles but separate policy and proof paths. The adaptive path does not automatically replace the classic path."],
        "history": [
            {"stage": "Earlier local audit", "count": 67, "meaning": "Historical local full-text selection. It was not a repository change."},
            {"stage": "Published ORB document index", "count": 68, "meaning": "The broader identifier search added docs/INDICATOR_INTELLIGENCE_CATALOG.md."},
            {"stage": "Published full-text appendix", "count": 68, "meaning": "The appendix preserves the selected source bytes; it does not create new feature evidence."}]
    }
