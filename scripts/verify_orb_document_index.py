"""Verify the frozen ORB documentation index using only Python's standard library.

This checks source identities, inventory and navigation. It does not prove
semantic completeness, application behavior or trading performance.
"""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
import posixpath
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
INDEX = 'docs/ORB_DOCUMENT_INDEX.md'
REGISTRY = 'docs/fable/orb-document-index.sources.json'
MD_SUFFIXES = {'.md', '.mdx', '.markdown'}


class VerificationError(Exception):
    pass


def require(condition, message):
    if not condition:
        raise VerificationError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args, stdin=None):
    command = ['git', '-c', 'safe.directory=' + ROOT.as_posix(), *args]
    return subprocess.check_output(command, cwd=ROOT, input=stdin)


def blobs_at_basis(sources):
    """Read exact Git blobs in one batch, without worktree newline conversion."""
    wanted = [r['git_blob'] for r in sources]
    raw = git('cat-file', '--batch', stdin=('\n'.join(wanted) + '\n').encode('ascii'))
    offset = 0
    blobs = {}
    for row in sources:
        end = raw.index(b'\n', offset)
        header = raw[offset:end].decode('ascii').split()
        require(len(header) == 3 and header[0] == row['git_blob'] and header[1] == 'blob', 'Invalid Git blob header: ' + row['path'])
        size = int(header[2])
        data = raw[end + 1:end + 1 + size]
        require(len(data) == size and raw[end + 1 + size:end + 2 + size] == b'\n', 'Incomplete Git blob: ' + row['path'])
        blobs[row['path']] = data
        offset = end + 2 + size
    require(offset == len(raw), 'Unexpected trailing Git batch output')
    return blobs


def table_paths(text):
    rows = []
    for line in text.splitlines():
        match = re.match(r'^\| `([^`]+)` \| \*\*(\d+)\.\*\* \[([^]]+)\]\(([^)]+)\) \|', line)
        if match:
            folder, number, name, target = match.groups()
            require(len(re.split(r'(?<!\\)\|', line)) == 6, 'File table does not have four columns: row ' + number)
            path = posixpath.normpath(posixpath.join('docs', unquote(target)))
            require(name == posixpath.basename(path), 'Filename label differs from target: ' + name)
            actual_folder = posixpath.dirname(path) or 'Repository root'
            require(folder == actual_folder, 'Wrong folder cell: ' + path)
            rows.append((int(number), path))
    return rows


def check_table(text, sources):
    expected = {r['index_row']: r['path'] for r in sources if r['indexed']}
    rows = table_paths(text)
    require(len(rows) == 68, f'Expected 68 file rows; found {len(rows)}')
    require(len(set(number for number, _ in rows)) == len(rows), 'Duplicate file row number')
    require(len(set(path for _, path in rows)) == len(rows), 'Duplicate indexed file path')
    require(dict(rows) == expected, 'Missing, extra or misnumbered indexed file row')
    require(set(expected) == set(range(1, 69)), 'Registry row numbering is not 1-68')
    header = '| Folder in `main` | File name | Data it contains | Purpose / what you understand |'
    require(text.count(header) == 6, 'Expected six file tables with the requested four columns')


def check_current_source(row, data):
    # Original SHA remains in the registry; this one declared normalization only
    # permits Git's Windows CRLF/LF conversion, not content edits.
    require(sha(data.replace(b'\r\n', b'\n')) == row.get('current_normalized_lf_sha256', row['normalized_lf_sha256']), 'Stale/changed source: ' + row['path'])


def verify(text=None):
    registry = json.loads((ROOT / REGISTRY).read_text(encoding='utf-8'))
    text = text if text is not None else (ROOT / INDEX).read_text(encoding='utf-8')
    index_bytes = (ROOT / INDEX).read_bytes()
    appendix = registry.get('verbatim_appendix')
    if appendix:
        entries = appendix['blocks']
        require(len(entries) == len({e['path'] for e in entries}) == 68, 'Expected 68 unique full-text blocks')
        require({e['path'] for e in entries} == {r['path'] for r in registry['sources'] if r['indexed']}, 'Full-text membership differs from index')
        for entry in entries:
            raw = index_bytes[entry['offset']:entry['offset'] + entry['bytes']]
            original = next(r for r in registry['sources'] if r['path'] == entry['path'])
            require(sha(raw) == entry['sha256'] == original['sha256'] and len(raw) == original['bytes'], 'Full-text original bytes changed: ' + entry['path'])
        text = text.partition(appendix['marker'])[0]
    require(registry['schema'] == 1, 'Unsupported source registry schema')
    sources = registry['sources']
    require(len(sources) == len({r['path'] for r in sources}) == 97, 'Expected 97 unique baseline Markdown sources')
    require(sum(r['indexed'] for r in sources) == 68, 'Registry must select 68 source files')
    counts = collections.Counter(r['category'] for r in sources)
    require(counts == {'dedicated_orb': 18, 'shared_orb': 42, 'supporting': 8, 'outside_orb_explanation_scope': 29}, 'Source categories/counts changed')
    commit = registry['source_commit']
    require(re.fullmatch(r'[0-9a-f]{40}', commit) is not None, 'Invalid source commit')
    require(git('rev-parse', commit + '^{tree}').decode().strip() == registry['source_tree'], 'Source tree identity changed')
    tree = git('ls-tree', '-r', '-z', commit).decode('utf-8').split('\0')
    tree_map = {}
    for entry in tree:
        if entry:
            meta, path = entry.split('\t', 1)
            mode, kind, blob = meta.split()
            tree_map[path] = (mode, kind, blob)
    md_paths = {p for p in tree_map if Path(p).suffix.lower() in MD_SUFFIXES}
    require(md_paths == {r['path'] for r in sources}, 'Baseline Markdown inventory does not equal the Git tree')
    blobs = blobs_at_basis(sources)
    all_hashes = []
    broader_reference = re.compile(r'\borb\b|opening[ _-]+range|orb_family|\bafre\b|\borb_[a-z]', re.I)
    for row in sources:
        path = row['path']
        require(tree_map[path][2] == row['git_blob'], 'Blob does not belong to source tree: ' + path)
        data = blobs[path]
        decoded = data.decode('utf-8', errors='strict')
        if broader_reference.search(decoded):
            require(row['indexed'], 'ORB/AFRE/indicator reference omitted from index: ' + path)
        require(len(data) == row['bytes'] and sha(data) == row['sha256'], 'Original byte/hash mismatch: ' + path)
        require(len(data.decode('utf-8-sig').splitlines()) == row['lines'], 'Source line count mismatch: ' + path)
        require((ROOT / path).is_file(), 'Source file missing from checkout: ' + path)
        check_current_source(row, (ROOT / path).read_bytes())
        all_hashes.append(row['sha256'])
    require(len(set(all_hashes)) == len(all_hashes), 'Exact duplicate Markdown hash; refresh duplicate claim')
    require(sum(r['prior_review_scope'] == 'FULL_SOURCE_REVIEW_RECORDED' for r in sources) == 60, 'Full-review scope changed')
    require(sum(r['prior_review_scope'].startswith('ORB_SECTIONS') for r in sources) == 7, 'Section-only scope changed')
    require(sum(r['current_review_scope'] == 'FULL_SOURCE_REVIEW_RECORDED' for r in sources) == 61, 'Current full-source review accounting changed')
    publication = set(registry['publication_files'])
    tracked = git('ls-files', '-z').decode('utf-8').split('\0')
    extras = {p for p in tracked if p and Path(p).suffix.lower() in MD_SUFFIXES} - md_paths - publication
    require(not extras, 'New Markdown requires an inventory refresh: ' + ', '.join(sorted(extras)))
    check_table(text, sources)
    group_section = re.search(r'^## 7\..*?(?=^## 8\.)', text, re.M | re.S)
    require(group_section is not None, 'Missing related-activity section')
    group_paths = {posixpath.normpath(posixpath.join('docs', unquote(target))) for target in re.findall(r'\[[^]]+\]\(([^)]+)\)', group_section.group())}
    require(group_paths == {r['path'] for r in sources if r['indexed']}, 'Activity groups omit or add a source path')
    folders = dict(sorted(collections.Counter(posixpath.dirname(r['path']) or '.' for r in sources if r['indexed']).items()))
    require(folders == registry['folder_counts'], 'Folder counts do not agree with source registry')
    maps = re.findall(r'^```mermaid\s*\n(.*?)^```\s*$', text, re.M | re.S)
    require(len(maps) == 1, 'Expected exactly one Mermaid location map')
    expected_labels = ['main: 68 indexed source documents', 'Repository root: 5', 'docs/ directly: 25', 'docs/plans/: 17', 'docs/afre/: 6', 'docs/fable/: 8 existing', 'docs/generated/: 1', 'data/orb_research/: 3', 'delete/: 2', 'configs/afre/: 1']
    require(all(label in maps[0] for label in expected_labels), 'Map labels/counts differ from declared source folders')
    relative_links = 0
    pinned_links = 0
    code_line_counts = {}
    for _, target in re.findall(r'(?<!!)\[([^]]+)\]\(([^)\s]+)\)', text):
        url = urlparse(target)
        if url.scheme:
            prefix = f'https://github.com/{registry["repository"]}/blob/{commit}/'
            if target.startswith(prefix):
                location, _, fragment = target[len(prefix):].partition('#')
                path = unquote(location)
                require(path in tree_map, 'Pinned path missing: ' + path)
                if fragment:
                    require(re.fullmatch(r'L\d+', fragment) is not None, 'Unsupported source line fragment: ' + fragment)
                    if path not in code_line_counts:
                        data = blobs.get(path)
                        if data is None:
                            data = git('cat-file', 'blob', tree_map[path][2])
                        code_line_counts[path] = len(data.decode('utf-8').splitlines())
                    require(1 <= int(fragment[1:]) <= code_line_counts[path], 'Pinned line out of range: ' + path)
                pinned_links += 1
            continue
        if target.startswith('#'):
            continue
        path = (ROOT / 'docs' / unquote(url.path)).resolve()
        require(path.is_relative_to(ROOT) and path.is_file(), 'Broken/outside relative link: ' + target)
        relative_links += 1
    require(registry['claude_mon']['strict_semantic_complete'] is False, 'Source audit cannot certify semantic COMPLETE')
    return {'verdict': 'PASS_DOCUMENT_INDEX_CHECKS', 'source_commit': commit, 'baseline_md': 97, 'indexed_files': 68, 'original_hashes_checked': 97, 'current_source_freshness_checked': 97, 'file_tables': 6, 'visual_maps': 1, 'activity_grouped_source_files': 68, 'relative_links_checked': relative_links, 'pinned_links_checked': pinned_links, 'exact_duplicate_md_groups': 0, 'strict_semantic_complete': False, 'application_tests': 'NOT_RUN_DOCUMENTATION_ONLY', 'verbatim_source_blocks_verified': len(appendix['blocks']) if appendix else 0}


def self_test():
    registry = json.loads((ROOT / REGISTRY).read_text(encoding='utf-8'))
    text = (ROOT / INDEX).read_text(encoding='utf-8')
    lines = text.splitlines(keepends=True)
    removed = next(i for i, line in enumerate(lines) if re.match(r'^\| `[^`]+` \| \*\*1\.\*\* ', line))
    del lines[removed]
    rejected = []
    try:
        check_table(''.join(lines), registry['sources'])
    except VerificationError:
        rejected.append('missing_required_file_row')
    row = registry['sources'][0]
    data = (ROOT / row['path']).read_bytes()
    try:
        check_current_source(row, data + b'\nchanged-source-fixture\n')
    except VerificationError:
        rejected.append('changed_source_bytes')
    require(len(rejected) == 2, 'Controlled omission/staleness probe did not reject both fixtures')
    return {'verdict': 'PASS_CONTROLLED_REJECTION_PROBES', 'rejected': rejected, 'real_files_modified': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--self-test', action='store_true', help='Also prove that controlled missing-row/stale-source fixtures are rejected.')
    args = parser.parse_args()
    try:
        result = verify()
        if args.self_test:
            result['self_test'] = self_test()
        print(json.dumps(result, indent=2))
    except (VerificationError, OSError, UnicodeError, ValueError, subprocess.CalledProcessError) as exc:
        print(json.dumps({'verdict': 'FAIL_DOCUMENT_INDEX_CHECKS', 'error': str(exc)}))
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
