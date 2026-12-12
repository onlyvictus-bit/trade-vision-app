"""Create a private portable ZIP and independently verify every included path/hash."""
from pathlib import Path
import json,hashlib,zipfile,datetime,subprocess,sys
ROOT=Path(__file__).resolve().parents[1]
EXCLUDED_NAMES={'preview.json','preview-stdout.txt','preview-stderr.txt','build.lock'}
def digest(raw):return hashlib.sha256(raw).hexdigest()
def main():
    check=subprocess.run([sys.executable,str(ROOT/'scripts/verify_delivery.py')])
    if check.returncode:raise SystemExit('Delivery verification failed; no export replaced')
    files=[];omissions=[]
    for path in sorted(ROOT.rglob('*')):
        if not path.is_file():continue
        rel=path.relative_to(ROOT).as_posix()
        if path.name in EXCLUDED_NAMES or '__pycache__' in path.parts or '.pytest_cache' in path.parts or path.suffix=='.pyc' or rel in {'EXPORT_MANIFEST.json','reports/package-verification.json'}:
            omissions.append({'path':rel,'reason':'Runtime/cache/self-referential packaging metadata; not source or review state'});continue
        files.append({'path':rel,'bytes':path.stat().st_size,'sha256':digest(path.read_bytes())})
    data=json.loads((ROOT/'site/data/project.json').read_text());manifest={'schema':'private-overview-export/1','created_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_commit':data['snapshot']['commit'],'content_digest':data['content_digest'],'files':files,'excluded_runtime_files':omissions,'scope':'Complete local overview sources, original inputs, retained private snapshots/archives and reports; application Git checkout is external. No source/review history intentionally omitted.'}
    manifest_file=ROOT/'EXPORT_MANIFEST.json';manifest_file.write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    archive=ROOT.parent/'TRADE_VISION_PROJECT_OVERVIEW_V3.zip';temporary=archive.with_suffix('.tmp.zip');prefix=ROOT.name+'/'
    with zipfile.ZipFile(temporary,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for row in files:z.write(ROOT/row['path'],prefix+row['path'])
        z.write(manifest_file,prefix+'EXPORT_MANIFEST.json')
    failures=[]
    with zipfile.ZipFile(temporary) as z:
        actual=z.namelist();expected={prefix+r['path'] for r in files}|{prefix+'EXPORT_MANIFEST.json'}
        if len(actual)!=len(set(actual)):failures.append('Duplicate archive entries')
        if set(actual)!=expected:failures.append('Missing/extra archive paths')
        for row in files:
            body=z.read(prefix+row['path'])
            if digest(body)!=row['sha256'] or len(body)!=row['bytes']:failures.append(row['path'])
    if failures:raise SystemExit(json.dumps({'archive_not_promoted':True,'failures':failures}))
    temporary.replace(archive)
    report={'result':'PASS','archive':archive.name,'bytes':archive.stat().st_size,'sha256':digest(archive.read_bytes()),'verified_content_files':len(files),'manifest_in_archive':True,'missing_extra_duplicate_mismatched':failures,'scope':'Reopened ZIP and compared exact path set, lengths and SHA-256 for every included file; runtime omissions are declared in EXPORT_MANIFEST.json','created_at':manifest['created_at']}
    (ROOT/'reports/package-verification.json').write_text(json.dumps(report,indent=2),encoding='utf-8');(ROOT.parent/'TRADE_VISION_PROJECT_OVERVIEW_V3.sha256').write_text(report['sha256']+'  '+archive.name+'\n',encoding='utf-8');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
