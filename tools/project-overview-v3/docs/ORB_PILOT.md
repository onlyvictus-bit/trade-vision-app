# TV-ORB-003 pilot

Requirement source: docs/fable/TRACEABILITY.md line19 (historical status label). Actual guard: apps/api/app/orb/proof.py promote_orb_playbook lines134-145 rejects missing proof, missing combination and noneligible combination. Test source: apps/api/tests/test_orb_v191.py, especially tests007/008 rejection and009 successful promotion, plus train-only selection013.

Observed run: 14 passed in5.31s at source5472e5d2585abf86398c8cd90d0da0091436446a, synthetic fixture scope only. See reports/pilot-run.json. Initial setup attempt had14 errors due a missing temporary parent directory; it is retained under private/pilot-attempt1.json. No test was weakened. An application unit/API test result does not establish profitability, complete UI behavior or every project feature.

End-to-end chain in this scope: request proof_id/combo_id -> server proof lookup -> eligibility check -> frozen playbook identity -> atomic JSON persistence -> API response. Existing tests cover valid and rejected paths using isolated temporary stores. Real promoted policy/data review remains a distinct decision.
