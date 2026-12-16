# Trade Vision Project Overview v3

Open `site/index.html` for the working frozen overview. For a local browser preview, run `python scripts/preview.py` in this folder, then open http://127.0.0.1:8765. It includes the scrollable ORB responsibility graph, node inspector, original v2 cockpit, complete file inventory, evidence views, recovery guidance and the ORB document guide.

**Use the ORB document guide to understand which Markdown files cover similar topics, why each file exists, what could be consolidated and which related code is built or still pending.** Similar documents do not prove duplicate software. Each claim keeps its source and evidence limits.

The checked application snapshot is `5472e5d2585abf86398c8cd90d0da0091436446a`. This is a frozen evidence snapshot; committing the overview does not rescan or verify later application revisions. The source documentation in its combined appendix comes from the older `7a15bfb3717d34ea75d19a6584a3ef814fae8001` snapshot. A refresh never confirms your review for you.

## Verify this download

```powershell
python scripts/bootstrap_public.py
```

This compares every public file with its saved hash. See `PUBLIC_MANIFEST.json`, `PUBLICATION_SCOPE.md`, the `reports/` results and `docs/ORB_PASTED_RECORD_COMPARISON.md`. Historical reports are retained evidence, not freshly executed GitHub CI.

## Refresh from a local checkout

Python3.11+ and Git are required; generation and preview use the standard library. From this folder in the repository:

```powershell
python scripts/bootstrap_public.py --repo ../..
python scripts/overview.py recover --out .
python scripts/refresh.py --repo ../..
```

The first command seeds the bounded historical evidence and creates private local manifests, archives, queues and checkpoints from your checkout. A changed revision makes earlier test evidence stale/unavailable until its checks are rerun. It does not silently pass later code. No Git fetch/pull, automatic push, deployment or trading action runs. Keep the generated `private/` folder locally.

The public snapshot is usable before initialization. The complete original private recovery archive remains a separate local deliverable and includes original briefs and earlier private snapshots; it is deliberately not uploaded here. For a new AI session, start with `RESUME.md` and the page's Copy context button. Until initialization, the public copy can recover the frozen view but cannot revalidate private source archives that are not shipped.

## Tests and automation

`python tests/test_pipeline.py` runs isolated synthetic regression fixtures. With installed Playwright and Chromium and the preview running, `python tests/test_browser.py` and `python tests/test_orb_map.py` test the page. The document guide has focused checks in `tests/test_orb_documents.py`. See each report for exact scope and asset hashes. `scripts/verify_delivery.py`, input-integrity and ZIP scripts verify the complete private delivery and need its omitted private artifacts. Use bootstrap_public for this public subset.

`workflows/overview-sync.yml` is a reviewable template, not an enabled workflow. No public Pages site was deployed. GitHub renders source HTML as text; use the local preview to interact. The historical application test run does not establish real-market performance, full application acceptance or human ease of use after months away.


Verify the downloaded frozen package before initialization. PUBLIC_MANIFEST records exact distributed paths and byte hashes, but does not authenticate itself; use the Git commit identity for provenance. Initialization/refresh creates a new local state and changes generated files, so the original download manifest will then correctly report those changes. Use overview.py verify/recover for the new local state.


ORB Trading Desk plan is available in the navigation. It preserves all16 frontend requirements, the complete original brief, proposed layout, reuse/API source pointers and open decisions. See docs/ORB_TRADING_DESK_PLAN.md and reports/orb-desk-plan-checks.json. The Trading Desk itself is not implemented by this planning change.

## D03 Order Flow supplement · 16 December 2026

Application 8f9a788d. Existing 37 topics and 251 functions retained. 73 additional D03 entries bring the function inventory to 324. The 307 standalone source entries include controls, outputs, functions, callbacks and event bindings. They are separate from business features.

Independent simulated ES session or validated local import. No Dhan, shared replay, price alignment, order authority or live inference. The embedded sandbox restricts JSON downloads. Earlier snapshots and tests remain historical. The 21 disconnected functions are separate.

Open site/index.html#order-flow-audit. Expand the supplement and search by name, source symbol or feature ID. The original frozen application snapshot has not been refreshed.
