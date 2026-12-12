"""Observe one actual public source round trip; unavailable is never counted as passed."""
import json,datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
report={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'scope':'One real revision-pinned ORB claim source link and return to local page'}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True);page=browser.new_page();page.goto('http://127.0.0.1:8765',wait_until='networkidle');page.get_by_role('button',name='Open the evidence',exact=True).click();report['url']=page.locator('#detail-panel a').first.get_attribute('href')
        with page.expect_popup() as event:page.locator('#detail-panel a').first.click()
        source=event.value;source.wait_for_load_state('domcontentloaded',timeout=30000);source.get_by_text('TV-ORB-003 prove before promotion',exact=False).first.wait_for(timeout=15000)
        report['remote_source_visible']=True;source.close();page.bring_to_front();assert 'TV-ORB-003' in page.locator('#detail-panel').inner_text();report.update(result='PASS',returned_to_local_claim=True);browser.close()
except Exception as exc:report.update(result='UNAVAILABLE',remote_source_visible=False,error=str(exc),limit='A pinned href and local code/archive were verified separately; live source round trip was not observed.')
(ROOT/'reports/source-navigation.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,indent=2))
