# Overview decisions and reasons

| ID | Choice | Reason / rejected alternative | Limit |
|---|---|---|---|
| OV-001 | Plain static HTML/JS + Python standard library | Existing cockpit is static. No-build cannot meet recovery needs; new plugin/framework would add unnecessary dependencies. | Does not become a live GitHub service. |
| OV-002 | Preserve exact v2 behind historical warning | Keeps all previous controls/records and permits review of original defects. | Historical counts/PASS text remain unendorsed. |
| OV-003 | Separate reported baseline and user confirmation | An old revision string is insufficient confirmation evidence. | User must establish the first actual stop. |
| OV-004 | Verify one promotion requirement deeply; expose all other unknowns | Inventory and copied status claims cannot prove project behavior. | Project semantic and runtime coverage remains partial. |
| OV-005 | File-backed recovery without a new memory service | Portable sources and checkpoints work without old chat. | Live memory-service persistence and independent AI session interpretation are unverified. |
| OV-006 | Read-only local adapters with explicit absent/error state | Named tools were not established as installed/configured. | Native Groma/Backlog integration is not qualified by fixture success. |
| OV-007 | Generate privately and propose automation without deploying | User expressly forbids publication or original repository overwrite. | Workflow has not executed on GitHub. |

The original project's decisions and reasoning remain in private pinned source archives and the History view, separate from these overview-engineering choices. A new model must retain earlier interpretations and record any disagreement as a new entry, rather than silently replacing history.


## 12 December 2026: approved document guide and Git publication

See [ORB_DOCUMENT_GUIDE_PLAN.md](ORB_DOCUMENT_GUIDE_PLAN.md). This is the current scope; earlier no-publication statements above are historical. The real user review baseline remains unset.
