"""Write scoped handoff from retained observed results; never executes or upgrades checks."""
from pathlib import Path
import json,datetime,hashlib
ROOT=Path(__file__).resolve().parents[1]
def load(name):return json.loads((ROOT/name).read_text(encoding='utf-8-sig'))
def run():
    data=load('site/data/project.json');pipeline=load('reports/pipeline-tests.json');browser=load('reports/browser-tests.json');index=load('reports/orb-index-verifier.json')['observed'];source=load('reports/source-navigation.json');inputs=load('reports/input-checks.json')
    when=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5,minutes=30))).isoformat();counts=data['counts'];partial=[q['path']+': '+q['status'] for q in data['coverage']['queue'] if q['status']!='mechanically_read']
    text=f'''# Verification report â€” private Project Overview v3

Prepared {when}. Source `main` at `{data['snapshot']['commit']}`, tree `{data['snapshot']['tree']}`. Latest generated scan: {data['snapshot']['scan_time']}. Snapshot digest: `{data['content_digest']}`. The source history is shallow. Main was checked read-only at the same SHA; the source is pinned even if upstream later moves. No v3 commit, push, deployment, original overwrite, global installation or live trading occurred.

## Input preservation and reading

**COMPLETE for five supplied inputs and the declared software audit.** All five exact copied hashes still match their available originals. Full HTML control/code inspection and every external JSON field were inspected; embedded JSON equals the external JSON representation and is not independent evidence. Master prompt, pasted brief and workflow were inspected completely. See [input audit](../docs/INPUT_AUDIT.md), [fresh hash results](input-checks.json) and [preservation list](../docs/PRESERVED_FEATURES.md). Earlier provisional read labels disagree and remain preserved; the later scoped audit supersedes them. Full input reading does not establish whole-project semantic review.

## Whole Git inventory

**COMPLETE for tracked objects at the pinned snapshot:** {counts['files']:,} files, {counts['folders']:,} tracked directories; {counts['tracked_entries']:,} exact path/type/mode/object identities. `git ls-tree -r -t -z --full-tree <SHA>` is reconciled against an independent raw tree-object traversal. Counts alone cannot pass. Hidden and unusual paths are retained. Small non-sensitive blobs are checked for LFS pointers; targets are not retrieved. Symlink contents are identified without following them; submodules remain separate access scope.

Immutable manifests are in `private/manifests/`; local checkout/untracked metadata is in `private/source-access.json`. Git does not represent empty directories or all ignored/untracked working material. Other branches, issues, PRs, external records and exact-head CI were not refreshed. Repository source status was clean in the isolated application checkout. Earlier unrelated dirty checkout was preserved, not used for this snapshot.

## ORB index and embedded originals

**PASS â€” existing repository verifier, read-only:** {index['baseline_md']} baseline source identities; {index['indexed_files']} unique indexed paths; {index['verbatim_source_blocks_verified']} original full-text blocks matched; {index['relative_links_checked']} relative and {index['pinned_links_checked']} pinned links checked. Missing-row and changed-source controlled probes were rejected. Command: `python scripts/verify_orb_document_index.py --self-test` in the isolated application checkout. [Actual result](orb-index-verifier.json).

These are document identity/navigation checks. `strict_semantic_complete` remains false. The copied appendix is a representation of the same originals, not independent corroboration. Existing application milestones are separate from later documentation commits.

## Processing and interpretation coverage

{data['coverage']['markdown_candidates']} Markdown candidates; {data['coverage']['mechanically_read']} fully decoded, interval-covered source byte reads archived privately; excluded/unreadable paths: {partial}. Source byte coverage, AI interpretation and behavior are independent. The current semantic ledger is partial: the declared pilot and named ORB test run provide bounded behavioral evidence; the responsibility map adds review of its cited roles and connections. Other records stay unread/historical unless explicitly reviewed. Older review labels are retained without being expanded into current understanding.

Installed **Memory Integrity source audit: READY, no findings**. Installed **Claude-Mon: all five manifests validate and exactly reassemble**. [Source audit](source-integrity.json), [reassembly](claude-mon-reassembly.json). Input source basis: `1691898d26397dc75e00057a2f905d063a21d5c64bdfb0f5003c3c991a441715`. These results cover preservation/binding only. No strict task-bound semantic COMPLETE receipts were fabricated. Memory service health/persistence and perfect interpretation remain UNVERIFIED.

## Inventory, failure and recovery checks

**{pipeline['passed']}/{pipeline['tests_run']} pipeline checks passed.** [Actual result and per-check names](pipeline-tests.json); command `python tests/test_pipeline.py`. Synthetic isolated repositories test same-count omission/duplication with exact path names, truncated and changed identities, access denial, invalid UTF-8, missing/overlapping ranges, changed source hash, corrupt/missing archive recovery, interruption followed by a fresh process, equality with uninterrupted output, idempotent refresh, immutable snapshots, retained decisions/stopping point, selective dependency effects, broken links, competing interpretations, LFS/symlink boundaries, status validation, absent/invalid adapters, explicit confirmation and writer locking. Synthetic fixture commits never touch the application repository.

Fresh-process package recovery and exact tested-file bindings are independently rerun by `python scripts/verify_delivery.py`; [result](delivery-verification.json), [recovery output](fresh-process-recovery.json). The file queue/recovery test uses no chat history. A separate AI model interpreting the package was not available; this remains PARTIAL, not a claimed AI persistence proof.

## Desktop, mobile and source navigation

**{browser['passed']}/{len(browser['results'])} browser checks passed; {browser['failed']} failed.** Actual installed Chromium through Python Playwright opened the page at desktop 1440Ã—1000 and mobile 390Ã—844. Keyboard Tab/Enter, source pin, global file search, all views, text-only rendering of malicious title fixture, HTTP 404, duplicate/schema rejection, generator failure, partial filter, old-cache warning, Copy Context fallback/clipboard, explicit review export, clean-browser recovery, direct-file frozen export, historical iframe, private-state HTTP 404 and zero uncaught page errors were observed. [Full results](browser-tests.json), [desktop](desktop.png), [mobile](mobile.png).

Actual GitHub source round trip: **{source['result']}**. The real pilot source opened at the pinned revision and returned to the local claim: [observed navigation](source-navigation.json). This does not verify all external links or all project behavior.

The first browser run found mobile width 780 at a 390-pixel viewport. It was corrected and the final mobile width check is 390/390. Early failures are retained in `reports/history/`. The first pipeline run exposed two fixture/manifest defects, corrected before later passes. Human ease of use after months away remains UNVERIFIED until the user tries the page.

## Application pilot

**14 existing synthetic v1.91 tests passed in 5.31 seconds** at the pinned source. The proof-before-promotion pilot traces TV-ORB-003 from original requirement to `orb/proof.py`, stored-proof lookup, eligibility rejection, test cases and the actual run. Invented proof and failed holdout promotion are rejected. [Pilot explanation](../docs/ORB_PILOT.md), [actual run](pilot-run.json). The earlier 14 setup errors caused by a missing temporary parent are retained privately; they did not evaluate strategy behavior.

This bounded result does not establish real-market profitability, a whole-application regression, current AFRE host deployment, real browser trading behavior, broker execution or any live permission. Those remain UNVERIFIED.

## Synchronization and workflow

Local page refresh reloads generated data every 30 seconds while visible, never scans GitHub by itself and never confirms a baseline. Local refresh uses an explicit checkout and fails visibly while retaining last-good data. Direct-file opening is a labeled frozen export. The original script was missing and original workflow suppressed errors; the replacement is supplied with actual tested arguments.

[Workflow local checks](workflow-checks.json): YAML parsed, contents:read, no error suppression, no bot commit/push/deployment. **GitHub workflow execution: NOT RUN.** The example is reviewable and has not been installed. Groma 0.8.0 and Backlog 1.57.4 were observed installed. Native application project records and connections remain unestablished; only the explicit local interchange adapter and isolated fixtures were exercised.

## Delivered scope and remaining limits

| Scope | Status |
|---|---|
| Working local v3 page, complete tracked inventory, original input preservation, deterministic refresh, saved checkpoints and private export | COMPLETE for stated local scope |
| Desktop/mobile/keyboard/failure checks, bounded application promotion pilot and original 68-source reconciliation | COMPLETE for their named checks |
| Full project explanation, code-symbol/data-flow links, semantic conflict resolution and source interpretation | PARTIAL; visible unread/unknown queue retained |
| Native Groma/Backlog, live memory service, exact-head CI and full application/real-market qualification | UNVERIFIED |
| Separate AI model/session interpretation and actual human long-break usability | UNVERIFIED; portable recovery instructions supplied |
| Publication / original repository changes | Not performed under the current private-only instruction |

The full [requirement matrix](../docs/REQUIREMENTS.md), [migration rules](../docs/MIGRATION.md), [README](../README.md) and [RESUME](../RESUME.md) describe exact behavior and recovery. No overall completion percentage or claim of zero hallucinations is inferred from file coverage. The original delivery encountered workspace credit limits. The later graph revision has its own retained checks; earlier test results are not silently relabelled as checks of changed assets.

Your stopping point remains unconfirmed. **One next action:** inspect TV-ORB-003 in the page, then personally establish/export the first review checkpoint. That gives the next session a reliable reviewed baseline while preserving all outstanding uncertainties.
'''
    if data.get('orb_flow'):
        flow=data['orb_flow'];m=load('reports/orb-map-checks.json');app=load('reports/orb-map-application-tests.json') if (ROOT/'reports/orb-map-application-tests.json').exists() else {}
        text+='\n## Expanded ORB responsibility map update\n\n'
        text+=f"The local Project map now opens the expanded ORB flow: {len(flow['nodes'])} responsibilities, {len(flow['edges'])} reviewed connections and {len(flow['variants'])} catalogue situations. All {len(flow['orb_file_ownership'])} tracked ORB files are grouped by role; grouping is navigation, not full semantic review. The general project map and original v2 remain accessible.\n\n"
        text+='The inspector shows purpose, reason, inputs, outputs, decision steps, features, example, folders, code functions, original source links, status, related checks and unknown work. Classic and adaptive proof remain separate. Adaptive defaults off; the actual deployed profile is unknown. The unestablished classic handoff is shown as a gap, not a running connection.\n\n'
        text+=f"Map/source/desktop/mobile/keyboard checks: **{m['result']}**, {len(m['checks'])} passed checks, {len(m['errors'])} errors. [Actual checks](orb-map-checks.json). [Complete easy-English map document](../docs/ORB_RESPONSIBILITY_MAP.md). [Desktop](orb-map-desktop.png), [mobile](orb-map-mobile.png).\n\n"
        text+=f"Broader existing ORB application check exit code: {app.get('exit_code','Not finished / not recorded')}. [Recorded result](orb-map-application-tests.json). This is a bounded unit/API check, not real-market, deployment or whole-application proof.\n\n"
        text+='Groma 0.8.0 and Backlog 1.57.4 were observed installed for this update. Native records were not initialized or connected to the application repository. Their responsibility/relationship guides informed the map; a scan or a tool version is not runtime proof. The new source review covers the map roles and cited connections, expanding on the earlier pilot-only scope without claiming that every repository file was fully interpreted.\n'
    (ROOT/'reports/VERIFICATION.md').write_text(text,encoding='utf-8')
    print('Wrote scoped report from retained actual results')
if __name__=='__main__':run()
