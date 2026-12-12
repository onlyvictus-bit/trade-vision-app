# Overview architecture

Pinned Git objects → two independent exact-path enumerations → immutable manifest → safe Markdown source archive and read queue → preserved legacy/imported claims plus scoped observations/reviews → shared versioned JSON → static Resume / Map / Documents / Progress / Evidence views.

`overview.py` uses the standard library and local Git. Raw source bytes are the preservation authority. Hashes bind content, not interpretation. Local JSON adapters never claim native Groma/Backlog presence. Claims carry source refs; relationship origins and directions remain explicit. The review ledger is append-only through a serialized writer; refresh retains prior good snapshots. `preview.py` serves only `site/` on loopback. No private checkpoint or trading endpoint is exposed.

Original React/Vite/FastAPI application code is unchanged. An unchanged original v2 cockpit remains in the historical view. Copy Context exports references and limits, while portable private state contains original briefs, source archives, snapshots, queues and progress. No external memory backend is assumed.
