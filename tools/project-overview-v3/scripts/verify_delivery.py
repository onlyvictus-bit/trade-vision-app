"""Verify delivered files and observed test bindings; no project-wide semantic claim."""
from pathlib import Path
import json,hashlib,subprocess,sys,datetime
from overview import read_json,validate_project,content_digest
ROOT=Path(__file__).resolve().parents[1]
def run():
    errors=[];data=read_json(ROOT/'site/data/project.json',{})
    errors+=validate_project(data)
    if data.get('content_digest')!=content_digest(data):errors.append('Project content digest changed')
    if data.get('legacy_state')!=read_json(ROOT/'originals/orb-state.json'):errors.append('Original JSON values lost or changed')
    if data.get('orb_flow'):
        from orb_map import recorded_checks
        try:
            run,cases=recorded_checks(ROOT,data['snapshot']['commit'])
            if not cases or run.get('overall_warning'):errors.append('Application test evidence unavailable or overall run unsuccessful')
        except (ValueError,OSError) as error:errors.append(str(error))
    for name in ['pipeline-tests','browser-tests']+(['orb-map-checks','orb-status-checks'] if data.get('orb_flow') else []):
        report=read_json(ROOT/'reports'/f'{name}.json',{})
        if not report.get('artifact_hashes'):errors.append('Missing tested asset hashes '+name)
        for path,digest in report.get('artifact_hashes',{}).items():
            if hashlib.sha256((ROOT/path).read_bytes()).hexdigest()!=digest:errors.append('Test result stale: '+path)
        if report.get('result')=='FAIL' or report.get('failed') or report.get('failures') or report.get('errors'):errors.append('Failed checks: '+name)
    recovery=subprocess.run([sys.executable,str(ROOT/'scripts/overview.py'),'recover','--out',str(ROOT)],capture_output=True,text=True)
    try:recover=json.loads(recovery.stdout)
    except ValueError:recover={'result':'FAIL','error':recovery.stderr}
    (ROOT/'reports/fresh-process-recovery.json').write_text(json.dumps(recover,indent=2),encoding='utf-8')
    if recovery.returncode:errors.append('Fresh process recovery failed')
    for name in ['input-checks','claude-mon-reassembly','workflow-checks']:
        if read_json(ROOT/'reports'/f'{name}.json',{}).get('result')!='PASS':errors.append('Missing or failed '+name)
    if read_json(ROOT/'reports/orb-index-verifier.json',{}).get('observed',{}).get('verbatim_source_blocks_verified')!=68:errors.append('68-source ORB appendix not verified')
    if data['checkpoint'].get('confirmed_review') is not None:errors.append('Real baseline unexpectedly confirmed')
    for path in ['README.md','RESUME.md','docs/REQUIREMENTS.md','docs/INPUT_AUDIT.md','docs/PRESERVED_FEATURES.md','docs/MIGRATION.md','reports/VERIFICATION.md']:
        if not (ROOT/path).exists():errors.append('Missing handoff '+path)
    report={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'result':'PASS' if not errors else 'FAIL','errors':errors,'source_commit':data['snapshot']['commit'],'tree':data['snapshot']['tree'],'content_digest':data['content_digest'],'counts':data['counts'],'scope':'Private static overview and exact test asset bindings; not full project semantic/runtime qualification','real_user_baseline':'unset','mechanical_markdown':data['coverage']['mechanically_read'],'markdown_candidates':data['coverage']['markdown_candidates'],'skipped_sources':[q['path'] for q in data['coverage']['queue'] if q['status']!='mechanically_read']}
    (ROOT/'reports/delivery-verification.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,indent=2));return 0 if not errors else 2
if __name__=='__main__':raise SystemExit(run())
