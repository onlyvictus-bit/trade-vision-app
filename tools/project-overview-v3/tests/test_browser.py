"""Observed acceptance against the actual loopback page and isolated browser fixtures."""
from pathlib import Path
import json,traceback,time,hashlib,datetime
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
results=[]
def check(name,fn):
    try:
        detail=fn();results.append({'name':name,'status':'passed','detail':detail})
    except Exception as exc:
        results.append({'name':name,'status':'failed','error':str(exc),'trace':traceback.format_exc()})

def run():
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
        page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto('http://127.0.0.1:8765',wait_until='networkidle');page.wait_for_function('window.Overview && window.Overview.data')
        check('desktop resume and exactly one action',lambda:assert_resume(page))
        page.screenshot(path=str(ROOT/'reports/desktop.png'),full_page=True)
        check('pilot evidence and revision-pinned source',lambda:assert_pilot(page))
        check('file inventory search',lambda:assert_files(page))
        check('all section views share the record model',lambda:assert_views(page))
        check('keyboard navigation and focus',lambda:assert_keyboard(page))
        check('untrusted title renders as text',lambda:assert_xss(page))
        check('missing JSON retains last good with visible warning',lambda:assert_missing(page))
        check('duplicate item is rejected',lambda:assert_duplicate(page))
        check('schema mismatch is rejected',lambda:assert_schema(page))
        check('generator failure remains visible',lambda:assert_sync(page))
        check('partial read remains explicit',lambda:assert_partial(page))
        check('refresh does not confirm review baseline',lambda:assert_no_confirmation(page))
        check('Copy Context for AI is usable',lambda:assert_copy(page))
        check('stale snapshot warning',lambda:assert_stale(page))
        check('review checkpoint can be exported explicitly',lambda:assert_export(context))
        check('fresh browser can resume without prior chat or storage',lambda:assert_fresh(browser))
        mobile=context.new_page();mobile.set_viewport_size({'width':390,'height':844})
        mobile.goto('http://127.0.0.1:8765',wait_until='networkidle');mobile.wait_for_function('window.Overview && window.Overview.data')
        check('mobile stacked page without document overflow',lambda:assert_mobile(mobile))
        mobile.screenshot(path=str(ROOT/'reports/mobile.png'),full_page=True)
        check('original v2 cockpit remains accessible',lambda:assert_legacy(page))
        offline=context.new_page();offline.goto((ROOT/'site/index.html').as_uri(),wait_until='load');offline.wait_for_function('window.Overview && window.Overview.data')
        check('direct-file opening clearly labels frozen export',lambda:assert_offline(offline))
        check('private checkpoints are not served',lambda:assert_private(page))
        check('new page has no JavaScript exceptions',lambda:assert_errors(errors))
        browser.close()
    report={'scope':'Local static overview desktop/mobile and browser-only synthetic failure fixtures; not trading application acceptance','browser':'Installed Chromium via Python Playwright','results':results,'passed':sum(r['status']=='passed' for r in results),'failed':sum(r['status']=='failed' for r in results),'human_months_away_ease_of_use':'UNVERIFIED until user tries it'}
    report['at']=datetime.datetime.now(datetime.timezone.utc).isoformat();report['command']='python tests/test_browser.py';report['artifact_hashes']={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in ['site/index.html','site/app.js','site/styles.css','tests/test_browser.py']};report['source_commit']=json.loads((ROOT/'site/data/project.json').read_text())['snapshot']['commit']
    (ROOT/'reports/browser-tests.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,ensure_ascii=True,indent=2));return report['failed']

def assert_resume(page):
    assert 'Project Overview' in page.title()
    assert page.locator('#next-action .section-kicker').count()==1
    assert 'No confirmed stopping point' in page.locator('#resume-summary').inner_text()
    assert page.locator('#source-status').get_attribute('data-level')=='ok'
    return page.locator('#next-action h3').inner_text()
def assert_pilot(page):
    page.get_by_role('button',name='Open the evidence',exact=True).click()
    text=page.locator('#detail-panel').inner_text();assert 'TV-ORB-003' in text and 'verified for stated scope' in text
    href=page.locator('#detail-panel a').first.get_attribute('href');assert '/5472e5d2585abf86398c8cd90d0da0091436446a/' in href
    return href
def assert_files(page):
    page.get_by_role('button',name='Files & folders',exact=True).click();page.locator('#search-input').fill('apps/api/app/orb/proof.py');page.wait_for_timeout(250)
    assert page.locator('#view tbody tr').count()>0
    assert page.locator('#view tbody tr').count()<=100
    page.locator('#view tbody tr').first.click();assert 'proof.py' in page.locator('#detail-panel').inner_text()
    page.get_by_role('button',name='Clear filters',exact=True).click();return 'matching file selected'
def assert_views(page):
    names=['Documents','Implementation','Evidence','Next work','Issues','History','AI memory','Project map']
    for name in names:
        page.get_by_role('button',name=name,exact=True).click();assert page.locator('#view').inner_text().strip()
    return names
def assert_keyboard(page):
    page.locator('#copy-context').focus();page.keyboard.press('Tab');assert page.evaluate('document.activeElement.id')=='confirm-review'
    page.get_by_role('button',name='Documents',exact=True).click();row=page.locator('#view tbody tr').first;row.focus();page.keyboard.press('Enter');assert page.locator('#detail-panel h2').inner_text()
    return 'Tab and Enter operated controls and detail selection'
def assert_xss(page):
    page.evaluate("Overview.data.records.push({id:'fixture-xss',kind:'feature',title:'<img src=x onerror=window.XSS=1>',area:'Project',work_status:'Unknown',evidence_status:'unchecked',read_status:'unread',source_refs:[],dependencies:[]})")
    page.get_by_role('button',name='Implementation',exact=True).click();page.locator('#search-input').fill('fixture-xss');page.wait_for_timeout(250)
    assert '<img' in page.locator('#view').inner_text();assert page.locator('#view img').count()==0;assert page.evaluate('window.XSS') is None
    page.get_by_role('button',name='Clear filters',exact=True).click();return 'No HTML execution'
def refresh(page):
    page.get_by_role('button',name='Refresh data',exact=True).click();page.wait_for_timeout(650)
def assert_missing(page):
    old=page.evaluate('Overview.data.snapshot.commit');page.route('**/data/project.json?*',lambda route:route.fulfill(status=404,body='missing'));refresh(page)
    assert 'REFRESH FAILED' in page.locator('#alert-region').inner_text();assert page.evaluate('Overview.data.snapshot.commit')==old
    page.unroute('**/data/project.json?*');refresh(page);return '404 and cached state both visible'
def fixture_json(page,modify):
    data=json.loads((ROOT/'site/data/project.json').read_text(encoding='utf-8'));modify(data)
    page.route('**/data/project.json?*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(data)));refresh(page)
def assert_duplicate(page):
    fixture_json(page,lambda d:d['inventory'].__setitem__(1,d['inventory'][0]));assert 'Duplicate inventory' in page.locator('#alert-region').inner_text();page.unroute('**/data/project.json?*');refresh(page);return 'same-count duplicate rejected'
def assert_schema(page):
    fixture_json(page,lambda d:d.update(schema='bad-fixture'));assert 'Unsupported' in page.locator('#alert-region').inner_text();page.unroute('**/data/project.json?*');refresh(page);return 'schema failure visible'
def assert_sync(page):
    page.route('**/data/sync-status.json?*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps({'state':'failed','error':'synthetic API outage'})));refresh(page);assert 'synthetic API outage' in page.locator('#alert-region').inner_text();page.unroute('**/data/sync-status.json?*');refresh(page);return 'last generator failure visible'
def assert_partial(page):
    fixture_json(page,lambda d:d['records'][0].update(read_status='partial'));page.get_by_role('button',name='Documents',exact=True).click();page.locator('[data-filter=partial]').check();assert 'partial' in page.locator('#view').inner_text();page.locator('[data-filter=partial]').uncheck();page.unroute('**/data/project.json?*');refresh(page);return 'partial state is filterable'
def assert_no_confirmation(page):
    assert page.evaluate('Overview.review') is None;refresh(page);assert page.evaluate('Overview.review') is None;assert page.evaluate('Overview.data.checkpoint.confirmed_review') is None;return 'refresh left confirmed baseline unset'
def assert_copy(page):
    text=page.evaluate('Overview.contextText()');assert 'Exactly one recommended next action:' in text and 'private/checkpoint.json' in text and 'Source commit:' in text
    page.get_by_role('button',name='Copy context for AI',exact=True).click();page.wait_for_timeout(200)
    assert page.locator('#copy-context').inner_text()=='Context copied' or page.locator('#context-fallback').count()==1;return 'clipboard or selectable-text fallback'
def assert_mobile(page):
    w=page.evaluate('({scroll:document.documentElement.scrollWidth,width:innerWidth})');assert w['scroll']<=w['width']+1,w
    page.get_by_role('button',name='Open the evidence',exact=True).click();assert 'TV-ORB-003' in page.locator('#detail-panel').inner_text();return w
def assert_legacy(page):
    page.get_by_role('button',name='Historical v2 cockpit',exact=True).click();page.wait_for_timeout(700)
    assert 'Historical v2' in page.locator('#view').inner_text();frame=page.frame_locator('iframe');assert 'ORB Complete Audit Cockpit' in frame.locator('h1').inner_text();return 'original iframe and separate source link available'
def assert_offline(page):
    assert 'Frozen offline export' in page.locator('#alert-region').inner_text();return page.locator('#source-status').inner_text()
def assert_errors(errors):
    assert not errors,errors;return 'zero pageerror events'
def assert_stale(page):
    fixture_json(page,lambda d:d['snapshot'].update(scan_time='2000-01-01T00:00:00Z'));assert 'STALE SNAPSHOT' in page.locator('#alert-region').inner_text();page.unroute('**/data/project.json?*');refresh(page);return 'age warning shown for a synthetic old snapshot'
def assert_export(context):
    page=context.new_page();page.goto('http://127.0.0.1:8765',wait_until='networkidle');page.once('dialog',lambda d:d.accept());page.locator('#confirm-review').click()
    with page.expect_download() as info:page.locator('#export-checkpoint').click()
    value=json.loads(Path(info.value.path()).read_text());assert value['explicit_confirmation'];assert value['commit']==page.evaluate('Overview.data.snapshot.commit');page.evaluate('localStorage.clear()');page.close();return 'synthetic browser confirmation exported; real portable baseline untouched'
def assert_fresh(browser):
    context=browser.new_context();page=context.new_page();page.goto('http://127.0.0.1:8765',wait_until='networkidle');assert 'No confirmed stopping point' in page.locator('#resume-summary').inner_text();assert page.locator('#next-action .section-kicker').count()==1
    text=page.evaluate('Overview.contextText()');assert 'Unresolved issues:' in text and 'Changes:' in text and 'Finish condition:' in text;context.close();return 'four restart facts exposed in a clean browser; actual new-AI interpretation and human usability remain unverified'
def assert_private(page):
    response=page.request.get('http://127.0.0.1:8765/private/checkpoint.json');assert response.status==404;return 'HTTP 404 for private state'
if __name__=='__main__':raise SystemExit(run())
