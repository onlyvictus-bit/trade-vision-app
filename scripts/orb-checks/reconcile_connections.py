"""Reconcile the local follow-up against HEAD, current files, and preserved observations.

Run from the integration root after the registry and browser audit have finished.
Requires local preview 5197 and sibling integration-runtime evidence.
"""
import csv
import hashlib
import json
import subprocess
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path

d = Path('docs/fable/orb-integration')
f = d / 'connection-followup'
runtime = Path('../integration-runtime')


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def save(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf8')


def head(name):
    return json.loads(subprocess.check_output(['git', 'show', 'HEAD:' + (d/name).as_posix()]))


def table(name):
    with (d/name).open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def live(path):
    with urllib.request.urlopen('http://127.0.0.1:5197/' + path, timeout=15) as reply:
        return json.load(reply)


@lru_cache(None)
def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def check_sources(mapping):
    for path, expected in mapping.items():
        assert sha(path) == expected, path


def index(rows):
    result = {row['feature_id']: row for row in rows}
    assert len(result) == len(rows)
    return result


assert __debug__, 'Run without -O'
rev = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
baseline = read(f/'BASELINE.json')
ledger = read(f/'COVERAGE.json')
verification = read(d/'ORB_VERIFICATION_RESULTS.json')
registry = read(d/'ORB_FEATURE_REGISTRY.json')
assert rev == baseline['revision'] == ledger['checkpoint']['revision'] == verification['revision']
before = index(head('ORB_FEATURE_REGISTRY.json')['features'])
after = index(registry['features'])
leaves = {i:r for i,r in after.items() if r['parent_id']}
assert len(after) == 288 and len(leaves) == 251 and before.keys() == after.keys()
assert index(baseline['original_features']).keys() == leaves.keys()
for i, row in before.items():
    assert (row['feature_name'], row['parent_id']) == (after[i]['feature_name'], after[i]['parent_id']), i
    if row['parent_id'] and row['connection_status'] == 'CONNECTED':
        assert after[i]['connection_status'] == 'CONNECTED', i
    if row['overall_status'] == 'GREEN' and row['parent_id']:
        assert after[i]['overall_status'] == 'GREEN', i

original = sorted(i for i in leaves if before[i]['connection_status'] == 'UNKNOWN')
assert len(original) == 68 and original == sorted(baseline['original_unknown_ids'])
assert original == sorted(ledger['rows']) == sorted(ledger['completed_ids']) == sorted(ledger['original_ids'])
assert not ledger['remaining_ids']
batches = sorted(f.glob('*_BATCH_*.json'))
assert sorted(row['feature_id'] for p in batches for row in read(p)['rows']) == original
extra = index(ledger['additional_rows'])
assert not extra.keys() & ledger['rows'].keys()
initial_gaps = sorted(i for i in leaves if before[i]['connection_status'] == 'NOT_CONNECTED')
assert len(initial_gaps) == 5 and set(initial_gaps) <= extra.keys()
for i, item in {**ledger['rows'], **extra}.items():
    assert item['original_name'] == before[i]['feature_name'], i
    assert item['current_connection_status'] == leaves[i]['connection_status'], i
    assert item['final_status'] == leaves[i]['overall_status'], i
    assert item['source_revision'] == rev and item['source_hashes'], i
    for key in ['intended_purpose','files_inspected','search_evidence','existing_backend_capability',
                'api_contract','tests_executed','actual_observed_result','verification_timestamp','action_taken']:
        assert item[key], (i,key)
    if item['final_status'] != 'GREEN':
        assert item['blocker'], i
    check_sources(item['source_hashes'])
deps = read(d/'ORB_DEPENDENCY_MAP.json')['features']
assert deps.keys() == after.keys()
for i, sources in deps.items():
    assert sources == after[i]['dependency_hashes'], i
    check_sources(sources)
check_sources(verification['fingerprints'])
assert hashlib.sha256(json.dumps(verification['fingerprints'],sort_keys=True).encode()).hexdigest() == ledger['checkpoint']['manifest']
occ = read(d/'ORB_SOURCE_OCCURRENCES.json')
check_sources({r['relative_path']:r['sha256'] for r in occ['source_files']})
assert len(occ['occurrences']) == len(registry['source_index'])
assert index(table('ORB_FRONTEND_BACKEND_MAPPING.csv')).keys() == after.keys()
assert index(table('ORB_UNFINISHED_WORK.csv')).keys() == {i for i,r in leaves.items() if r['overall_status'] != 'GREEN'}
assert live('orb-feature-registry.json') == registry
assert live('api/system/mode')['data']['mode'] == 'MOCK'

routes = read(d/'ORB_BACKEND_ROUTE_CATALOG.json')['routes']
old_routes = head('ORB_BACKEND_ROUTE_CATALOG.json')['routes']
def route_index(rows):
    result = {(r['http_method'],r['api_route']):r for r in rows}
    assert len(result) == len(rows)
    return result
current = route_index(routes)
assert current.keys() == route_index(table('ORB_BACKEND_COMPLETION.csv')).keys()
assert route_index(old_routes).keys() <= current.keys()
previous = {key for key,r in route_index(old_routes).items() if r['api_client_function'] != 'Unknown'}
connected = {key for key,r in current.items() if r['connection_status'] == 'CONNECTED'}
assert previous <= connected and len(previous) == 43
assert [r['api_route'] for r in routes if r['connection_status']=='RESTRICTED'] == ['/api/v1/orb/playbooks/promote']
new = connected - previous
assert len(new) == 13 and len(routes) == 57
clients = Path('apps/web/src/api/client.ts').read_text(encoding='utf8')
ui = ' '.join(p.read_text(encoding='utf8') for p in Path('apps/web/src/components/orb-integration').glob('*.tsx'))
for r in ledger['route_updates']:
    name = r['api_client_function']
    assert name+':' in clients and 'api.'+name in ui, name
    lines = Path(r['backend_path']).read_text(encoding='utf8').splitlines()
    assert 'def '+r['backend_symbol']+'(' in lines[r['handler_line']-1], name
    assert (r['http_method'],r['api_route']) in connected
assert new <= route_index(ledger['route_updates']).keys()
follow = verification['connection_followup']
for k,r in follow['browser'].items():
    assert r == read(runtime/(k+'.json')) and not r.get('errors'), k
for suite,count in follow['tests'].items():
    assert str(count)+' passed' in (runtime/(suite+'.log')).read_text(encoding='utf-8-sig')
assert 'built in' in (runtime/'followup-build.log').read_text(encoding='utf-8-sig')
browser = follow['browser']
a = read(runtime/'audit.json')
assert a['leaves'] == 251 and a['parentRows'] == 37 and a['sourceIndex'] == len(occ['occurrences'])
assert a['counts'] == Counter(x['overall_status'] for x in leaves.values())
assert a['export'] and a['manualCopy'] and not a['errors'] and a['mobileOverflow'] == 0
assert len(a['sample']) == 7 and set(a['sample'].values()) == {37}
run = browser['routes-observed']
assert run['discovery']['status'] == 'completed' and run['discovery']['ranked'] == 36 and run['discovery']['trades'] == 48
assert run['proof']['combinations'] == run['proof']['blocked'] == 20 and run['proof']['folds'] == 40
assert run['timing']['rows'] == 4 and run['recovered'] and run['retry'] and run['missingRun'] and not run['mobileOverflow']
bounds = browser['boundaries']
assert all(bounds[k] for k in ['noSource','duplicateSameCompletedJob','jobMismatchBlocked','proofMismatchBlocked',
                               'lateProofDiscarded','runMismatchBlocked','retried','exported'])
assert all(bounds[k] == 422 for k in ['invalidDiscovery','invalidProof','badTimeframe']) and bounds['unknownJob'] == 404
assert browser['extra-observed']['date']['closedOnly'] and browser['followup-speed']['failure_stops']
assert browser['paper']['singleRecordAfterReload'] and browser['lost']['noResubmit']
assert browser['desk']['lateResultIgnored'] and browser['desk']['noBroker']
with urllib.request.urlopen('http://127.0.0.1:8017/openapi.json',timeout=20) as reply:
    schema = json.load(reply)['paths']
for row in ledger['route_updates']:
    assert row['http_method'].lower() in schema[row['api_route']], row['api_route']
saved_run = live('api/v1/orb/timing-research/runs/' + run['timing']['id'])['data']
assert saved_run['run_id'] == run['timing']['id'] and len(saved_run['rows']) == run['timing']['rows']
follow['active_mock_api'] = dict(schema_matches=len(ledger['route_updates']), saved_timing_rows=len(saved_run['rows']))
verification['audit'] = follow['audit'] = a
verification['current_scope'] = 'See connection_followup for the latest scoped tests. Top-level backend_passed and observed_at belong to the historical baseline.'
for row in ledger['additional_rows']:
    if 'remaining_blocker' in row:
        for k in ['remaining_blocker','action','test_results','verified_at','existing_capability']:
            row.pop(k,None)
ledger['next_action'] = 'Resolve ticket changes and playbook history, then risk policy and time-matched data. See REPORT.md.'
save(f/'COVERAGE.json',ledger)
save(d/'ORB_VERIFICATION_RESULTS.json',verification)

crosswalk = table('ORB_CROSSWALK.csv')
for row in crosswalk:
    row['current_related_status'] = ' / '.join(after[i]['overall_status'] for i in row['related_ids'].split('+'))
with (d/'ORB_CROSSWALK.csv').open('w',encoding='utf8',newline='') as stream:
    writer = csv.DictWriter(stream,fieldnames=crosswalk[0].keys(),lineterminator='\n')
    writer.writeheader()
    writer.writerows(crosswalk)

gained = sorted(i for i,r in leaves.items() if r['connection_status']=='CONNECTED' and before[i]['connection_status']!='CONNECTED')
enriched = ['R05.03','R12.03','V03.01','V05.01','V07.03']
existing = ['R07.01']
assert set(enriched + existing) <= set(gained)
new_controls = sorted(set(gained) - set(enriched + existing))
gaps = {i:r['feature_name'] for i,r in leaves.items() if r['connection_status']=='NOT_CONNECTED'}
result = dict(revision=rev, manifest=ledger['checkpoint']['manifest'], checked_at=datetime.now(timezone.utc).isoformat(),
              scope='Local MOCK, archived data and isolated tests. No live execution or repository-wide coverage.',
              topics=len(after)-len(leaves),functions=len(leaves),investigated=len(original),batch_count=len(batches),
              missing_ids=0,duplicate_ids=0,previously_connected_lost=0,previous_green_lost=0,
              source_hashes_checked=sha.cache_info().currsize,occurrences=len(occ['occurrences']),
              route_status=Counter(r['connection_status'] for r in routes),new_routes=sorted(new),
              reused_handlers=sorted({x['backend_symbol'] for x in ledger['route_updates']}),
              connections=Counter(r['connection_status'] for r in leaves.values()),
              connected_verification=Counter(r['verification_status'] for r in leaves.values() if r['connection_status']=='CONNECTED'),
              original_unknown_results=Counter(leaves[i]['connection_status'] for i in original),
              newly_mapped=gained,new_function_bindings=new_controls,expanded_existing_bindings=enriched,
              previously_present_bindings=existing,active_api=follow['active_mock_api'],original_five={i:leaves[i]['connection_status'] for i in initial_gaps},
              missing_contracts={i:gaps[i] for i in gaps if leaves[i]['backend_status']=='MISSING'},
              unresolved_partial={i:gaps[i] for i in gaps if leaves[i]['backend_status']=='PARTIAL'},
              restricted_backend_unknown=[i for i,r in leaves.items() if r['backend_status']=='UNKNOWN'],
              confirmed_broken=[i for i,r in leaves.items() if 'BROKEN' in [r['backend_status'],r['verification_status'],r['frontend_status']]],
              backend_tests=follow['tests'],browser_audit=a,served_registry_matches=True,active_mode='MOCK')
save(f/'RECONCILIATION.json',result)
print('PASS',result['route_status'],result['connections'],result['connected_verification'],len(gained),'new mappings')
