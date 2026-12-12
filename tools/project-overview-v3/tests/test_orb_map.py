"""Check the actual expanded map, source bindings and visible inspector."""
from pathlib import Path
import json,hashlib,datetime
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
def run():
    p=json.loads((ROOT/'site/data/project.json').read_text());f=p['orb_flow'];errors=[];checks=[]
    def check(name,fn):
        try:fn();checks.append({'name':name,'result':'PASS'})
        except Exception as e:errors.append({'name':name,'error':str(e)})
    def structure():
        ids={n['id'] for n in f['nodes']};assert len(ids)==len(f['nodes']);assert all(e['from'] in ids and e['to'] in ids for e in f['edges']);assert len(f['variants'])==len({v['id'] for v in f['variants']})
        for n in f['nodes']:
            for k in ['purpose','why','steps','inputs','outputs','example','folders','source_refs','completion','gaps']:assert n[k],(n['id'],k)
        assert not any(e['from']=='orb-map:proof' and e['to']=='orb-map:adaptive-review' for e in f['edges'])
        assert any(e['status']=='gap' and e['to']=='orb-map:decision' for e in f['edges'])
    check('all responsibilities, source fields and separate proof boundaries',structure)
    def hashes():
        for r in f['source_inventory']:
            raw=(ROOT/'private/orb-map-upgrade/sources'/f['revision']/r['path']).read_bytes();assert hashlib.sha256(raw).hexdigest()==r['sha256']
        actual={r['path'] for r in p['inventory'] if r['type']=='blob' and r['path'].startswith('apps/api/app/orb/')};assert actual==set(f['orb_file_ownership']);assert all(f['orb_file_ownership'].values())
    check('every map source hash and ORB file identity is accounted for',hashes)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True);page=browser.new_page(viewport={'width':1600,'height':1000});faults=[];page.on('pageerror',lambda e:faults.append(str(e)));page.goto('http://127.0.0.1:8765',wait_until='networkidle')
        def desktop():
            assert page.locator('[data-node]').count()==len(f['nodes']);assert page.locator('.orb-lane').count()==len(f['lanes']);page.locator('[data-node="orb-map:core"]').click();assert 'NODE INSPECTOR' in page.locator('#detail-panel').inner_text();assert 'apps/api/app/orb' in page.locator('#detail-panel').inner_text();assert 'Why it exists' in page.locator('#detail-panel').inner_text();assert page.locator('.orb-connectors path').count()>0
        check('desktop full map, labeled flow and detailed node inspector',desktop);page.screenshot(path=str(ROOT/'reports/orb-map-desktop.png'),full_page=True)
        def graph_integrity():
            assert set(page.locator('[data-node]').evaluate_all('(xs)=>xs.map(x=>x.dataset.node)'))=={n['id'] for n in f['nodes']}
            assert set(page.locator('[data-edge]').evaluate_all('(xs)=>xs.map(x=>x.dataset.edge)'))=={e['id'] for e in f['edges']}
            assert page.locator('.orb-edge-label').count()==len(f['edges'])
            for n in f['nodes']:assert n['source_refs'][0]['path'] in page.locator('[data-node="'+n['id']+'"]').inner_text()
            assert page.evaluate('''()=>{const xs=[...document.querySelectorAll('[data-node]')];return xs.every((a,i)=>xs.slice(i+1).every(b=>a.offsetLeft+a.offsetWidth<=b.offsetLeft||b.offsetLeft+b.offsetWidth<=a.offsetLeft||a.offsetTop+a.offsetHeight<=b.offsetTop||b.offsetTop+b.offsetHeight<=a.offsetTop))}''')
        check('exact node and arrow sets, full source paths and no overlapping cards',graph_integrity)
        def scrolling_zoom():
            v=page.locator('#orb-graph-viewport')
            assert v.evaluate('(e)=>e.scrollWidth>e.clientWidth&&e.scrollHeight>e.clientHeight')
            v.evaluate('(e)=>{e.scrollLeft=500;e.scrollTop=500}')
            assert v.evaluate('(e)=>e.scrollLeft>0&&e.scrollTop>0')
            page.get_by_role('button',name='Fit width',exact=True).click()
            assert v.evaluate('(e)=>e.scrollWidth<=e.clientWidth+5')
            page.get_by_role('button',name='Reset map zoom to 100 percent',exact=True).click()
            assert v.get_attribute('data-zoom')=='100%'
            page.get_by_role('button',name='Zoom in',exact=True).click();assert v.get_attribute('data-zoom')=='110%'
            page.get_by_role('button',name='Reset map zoom to 100 percent',exact=True).click()
        check('horizontal and vertical scrolling, fit width and working zoom controls',scrolling_zoom)
        def inspector_groups():
            page.locator('[data-node="orb-map:timing"]').click()
            for group in ['documents','code','tests','pending']:
                page.locator('[data-group="'+group+'"]').click();assert page.locator('#orb-'+group).evaluate('(e)=>e.open')
            for group in ['documents','code','tests']:
                links=page.locator('#orb-'+group+' a');assert links.count()>0
                for href in links.evaluate_all('(xs)=>xs.map(x=>x.href)'):assert '/'+f['revision']+'/' in href
            assert 'passed' in page.locator('#orb-tests').inner_text()
            page.locator('[data-node="orb-map:plans"]').click();assert 'Planned' in page.locator('#detail-panel').inner_text()
            page.locator('[data-group="pending"]').click();assert 'awaiting approval' in page.locator('#orb-pending').inner_text()
            page.get_by_role('button',name='Back to selected card',exact=True).click();assert page.locator('[data-node="orb-map:plans"]').get_attribute('aria-pressed')=='true'
        check('four inspector branches open actual sources and preserve planned-status disagreement',inspector_groups)
        def filters():
            page.locator('[data-filter=unread]').check();assert page.locator('[data-node]').count()==0;assert 'No map cards match' in page.locator('#view').inner_text()
            page.locator('[data-filter=unread]').uncheck();assert page.locator('[data-node]').count()==len(f['nodes'])
            page.locator('[data-node="orb-map:core"]').click();page.get_by_role('button',name='Refresh data',exact=True).click();page.wait_for_timeout(400);assert 'Build a current ORB setup' in page.locator('#detail-panel').inner_text()
        check('global filters and selected inspector survive a data refresh',filters)
        def keyboard():
            node=page.locator('[data-node="orb-map:variants"]');node.focus();page.keyboard.press('Enter');page.get_by_text('Read all '+str(len(f['variants']))+' named situations',exact=True).click();assert 'V18' in page.locator('#detail-panel').inner_text();page.get_by_role('button',name='Project overview',exact=True).click();assert page.locator('.map-node').count()>0;page.get_by_role('button',name='ORB full flow',exact=True).click()
        check('keyboard inspector, all named situations and preserved general map',keyboard)
        def mobile():
            page.set_viewport_size({'width':390,'height':844});page.get_by_role('button',name='4 · Separate adaptive ORB path',exact=True).click();assert page.locator('.orb-lane').count()==1;page.locator('[data-node="orb-map:adaptive-host"]').click();assert 'default' in page.locator('#detail-panel').inner_text().lower();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1');page.screenshot(path=str(ROOT/'reports/orb-map-mobile.png'),full_page=True)
        check('mobile scroll frame, route filter and readable boundary inspector',mobile)
        check('no new uncaught browser exceptions',lambda: (_ for _ in ()).throw(AssertionError(faults)) if faults else None);browser.close()
    report={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'result':'PASS' if not errors else 'FAIL','checks':checks,'errors':errors,'node_count':len(f['nodes']),'edge_count':len(f['edges']),'variant_count':len(f['variants']),'source_commit':f['revision'],'scope':'Map content structure/source identity and real desktop/mobile/keyboard UI; not full app/runtime or profitability proof','artifact_hashes':{name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in ['scripts/orb_map.py','site/orb-flow.js','site/orb-graph.css','site/app.js','site/index.html','site/styles.css','tests/test_orb_map.py']}}
    (ROOT/'reports/orb-map-checks.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,indent=2));return 0 if not errors else 2
if __name__=='__main__':raise SystemExit(run())
