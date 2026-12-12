# ORB visual graph review and handoff

Result: VERIFIED WITH CAVEATS for the local graph and its stated evidence model. Not a full trading-application qualification.

The parent inspected the actual desktop screenshot and tested the rendered page. All recorded nodes and edges are present, original file paths resolve at the pinned revision, cards do not overlap, both scroll directions work, Fit width and 100% work, keyboard selection works, mobile remains inside the page, and all four inspector branches open their own original records. Full graph and original v2 remain accessible. Selected labels reduce clutter; all edges and their inspector explanations remain available.

## Evidence

- reports/orb-map-checks.json: 10 passed graph/source/browser checks, zero errors, exact tested asset hashes.
- reports/orb-status-checks.json: 9 passed synthetic evidence-attribution checks, including swapped XML, mismatched totals, nonzero exit and skipped/failed cases.
- reports/pipeline-tests.json: 22 passed isolated pipeline/recovery checks.
- reports/browser-tests.json: 21 passed broader page checks.
- reports/orb-map-application-tests.json: retained actual application run, 254 passed and 4 installer checks skipped. The raw report and XML are retained privately; the later binding is explicitly dated, not attributed to the original runner.
- reports/delivery-verification.json: fresh-process recovery and exact bindings passed.

## Independent review findings addressed

The read-only source review found that application XML was not hash-bound to its report, overall failures lacked an explicit warning at a node, and the overview run linked only one executed test file. The parent added exact XML SHA-256, per-file totals, overall failed-run warning, adversarial fixtures and pinned links for all executed files. A partial run may retain genuine case counts but cannot hide its overall failure. Initial visual draft failures were corrected before the final UI checks.

## Remaining limits

Classic stored-proof loading validates the record shape but does not recalculate its saved proof hash (apps/api/app/orb/proof.py, load_orb_proof). The map's proof-backed label means the stored classic proof record and eligibility gate, not tamper-proof storage. This is a pre-existing application integrity question; trading behavior was not changed.

Map roles and connected source sections were reviewed; this does not mean all repository lines or whole runtime paths were interpreted. Native Groma/Backlog project integration, real deployment profile, live memory persistence, exact-head CI and real-market results remain unverified. Actual human ease of use remains for the user to judge.

The local preview was exercised with installed Chromium/Playwright. Automatic opening through the Codex in-app-browser tool failed because its sandbox runtime was unavailable; the loopback preview itself continued to respond. Open http://127.0.0.1:8765/ manually, or run OPEN_PREVIEW.cmd after restart.

## Final independent follow-up

A fresh read-only follow-up directly inspected the corrected implementation, pinned sources, generated records and retained bound test evidence. It found no remaining blocking defect for this private ORB graph scope. It did not rerun broad suites or qualify trading behavior. The parent independently ran the checks and verified the current export. Use reports/package-verification.json for the latest archive path count and hash, since packaging was repeated to include the final recovery evidence and screenshots.
