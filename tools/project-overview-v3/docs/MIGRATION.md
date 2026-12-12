# Data, history and schema migration

`orb-state/1.0` remains unchanged in `originals/orb-state.json`, the preserved v2 view and `legacy_state` in the v3 export. All original keys, records, decisions, source links and historical assertions remain available. `reports/input-checks.json` checks source identity; final integration checks compare the complete parsed original state with `legacy_state`.

| Original | v3 representation | Meaning |
|---|---|---|
| `nodes`, folders, modules | Features/components plus full exact Git inventory | Imported role descriptions are claims; folder presence establishes only code location. |
| `documents` | Original document records plus current source records with distinct IDs | Two representations of one source are not independent evidence. |
| `tasks[].done` | `reported complete` or `proposed`, original done flag retained | Recorded completion is separate from actual checks. |
| Findings, negative results, unknowns | Finding/observation/unknown records; historical findings also shown in Issues | Open-by-design retention records stay open. |
| Consolidation and similarity | Historical decision/observation records | Recommendations remain proposals; no merge/delete performed. |
| `verifierResult` | Historical state plus separately retained fresh `reports/orb-index-verifier.json` | A copied result does not count as another run. |
| `lastReviewedCommit` | `legacy_reported_last_reviewed_commit` | Never imported as user confirmation. |
| Current scan | `snapshot`, immutable manifest and snapshot digest | Captured from one pinned Git revision; branch movement rejects generation. |
| Actual run | Separate run/observation record with command, revision, scope and result | Only the bounded observed check receives verified status. |

Work, evidence, readiness and check-result fields are independent. Work: Unknown/proposed/approved/in progress/reported complete/implemented/retired. Evidence: unchecked/document only/code located/partial/verified for stated scope/failed/stale/conflicting. Readiness is Ready/blocked/dependency unknown where established; imported unknown values remain explicit. Check results distinguish not run/passed/failed/skipped/unavailable/historical result. Approved work requires approval evidence; verified records require a run reference. A document-only implementation claim is an evidence gap, not automatically a contradiction.

Stable path/object identities, source hashes and source locations bind claims. Directions/labels/origins distinguish explicit legacy references, mechanically detected Markdown references and imported architecture claims. The static UI inserts text safely and links to revision-pinned originals. Unreviewed behavior and dependencies remain Unknown.

Immutable source and snapshot archives are never replaced on an unchanged successful build. The mutable checkpoint points to the latest good snapshot; earlier ones remain. Scan time does not enter deterministic content identity. `end-session` changes the review baseline only after explicit confirmation. Changes since reported and confirmed baselines are labeled separately. Likely Git renames keep Git similarity scores; unavailable history is never inferred. No tool installation, native task closure or newest-document rule upgrades evidence.

Local review imports append original interpretations and their source ranges. The original reason is never silently superseded. Contradictory interpretations remain candidates for resolution; the current implementation does not automatically decide prose conflicts. A human resolution must be recorded as a new reasoned entry referring to old IDs; native approval workflows and semantic conflict resolution are still manual.

The schema is deliberately extensible. `overview.py verify` applies required-field, identity, status, interval and digest checks. It does not claim arbitrary full JSON Schema vocabulary validation. No database migration is needed. Groma/Backlog interchange schema `/1` is a local adapter contract; unknown native tool versions remain unknown.

## ORB relationship identities

Graph edge IDs now derive from their source/target pair, not list position. Previous position-based IDs are retained in `previous_ids` where found; older immutable project snapshots preserve prior representations. Adding the observed core-to-discovery connection no longer renumbers unrelated edges. No original v2 state was rewritten.
