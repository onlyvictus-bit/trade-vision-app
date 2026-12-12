"""Portable checks for the source-bound ORB document guide.

Run ``python tests/test_orb_documents.py --repo C:/path/to/trade-vision-app``.
Without --repo, the isolated local source checkout is used when present.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_REPO = ROOT.parents[2] / "work" / "overview-v3-source"

sys.path.insert(0, str(ROOT / "scripts"))
import orb_documents as guide_module


def git(repo: Path, *args: str) -> str:
    return subprocess.check_output(["git", "-C", str(repo), *args], text=True).strip()


def project_for(repo: Path, mapped=True):
    revision = git(repo, "rev-parse", "HEAD")
    inventory = []
    for line in git(repo, "ls-tree", "-r", "-t", "HEAD").splitlines():
        meta, path = line.split("\t", 1)
        mode, type_, object_id = meta.split()
        inventory.append({"path": path, "mode": mode, "type": type_, "object_id": object_id})
    node = {"id": "orb-map:example", "source_refs": [{"path": "docs/ORB_SIMPLE_FLOW.md"}],
            "work_status": "implemented", "evidence_status": "code located", "check_status": "Not run"}
    return {"snapshot": {"commit": revision}, "inventory": inventory, "orb_flow": {"nodes": [node] if mapped else []}}


class OrbDocumentsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.repo = Path(os.environ.get("TRADE_VISION_OVERVIEW_SOURCE", DEFAULT_REPO)).resolve()
        if not (cls.repo / ".git").exists():
            raise unittest.SkipTest("source checkout unavailable; pass --repo or TRADE_VISION_OVERVIEW_SOURCE")
        cls.project = project_for(cls.repo)

    def reader(self, path):
        return (self.repo / path).read_bytes()

    def historical_reader(self, revision, path):
        return subprocess.check_output(["git", "-C", str(self.repo), "show", f"{revision}:{path}"])

    def guide(self, project=None, reader=None):
        return guide_module.build_orb_documents(project or self.project, reader or self.reader, self.historical_reader)

    def test_all_selected_paths_rows_hashes_groups_and_links(self):
        guide = self.guide()
        self.assertEqual(guide["indexed_document_count"], len(guide["documents"]))
        self.assertEqual(len(guide["groups"]), 15)
        paths = [row["path"] for row in guide["documents"]]
        self.assertEqual(len(paths), len(set(paths)))
        self.assertTrue(all(row["source_refs"][0]["url"].endswith("#L1") for row in guide["documents"]))
        self.assertTrue(all(row["data"] and row["purpose"] and row["folder"] for row in guide["documents"]))
        self.assertFalse(guide["duplicate_analysis"]["exact_byte_duplicate_sets"])
        self.assertFalse(guide["ungrouped_paths"], guide["ungrouped_paths"])

    def test_unknown_status_is_visible_when_no_source_map_matches(self):
        guide = self.guide(project_for(self.repo, mapped=False))
        row = next(row for row in guide["documents"] if row["path"] == "docs/ORB_SIMPLE_FLOW.md")
        self.assertEqual(row["work_status"], "Unknown")
        self.assertEqual(row["evidence_status"], "document only")

    def test_hash_drift_is_rejected(self):
        def changed(revision, path):
            raw = self.historical_reader(revision, path)
            return b"changed" if path == "docs/ORB_SIMPLE_FLOW.md" else raw
        with self.assertRaisesRegex(ValueError, "hash mismatch"):
            guide_module.build_orb_documents(self.project, self.reader, changed)

    def test_registry_duplicate_and_missing_row_are_rejected(self):
        payloads = {path: self.reader(path) for path in [guide_module.INDEX, guide_module.REGISTRY]}
        registry = json.loads(payloads[guide_module.REGISTRY])
        selected = [x for x in registry["sources"] if x.get("indexed")]
        selected[1]["path"] = selected[0]["path"]
        payloads[guide_module.REGISTRY] = json.dumps(registry).encode()
        with self.assertRaisesRegex(ValueError, "duplicate"):
            guide_module.build_orb_documents(self.project, lambda path: payloads.get(path, self.reader(path)), self.historical_reader)

    def test_thematic_overlap_is_not_duplicate_implementation_claim(self):
        guide = self.guide()
        self.assertIn("same activity group", guide["duplicate_analysis"]["thematic_overlap"])
        self.assertEqual(guide["duplicate_analysis"]["implementation_duplication"].split(".")[0], "Unknown")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo")
    args, rest = parser.parse_known_args()
    if args.repo:
        os.environ["TRADE_VISION_OVERVIEW_SOURCE"] = args.repo
    unittest.main(argv=[sys.argv[0], *rest], verbosity=2)


if __name__ == "__main__":
    main()
