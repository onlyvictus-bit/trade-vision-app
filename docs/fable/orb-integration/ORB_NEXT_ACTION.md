# ORB next action

## Paper review update - 16 December 2026

Approved local work on 0546ea63. V01.04 requests modification and V01.05 rejects a proposal. Both require an operator and reason. Review closes the exact ticket and prevents recording. A fresh server proposal requires approval. R05.04 shows retirement time, replacement and reason for newly superseded playbooks. Older reasons remain unknown.

See ORB_VERIFICATION_RESULTS.json under ticket_review. 122 isolated tests passed with 12 warnings. TypeScript and Vite passed. Chrome verified both decisions after reload, zero simulated record writes and the saved retirement reason. Running MOCK schema and registry matched. 37 topics, 251 functions, 57 connected routes and one restricted promotion. Prior reports are historical.

Next, recheck affected evidence including the earlier 14 green functions and address the 21 disconnected items starting with account policy and matched data. Reproduce with scripts/orb-checks/review-server.py using PYTHONPATH apps/api, then review.cjs with the isolated fixture and audit.cjs against the running desk.


## Current local connection checkpoint · 15 December 2026

Main at `cc573c2321c538a2609aae21df5407d32e412abe` plus uncommitted local changes. The following older indicator and integration entries are historical. See [the recovery report](connection-followup/REPORT.md), [68-ID ledger](connection-followup/COVERAGE.json) and [independent reconciliation](connection-followup/RECONCILIATION.json).

First define the paper-ticket amendment and rejection contracts and the persisted playbook invalidation reason. Then obtain account rules and matched data, resolve the remaining evidence mappings, and complete field-specific tests. No live permission or playbook promotion.

## Earlier indicator review

FMFM300 passed cold and warm tests. Optional TA-Lib installation requires separate approval. Keep FlowScope disabled until an actual calculation is available and reviewed. See outputs/indicators/REPORT.md.

## Historical task (resolved)


Trace the non-finite si_fmfm300 output in the existing vendor adapter for the 800-row RELIANCE replay. Verify whether the invalid element is an expected warm-up gap or a calculation defect before changing any formula. Repeat the cold and warm indicator checks.
