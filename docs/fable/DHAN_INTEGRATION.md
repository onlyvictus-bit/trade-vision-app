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
