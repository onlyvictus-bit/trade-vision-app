"""Append an actual human/AI interpretation to the portable ledger; never replaces old reviews."""
import argparse,json
from pathlib import Path
from overview import atomic_json,read_json,sha256,canonical,build_lock,OverviewError

def record(out,entry):
    required=['schema','path','source_hash','revision','reviewer','scope','status','statement','reviewed_ranges','at']
    if any(k not in entry for k in required) or entry['schema']!='project-overview-review/1':raise OverviewError('Missing review fields or unsupported schema')
    if entry['status'] not in ['partial','reviewed for stated scope','unresolved interpretation']:raise OverviewError('Invalid interpretation review status')
    cp=read_json(out/'private/checkpoint.json',{});saved=read_json(out/'private/snapshots'/(cp.get('snapshot_id','')+'.json'),{})
    q=next((q for q in saved.get('coverage',{}).get('queue',[]) if q['path']==entry['path']),None)
    if not q or q['content_hash']!=entry['source_hash'] or q['revision']!=entry['revision']:raise OverviewError('Review source/revision does not match the saved source queue')
    source=(out/'private/sources'/q['revision']/q['path']).resolve();base=(out/'private/sources').resolve()
    if not source.is_relative_to(base) or sha256(source.read_bytes())!=q['content_hash']:raise OverviewError('Archived source hash changed')
    end=0
    for start,stop in sorted(entry['reviewed_ranges']):
        if start<end or stop<=start or start<0 or stop>q['expected_bytes']:raise OverviewError('Invalid/overlapping review ranges')
        end=stop
    if not entry['reviewed_ranges']:raise OverviewError('Review must identify actual source ranges')
    rows={r['path']:r['object_id'] for r in saved.get('inventory',[])}
    dependencies={e['to']:rows.get(e['to']) for e in saved.get('relationships',[]) if e.get('from')==q['path'] and e.get('origin')=='mechanically_detected'}
    item={**entry,'dependency_objects':dependencies,'id':'review-'+sha256(canonical(entry))[:24]}
    with build_lock(out):
        ledger=read_json(out/'private/reviews.json',{'schema':'project-overview-reviews/1','entries':[]})
        if not any(x['id']==item['id'] for x in ledger['entries']):ledger['entries'].append(item)
        atomic_json(out/'private/reviews.json',ledger)
    return item
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',default='.');p.add_argument('--entry',required=True);a=p.parse_args()
    try:print(json.dumps(record(Path(a.out),read_json(Path(a.entry))),indent=2))
    except (OverviewError,OSError,ValueError) as exc:p.exit(2,str(exc)+'\n')
