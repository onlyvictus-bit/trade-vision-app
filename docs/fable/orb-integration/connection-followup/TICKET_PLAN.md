# Paper review and retirement history

## Paper review update - 16 December 2026

Approved local work on 0546ea63. V01.04 requests modification and V01.05 rejects a proposal. Both require an operator and reason. Review closes the exact ticket and prevents recording. A fresh server proposal requires approval. R05.04 shows retirement time, replacement and reason for newly superseded playbooks. Older reasons remain unknown.

See ORB_VERIFICATION_RESULTS.json under ticket_review. 122 isolated tests passed with 12 warnings. TypeScript and Vite passed. Chrome verified both decisions after reload, zero simulated record writes and the saved retirement reason. Running MOCK schema and registry matched. 37 topics, 251 functions, 57 connected routes and one restricted promotion. Prior reports are historical.

Next, recheck affected evidence including the earlier 14 green functions and address the 21 disconnected items starting with account policy and matched data. Reproduce with scripts/orb-checks/review-server.py using PYTHONPATH apps/api, then review.cjs with the isolated fixture and audit.cjs against the running desk.


Base 0546ea638d0170093569b19063eadb1771268552 matches GitHub main. One proposed local milestone covers V01.04, V01.05 and R05.04. Prior M1-M5 ended with the connection audit.

The design in review-zone.tsx uses MODIFY_REQUESTED and REJECTED. A UI-only reason disappears on reload. Editing order levels directly would bypass the proof-backed plan. Reuse OrbGuidanceTicket, the atomic record map, freshness checks and simulated_paper_ledger. Persist operator, reason and review time against the exact ticket. Serialize review with record approval. Refuse stale, conflicting and already recorded decisions. Identical retries must recover the recorded result. Keep old decisions across repeated guidance. A replacement needs fresh server validation and explicit review.

Reuse promote_orb_playbook in app/orb/proof.py to save the replacement ID, reason and time when an active playbook is superseded. Legacy reasons remain unknown. No new promotion action.

Use the current ORB API client, useOrbConnection and OrbDesk. Exercise isolated ticket and playbook fixtures, concurrent writes, reload, error handling and visual audit. Check 37 topics and 251 functions. Preserve the earlier evidence as historical and report verification depth separately. No live trading or publishing.
