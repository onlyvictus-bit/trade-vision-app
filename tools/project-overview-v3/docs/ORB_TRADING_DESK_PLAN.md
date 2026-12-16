# Saved Trading Desk frontend plan

Status: proposed; implementation not started; paper/single-stock scope recommended, not accepted by user yet.

Original brief SHA-256: 5a0ad10308a3464e669a7b8726af72c7931a66e345c29488cbe8192960d7bc21; bytes: 9678. Complete original follows. Source identities and verification limits: reports/orb-desk-plan-sources.json.

**The next step should be an ORB Trading Desk: one landing page that helps you see today’s setup, understand why it is ready or blocked, and manage a paper trade.** We can reuse the existing ORB backend and panels.

My recommendation is to design **paper trading first**, with the mode clearly visible. Live orders need a separately verified broker connection and order-management flow. Those are not established by the documentation guide or the existing graph.

I checked the saved application source again: it already contains **ORB Paper Guidance** inside Jarvis and **ORB Timing Lab** inside Research. The current guidance button says **“Analyze RELIANCE ORB”**, so a general stock-selection flow needs verification before the new page promises it.

**These are the details we need before designing it:**

| Detail we need | Easy meaning | Example | Why it matters |
|---|---|---|---|
| **1. Main purpose** | What should you accomplish on this page? | “Check today’s ORB setup and record an eligible paper trade.” | Keeps the page focused. |
| **2. Trading mode** | Historical replay, paper trading, or live trading? | A permanent **PAPER MODE** label at the top. | You must always know whether money is involved. |
| **3. Market and instruments** | Which exchange and products are supported? | NSE cash stocks; derivatives only if their separate requirements are implemented. | Different products need different prices, quantities and execution rules. |
| **4. Stock selection** | One selected stock or a list of stocks? | Watchlist on the left; selected stock details in the centre. | Current RELIANCE-specific behaviour must be addressed. |
| **5. Data source** | Where do prices and candles come from? | Imported CSV, replay data or a verified feed. | An imported price must not look like a live price. |
| **6. Data freshness** | How recent and complete is the data? | “Last completed candle: 09:31 IST. Feed delayed.” | Prevents decisions based on old or missing data. |
| **7. Opening-range settings** | Which period creates the range? | Display the selected range’s start/end time, high and low. | The trader needs to understand which levels the setup uses. |
| **8. Strategy selection** | Which implemented ORB path is being used? | Classic ORB, or adaptive assessment when available. | Classic and adaptive behaviour have separate rules and proof paths. |
| **9. Setup explanation** | Why did the engine identify this opportunity? | “A completed candle closed above the opening-range high.” | Makes the result understandable. |
| **10. Decision and blockers** | What can you do now, and what prevents action? | “WAIT — strategy proof is unavailable.” | A detected setup does not automatically allow a trade. |
| **11. Entry and risk details** | What are the proposed entry, stop, target and quantity? | Show the backend’s values, units and calculation basis. | You need to understand the proposed loss exposure before confirming. |
| **12. Evidence** | What supports this setup? | Strategy version, proof status, applicable result and limitations. | A strategy name or test file is insufficient evidence. |
| **13. Confirmation flow** | What must happen before recording a paper trade? | Review the exact server proposal and explicitly confirm it. | Keeps the displayed decision and recorded trade consistent. |
| **14. Trade management** | What happens after a trade is recorded? | Open position, current state, exit reason and outcome. | The page must support the full trade lifecycle. |
| **15. History and recovery** | What happens after refresh, disconnection or reopening tomorrow? | Restore the server’s saved trade state and show any uncertainty. | Avoids duplicate records or forgotten positions. |
| **16. Device and usability** | How should it work on desktop and mobile? | Large chart on desktop; stacked summary and controls on mobile. | The important decision must remain easy to read. |

**The first screen should answer these six questions quickly:**

| Question | What the landing page should show |
|---|---|
| **What am I looking at?** | Selected stock, date, market session and trading mode. |
| **Can I trust the data?** | Source, last update, last completed candle and missing-data warnings. |
| **What is happening?** | Candlestick chart, opening range and the selected setup. |
| **What does the system suggest?** | Plain-English decision, reasons and blockers. |
| **What is the proposed risk?** | Entry, stop, target, quantity and estimated exposure where supported. |
| **What can I do next?** | One appropriate primary action, such as **Analyze**, **Review paper trade**, or **View open trade**. |

A useful starting layout would look like this. This is a **proposed layout**, not a claim that every control is already implemented:

```text
┌─────────────────────────────────────────────────────────────────┐
│ ORB TRADING DESK     PAPER MODE     Market time     Data health   │
├─────────────────────────────────────────────────────────────────┤
│ Stock selector       Session date       Strategy / range        │
├───────────────┬─────────────────────────┬───────────────────────┤
│ WATCHLIST     │ PRICE CHART             │ SETUP & DECISION      │
│               │                         │                       │
│ Stock names   │ Candles                 │ Ready / Wait / Blocked│
│ Setup state   │ Opening-range levels    │ Why this result?      │
│ Data state    │ Entry / stop / target   │ What is missing?      │
│               │                         │ Entry, stop, risk     │
│               │                         │ Appropriate action    │
├───────────────┴─────────────────────────┴───────────────────────┤
│ OPEN PAPER TRADE / TODAY'S RECORDS / WARNINGS                    │
├─────────────────────────────────────────────────────────────────┤
│ Expand: Proof · Strategy rules · Research · History · Sources   │
└─────────────────────────────────────────────────────────────────┘
```

**We should reuse the existing work with these checks:**

| Existing part | How it helps the landing page | What still needs checking |
|---|---|---|
| **ORB Paper Guidance panel** | Starting point for analysis, reasons, proposed levels and paper confirmation. | General stock selection, current API behaviour and the complete user journey. |
| **ORB Timing Lab** | Research tool for comparing opening windows. | Keep its research results clearly labelled when linked from the desk. |
| **Classic ORB engine and proof path** | Supplies setups and proof-related information. | Resolve which stop rule applies; the recorded core/discovery stop difference remains relevant. |
| **Adaptive AFRE subsystem** | Supplies additional assessments and its own policy/proof information. | Show its actual availability and mode. Catalogue presence does not establish permission to trade. |
| **Paper ledger and outcome records** | Supports saved paper activity and subsequent outcomes. | Verify refresh, duplicate prevention, errors and state recovery through the actual UI. |
| **Project Overview and document guide** | Explains the project, source files and unfinished work. | Link it through **Help / Project reference**, so the trading screen stays short. |

**For the first version, I recommend this scope:**

| Include first | Add after the first flow works |
|---|---|
| Selected stock and clearly labelled data source | Large multi-stock scanner |
| Chart with opening-range levels | More chart tools and custom layouts |
| Setup explanation and visible blockers | Additional strategy controls |
| Backend-supplied entry, stop and target | Advanced exit/sizing controls that need further implementation |
| Proof details and explicit paper confirmation | Live broker order flow |
| Open paper trade, history and recovery | Broader portfolio and account features |

Keeping the current panels alone would require the least work, but you would still move between workspaces. A **dedicated ORB Trading Desk using the existing components and APIs** gives you one coherent workflow. A larger combined research, scanning and live-execution terminal would introduce substantially more integration work.

**The next concrete deliverable should be a clickable desktop/mobile design plus a field-to-API table.** Every visible value and button should have an identified backend source, an unavailable state and an acceptance check. The key design acceptance test is: **select a stock → inspect valid data → understand the setup and blockers → review an eligible paper proposal → confirm it → reopen the saved trade without duplication.**

The one decision needed before that design is whether you accept the recommended starting scope: **an ORB Trading Desk for paper trading, initially using one selected stock at a time.**

## Checks before implementation

- Confirm mode, market, products and data feed.
- Verify stock selection beyond the current RELIANCE handler.
- Agree opening range and applicable stop semantics.
- Map each UI field to exact request/response fields, units and strategy version.
- Validate freshness, missing candles, expired tickets and server revalidation.
- Verify duplicate prevention, open trade recovery and failure handling.
- Define loading, empty, offline, error and missing-proof states.
- Test desktop, mobile, keyboard and the complete paper-trade journey.

Before implementation compare target branch blob hashes; if changed recheck only affected contracts/dependencies. This avoids unnecessary rereads without assuming sources remain current.

## D03 Order Flow supplement · 16 December 2026

Application 8f9a788d. Existing 37 topics and 251 functions retained. 73 additional D03 entries bring the function inventory to 324. The 307 standalone source entries include controls, outputs, functions, callbacks and event bindings. They are separate from business features.

Independent simulated ES session or validated local import. No Dhan, shared replay, price alignment, order authority or live inference. The embedded sandbox restricts JSON downloads. Earlier snapshots and tests remain historical. The 21 disconnected functions are separate.

Open site/index.html#order-flow-audit. Expand the supplement and search by name, source symbol or feature ID. The original frozen application snapshot has not been refreshed.
