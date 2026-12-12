"""One local refresh command. Uses the previously selected checkout unless --repo is supplied."""
from pathlib import Path
import argparse,subprocess,sys,json
ROOT=Path(__file__).resolve().parents[1]
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--repo');p.add_argument('--review-file');a=p.parse_args()
    saved=json.loads((ROOT/'private/source-access.json').read_text(encoding='utf-8')) if (ROOT/'private/source-access.json').exists() else {}
    repo=a.repo or saved.get('checkout','');cmd=[sys.executable,str(ROOT/'scripts/overview.py'),'build','--repo',repo,'--legacy',str(ROOT/'originals/orb-state.json'),'--out',str(ROOT)]
    if a.review_file:cmd+=['--review-file',a.review_file]
    result=subprocess.run(cmd)
    if result.returncode==0:result=subprocess.run([sys.executable,str(ROOT/'scripts/overview.py'),'verify','--out',str(ROOT)])
    raise SystemExit(result.returncode)
