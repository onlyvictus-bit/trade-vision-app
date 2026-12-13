"""Prepare an explicit public subset. Original private package stays intact."""
from pathlib import Path
import argparse,hashlib,json,re,shutil,datetime,xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
def digest(raw):return hashlib.sha256(raw).hexdigest()
def scrub(text):
    return re.sub(r'[A-Za-z]:[\\/]+Users[\\/]+[^\s"<>]+','[private-local-path]',text)
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--dest',required=True);a=parser.parse_args();dest=Path(a.dest).resolve()
    if dest==ROOT or ROOT in dest.parents:raise SystemExit('Destination must be outside the private package')
    if dest.exists() and any(dest.iterdir()):raise SystemExit('Use an empty reviewed destination; existing content is never removed')
    dest.mkdir(parents=True,exist_ok=True);included=[];transforms=[]
    def put(rel,raw,source=None):
        p=dest/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(raw)
        included.append({'path':rel,'bytes':len(raw),'sha256':digest(raw),'source_path':source or rel})
    for folder in ['site','scripts','schema','tests','docs','workflows']:
        for p in sorted((ROOT/folder).rglob('*')):
            if not p.is_file() or '__pycache__' in p.parts or '.pytest_cache' in p.parts or p.suffix=='.pyc':continue
            rel=p.relative_to(ROOT).as_posix();raw=p.read_bytes()
            # Generated website and tested implementation are byte-identical. Docs may contain local paths.
            if folder=='docs':
                text=raw.decode('utf-8');clean=scrub(text).encode('utf-8')
                if clean!=raw:transforms.append({'path':rel,'reason':'Machine-specific user path redacted','original_sha256':digest(raw)});raw=clean
            put(rel,raw)
    for rel in ['originals/orb-state.json','originals/trade-vision-orb-strategy-check-v2.html','OPEN_PREVIEW.cmd']:
        put(rel,(ROOT/rel).read_bytes())
    names=['orb-desk-plan-checks.json','orb-desk-plan-sources.json','orb-desk-plan-desktop.png','orb-desk-plan-mobile.png','orb-desk-publication-verification.json','VERIFICATION.md','orb-map-checks.json','orb-status-checks.json','pipeline-tests.json','browser-tests.json','orb-index-recheck-20261212.json','orb-document-guide-checks.json','orb-document-browser-checks.json','orb-document-inputs.json','orb-graph-preview.png','orb-graph-mobile-preview.png','orb-document-guide-desktop.png','orb-document-guide-mobile.png']
    for name in names:
        p=ROOT/'reports'/name
        if not p.exists():continue
        raw=p.read_bytes()
        if p.suffix in ['.json','.md']:
            clean=scrub(raw.decode('utf-8')).encode('utf-8')
            if clean!=raw:transforms.append({'path':'reports/'+name,'reason':'Machine-specific user path redacted','original_sha256':digest(raw)});raw=clean
        put('reports/'+name,raw)
    # A redacted derivative of historical JUnit retains every case/result and original hash provenance.
    xmlraw=(ROOT/'private/orb-map-upgrade/tests.xml').read_bytes();xmlclean=scrub(xmlraw.decode('utf-8')).encode('utf-8')
    def outcomes(raw):
        return [(x.get('classname'),x.get('name'),x.find('failure') is not None,x.find('error') is not None,x.find('skipped') is not None) for x in ET.fromstring(raw).iter('testcase')]
    if outcomes(xmlraw)!=outcomes(xmlclean):raise SystemExit('Redaction changed test outcomes')
    put('evidence/orb-application-tests.xml',xmlclean,'private/orb-map-upgrade/tests.xml')
    run=json.loads((ROOT/'reports/orb-map-application-tests.json').read_text(encoding='utf-8'))
    def scrub_obj(v):
        if isinstance(v,dict):return {k:scrub_obj(x) for k,x in v.items()}
        if isinstance(v,list):return [scrub_obj(x) for x in v]
        return scrub(v) if isinstance(v,str) else v
    run=scrub_obj(run);run['summary']=next((line for line in reversed(run['summary'].splitlines()) if line.strip()),'Unknown')
    original_binding=run['junit_binding']['sha256'];run['junit_binding']['sha256']=digest(xmlclean)
    run['public_derivative']={'original_xml_sha256':digest(xmlraw),'original_binding_sha256':original_binding,'original_report_sha256':digest((ROOT/'reports/orb-map-application-tests.json').read_bytes()),'transform':'Machine paths redacted; console output reduced to original final summary. Every test case name and outcome compared with original XML. No tests rerun by this export.'}
    put('evidence/orb-map-application-tests.json',json.dumps(run,indent=2).encode(),'reports/orb-map-application-tests.json')
    put('evidence/pilot-records.json',(ROOT/'private/pilot-records.json').read_bytes(),'private/pilot-records.json')
    put('evidence/pilot-run.json',(ROOT/'reports/pilot-run.json').read_bytes(),'reports/pilot-run.json')
    for name in ['README.md','RESUME.md','PUBLICATION_SCOPE.md']:
        put(name,(ROOT/'publication'/name).read_bytes(),'publication/'+name)
    put('.gitignore',b'private/\n__pycache__/\n*.pyc\n.pytest_cache/\nEXPORT_MANIFEST.json\n')
    # Known credential formats are blocked without logging matched values.
    patterns=[r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',r'\b(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}\b',r'\bsk-[A-Za-z0-9_-]{25,}\b',r'\bAKIA[A-Z0-9]{16}\b']
    findings=[]
    for item in included:
        raw=(dest/item['path']).read_bytes()
        try:text=raw.decode('utf-8')
        except UnicodeDecodeError:continue
        if any(re.search(p,text) for p in patterns):findings.append(item['path'])
    if findings:raise SystemExit('Credential-pattern review needed for paths: '+json.dumps(findings))
    data=json.loads((dest/'site/data/project.json').read_text(encoding='utf-8'))
    manifest={'schema':'overview-public-export/1','at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_commit':data['snapshot']['commit'],'content_digest':data['content_digest'],'files':included,'transformations':transforms,'excluded':['private/ source archives, machine access and checkpoints','originals/ private briefs and pasted conversations (hash/coverage receipt included)','raw local logs','private ZIP and runtime caches'],'credential_pattern_matches':[],'limits':'Pattern scan is not a universal secret detector. Included page/state originate from the explicitly requested overview. Workflow remains a template; no Pages deployment.'}
    (dest/'PUBLIC_MANIFEST.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    print(json.dumps({'destination':str(dest),'files':len(included),'bytes':sum(x['bytes'] for x in included),'source_commit':manifest['source_commit'],'transformations':transforms},indent=2))
if __name__=='__main__':main()
