# Dhan data integration · local campaign

Approved phases 1–8 on 8880cb3e. No installation needed. Existing offline sources stay available. The main MOCK process forbids broker credentials. Use a separate data-only service with Windows credential storage, explicit local origin checks and a fixed route list. Reusing the main credential endpoints would mix unrelated secrets. Manual file imports alone cannot provide live observations.

1. Masked client ID, transient password field and disabled trading control.
2. Validate before replacement, profile expiry, explicit renewal or active-session opt-in, disconnect and removal.
3. Resolve NSE equities, request minute history and reuse existing import validation.
4. One shared feed, separate staleness, completed candles and forming prices.
5. Reuse Stock App and replay. Paper decisions use an explicitly selected closed snapshot.
6. Bounded local depth recording. Keep estimated flow separate from demo data.
7. Selected expiry, OI, IV and estimated GEX. No order permission.
8. Append inventory, update project evidence and exercise offline fixtures, browser and build.

No live account verification without operator credentials. Initial scope excluded publication. The follow-up approved a commit and GitHub push after successful tests. No deployment.

## Local handoff and decisions

Start `scripts/orb-local/Start-Chart.ps1` from this checkout. It starts the optional market service via Start-ORB. Use Node 24 and the existing local Python environment. The service binds 127.0.0.1:8771. The original MOCK service at 8017 receives no Dhan token. If the market companion is down the desk retains the historical workflow.

1. Open http://127.0.0.1:5197/#orb and choose Dhan API Settings. Paste credentials only there on a trusted local machine. The browser sends them to the loopback service and clears both inputs. Avoid sharing browser network captures. The service validates the profile before storing a Windows generic credential under TradeVision/MarketData/Dhan/v1. A local OS user or process with the same rights can access it.
2. Check profile expiry and plan. Test Connection reconnects after a restart. Renewal can invalidate another app's token. Active web tokens only. Auto-renew starts off and needs the service running. Disconnect leaves the credential saved. Remove deletes that local credential after confirmation. Neither action revokes the token at Dhan.
3. Expand the Dhan market data tray. Load NSE EQ history by symbol and dates. The detailed public master supplies the ID, tick size and expiry-specific contract lot size. The UI keeps at most 5,000 closed minutes. Regular session only.
4. Start live & record starts one shared Full subscription, continuing when you close the tab. Use Stop feed or Disconnect to end it. Live requires a trade at most 15 seconds old. Tick-built minutes can miss trades, especially on startup and reconnect. History takes precedence on overlaps.
5. Preview Dhan candles in D03 or expand Dhan market data in the original Trade chart. Use closed bars in ORB pins a snapshot. Run paper guidance separately. Verify symbol and decision cutoff. No automatic action, order or proof promotion. Source CSV validation, original chart, indicators and replay are reused.
6. Select Dhan depth in D03. Follow feed refreshes the terminal. For stable replay load recorded depth and select Recorded replay. Local file %LOCALAPPDATA%/TradeVision/DhanDepth/dhan_depth_recordings.json retains 2,000 updates per security, separate from credential removal. Latest recorded day only. Five levels only. Delta, footprint and CVD are estimates. No historical tick service or synchronized replay.
7. Find expiries and load a chain. C04 shows provider OI, IV and gamma. GEX assumes positive call and negative put contributions with exchange lots. It is an estimate, subject to provider OI units. No claim of dealer positioning. D03 uses only the selected expiry and checks the receipt time. Historical proof and calendar coverage do not change.
8. Open the Dhan audit in Development or Audit view. Earlier checks refer to their original revisions. The new 24 functions are amber for incomplete live verification or blue for restricted trading. The catalog counts companion actions separately from paper backend routes. The public overview remains frozen with a dated supplement.

## Traceability

| Function | Component | Local action | Backend source |
| --- | --- | --- | --- |
| D01.DH01 Account and market health | DhanSettings | status | apps/api/app/dhan_service.py#Desk.status |
| D01.DH02 Validate and replace Windows credential | DhanSettings | save | apps/api/app/dhan_vault.py#WindowsVault.write |
| D01.DH03 Test connection and reconnect | DhanSettings | test | apps/api/app/dhan_service.py#Desk._check |
| D01.DH04 Token countdown and two-hour warning | DhanSettings | status | apps/api/app/dhan_service.py#expiry |
| D01.DH05 Renew active web token | DhanSettings | renew | apps/api/app/dhan_service.py#Desk._renew |
| D01.DH06 Opt in to last-hour renewal | DhanSettings | auto | apps/api/app/dhan_service.py#Desk.maintain |
| D01.DH07 End active session and stop recording | DhanSettings | disconnect | apps/api/app/dhan_service.py#Desk._disconnect |
| D01.DH08 Remove local credential after confirmation | DhanSettings | remove | apps/api/app/dhan_vault.py#WindowsVault.remove |
| D08.DH01 Real trading disabled | DhanSettings | status | apps/api/app/dhan_service.py#Desk.status |
| D02.DH01 Resolve NSE equity and security ID | DhanControls | history | apps/api/app/dhan_data.py#MarketData.resolve |
| D02.DH02 Load one-minute history by date | DhanControls | history | apps/api/app/dhan_data.py#MarketData.history |
| D02.DH03 Start full feed and local recording | DhanControls | start | apps/api/app/dhan_feed.py#Feed.start |
| D02.DH04 Stop shared feed | DhanControls | stop | apps/api/app/dhan_feed.py#Feed.stop |
| D02.DH05 Forming price and freshness | DhanControls | snapshot | apps/api/app/dhan_feed.py#Feed.snapshot |
| D03.DH01 Preview observed closed bars on Stock App | DhanChart | snapshot | apps/api/app/dhan_feed.py#Feed._ingest |
| D03.DH02 History preview and indicator replay | DhanChart | history | apps/api/app/dhan_data.py#MarketData.history |
| D03.DH03 Pin closed candles for existing paper guidance | DhanControls | history | apps/api/app/dhan_data.py#MarketData.history |
| D03.DH04 Load bounded depth replay | DhanDepth | recordings | apps/api/app/dhan_feed.py#Feed.recordings |
| D03.DH05 Observe five-level depth and heatmap | DhanFlow | snapshot | apps/api/app/dhan_feed.py#decode_full_packet |
| D03.DH06 Estimated footprint, imbalance and delta | DhanFlow | snapshot | apps/api/app/dhan_feed.py#decode_full_packet |
| C04.DH01 Select an option expiry | DhanControls | expiries | apps/api/app/dhan_data.py#MarketData.expiries |
| C04.DH02 View contract OI, IV, gamma and lot | DhanOptionsTable | options | apps/api/app/dhan_data.py#MarketData.options |
| C04.DH03 Estimated GEX by strike and selected expiry | DhanOptionsTable | options | apps/api/app/dhan_data.py#_gex |
| D03.DH07 Selected-expiry GEX profile by receipt time | DhanDepth | options | apps/api/app/dhan_data.py#_gex |

Dhan dependency fingerprints use LF-normalized bytes for stable comparison across Windows checkouts. The public manifest uses exact Git blob contents, since 31 original files in this checkout have different working-copy line endings or bytes. The original files were left alone.

## Connected chart correction · base 4ba6f7ef · December 16

Existing Dhan phases 3–6 and 8. Local only. Initial untracked file apps/web/reliance-test.html is preserved. Working hashes recorded in outputs/orb-dhan-auto/baseline.json outside the checkout.

1. Reuse the shared ORB chart and the current data service. Select a stock and candle length on the main page. Fetch only validated data, check the first session minute and reject mismatched or late responses. Keep paper decisions explicit.
2. Use selected-symbol depth for analysis. Show the ES simulation only by explicit choice. Match session, interval and source. Never recreate depth from candles.
3. Test changes, keep the earlier desk reference and record the summary gaps in the next-action list. Keep real orders disabled.

Leaving a separate link would fragment the workflow. Automating just Load history would leave the wrong timeframe and demo active. The combined approach keeps one selection for chart and data, with an isolated frozen paper decision. Test by changing stocks during a request and checking gaps without a depth recording. Reject the result if another stock or synthetic data appears.

### Verified locally

See orb-integration/DHAN_CHART_CHECK.json. Select Dhan · NSE on #orb while connected. The desk automatically requests the chosen stock's closed history and shows the selected 1m, 5m or 15m interval. Use the date input for a specific day. The provider omitted the first requested minute in a single-session test. An extra day now precedes the requested range and gets trimmed. A missing opening minute or a gap pauses paper guidance. The explicit action uses a frozen snapshot and can take up to 60 seconds. Return to Dhan preview to refresh. Saved and CSV sources are still available.

Order Flow uses Dhan only for the selected stock and date. Explicit ES demo and recorded replay are separate. Missing depth shows candle volume labelled by direction. Real-time depth verification remains open. ORB-DESK-01 in orb-integration/ORB_NEXT_ACTION.md tracks the original Trading desk summary. No orders, credentials, raw provider payloads or recordings were added to the audit.

## Combined Order Flow · 17 December 2026

The approved local extension uses the existing D03 chart, data-only companion and original standalone asset. It adds instrument-master verified stock options, explicit switching and a separate FullDepth connection. The Full feed provides observed trades. A depth-only message can never create a trade. Live DOM and the heatmap share the selected book. Both are scoped to the subscription and bounded in memory. Recorded five-level replay stays separate.

The gamma strip shows the underlying price context for option premiums. Only a current stock chart can overlay same-session stock levels. The first three controls cover selected or nearest expiry, 0DTE and all available expiries. Receipts refresh about once per minute while open. A missing expiry or unavailable slice stays unavailable. Compare walls, relative exposure and zero estimates independently before relying on them.

The original installation is a demo. The supplied test report describes import, depth age and numeric limitations. The Dhan frame blocks external file imports, recomputes estimates, bounds depth spans and preserves unavailable states. The standalone ES asset is unchanged. See orb-integration/DHAN_FLOW_CHECK.json for evidence and the remaining market-hours milestone.

### Historical view correction · approved 17 December 2026

INTENT: Add a visibly labelled pressure estimate in D03 using only actual closed candles. Preserve original history, recorded depth and ES demo. Verify real stock and premium frames, rendered cells, heat bands, changes on replay, and no invented resting orders or gamma on a premium axis. Keep estimates outside trading, paper inputs, storage and feed state. Use the existing wrapper and isolate the estimate transform so the OHLC view remains available.

## D03 candle estimates · 17 December 2026

D03 now offers Estimated from candles and Candles only when there is history without usable book updates. The original Quantum asset remains unchanged. DhanFlow uses dhanCandleEstimate.ts, dhanEstimateTemplate.ts and dhanEstimateRenderer.js inside the existing frame. The estimator spreads each minute's volume across its tick range, using close location to estimate direction. Flat volume contributes to heat without a directional assignment. Incomplete or inconsistent minute sets fall back to the aggregate bar. Invalid input or unavailable tick size suppresses the estimate.

The side ladder shows estimated volume by price. Only actual snapshots support DOM. Current stock GEX stays on a separate strike scale and disappears in the chart during earlier replay steps. Pattern counts cover visible candidates. Zero is valid. No change to guidance, order entry or credentials.

## Approved D03 live correction and daily archive

Plan on local 4ba6f7ef. Align the existing two second receiver clock allowance and retain the 15 second stale gate. Compare deep and five-level quotes before combining them. Keep a single iframe and batch redraws. Backfill the selected session with real closed prices without creating historical trades. Record market-only observations outside Git for later research. Compare stock, option, archive and recovery after restarting only the Dhan companion. No orders.


## D03 research replay and live corrections | 17 December 2026

Open Order Flow and choose Research replay. Select a date and security, then Load replay. Reset, step, play and Latest use the saved minute clock. Inspect saved chain shows individual strikes. Download backtest CSV exports the selected expiry on a minute grid. Download replay JSON includes saved market observations for that selection, including sampled books and all available chain receipts. Downloads contain the entire selection regardless of cursor.

The receiver keeps market-only JSONL in the Windows local profile under TradeVision/DhanDepth/dhan_market_research by receipt date, exchange and ID. Backfilled candles keep their market timestamps. Real capture depends on the selected instrument, account data access, connectivity and available disk. Review the archive warning and dropped count. The enhanced sampler targets the selected option expiry or nearest equity expiry during market hours. No unobserved old chain, order book or Rho values are inferred. See orb-integration/DHAN_RESEARCH_CHECK.json for actual runtime limits and checks.

## Approved D03 refresh and concentrated liquidity | 17 Dec 2026

Plan from 4ba6f7ef + existing local work. Check the stock and call service identity before reloading only Dhan. Separate trade freshness, depth receipts and recorded replay. Validate sparse Full packets against independent timestamped Dhan quotes. Preserve the stale gate and never infer a trade from a book. Show only dense quotes on the actual chart, tied to replay time. Require consecutive automatic option observations, archive readback and visible chart checks. Orders stay disabled.


## D03 automatic capture after restart | 17 December 2026

The user approved restarting only the local Dhan service. After a blocked first attempt, an approved identity-checked restart succeeded. Local port 8771 now runs the enhanced recorder. The selected instrument is RELIANCE 29 December 1240 CALL. Real orders stay disabled. Never expose credentials or private recordings in Git.
The maintenance loop now saves provider minutes and samples the selected or nearest chain. useDhan merges incremental history separately from WebSocket updates. A late trade is independent of account connection and recent book receipt. D03 uses a live session or a recorded day, with an expandable chart and a separate underlying-strike scale. See orb-integration/DHAN_AUTOMATIC_CHECK.json.
