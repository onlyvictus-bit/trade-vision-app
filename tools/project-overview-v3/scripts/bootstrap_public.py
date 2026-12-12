"""Verify the public download or initialize a new private local audit from a checkout."""
from pathlib import Path
import argparse,hashlib,json,shutil,subprocess,sys
ROOT=Path(__file__).resolve().parents[1]
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--repo');a=p.parse_args()
    manifest=json.loads((ROOT/'PUBLIC_MANIFEST.json').read_text(encoding='utf-8'));errors=[]
    paths=[r['path'] for r in manifest['files']]
    if len(paths)!=len(set(paths)):errors.append('Duplicate public manifest paths')
    actual={f.relative_to(ROOT).as_posix() for f in ROOT.rglob('*') if f.is_file() and not any(x in f.relative_to(ROOT).parts for x in ['private','__pycache__','.pytest_cache']) and f.suffix!='.pyc'}
    extra=actual-set(paths)-{'PUBLIC_MANIFEST.json'}
    if extra:errors.append('Unexpected public paths: '+', '.join(sorted(extra)))
    for r in manifest['files']:
        f=ROOT/r['path']
        if not f.is_file():errors.append('Missing '+r['path']);continue
        raw=f.read_bytes()
        if len(raw)!=r['bytes'] or hashlib.sha256(raw).hexdigest()!=r['sha256']:errors.append('Changed '+r['path'])
    print(json.dumps({'result':'FAIL' if errors else 'PASS','verified_files':len(paths),'errors':errors,'scope':'Public package path/byte hashes, not a rerun of application tests'},indent=2))
    if errors:return 2
    if a.repo:
        repo=Path(a.repo).resolve()
        if not (repo/'.git').exists():raise SystemExit('Provide an existing authorized Git checkout')
        for src,dst in [('evidence/pilot-records.json','private/pilot-records.json'),('evidence/pilot-run.json','reports/pilot-run.json'),('evidence/orb-application-tests.xml','private/orb-map-upgrade/tests.xml'),('evidence/orb-map-application-tests.json','reports/orb-map-application-tests.json')]:
            target=ROOT/dst
            if target.exists() and target.read_bytes()!=(ROOT/src).read_bytes():raise SystemExit('Existing local evidence differs; preserve and review it before initializing: '+dst)
            target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/src,target)
        return subprocess.run([sys.executable,str(ROOT/'scripts/refresh.py'),'--repo',str(repo)]).returncode
    return 0
if __name__=='__main__':raise SystemExit(main())
