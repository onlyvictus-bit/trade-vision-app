"""Independent synthetic Git fixtures, never the user's repository or original inputs."""
import copy,importlib.util,json,subprocess,sys,tempfile,unittest,hashlib,datetime
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('overview',ROOT/'scripts/overview.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class Checks(unittest.TestCase):
    def setUp(self):
        m.CURRENT_REVISION=None;m.INTERRUPT_AFTER=None
        self.tmp=tempfile.TemporaryDirectory();self.base=Path(self.tmp.name);self.repo=self.base/'repo';self.repo.mkdir();self.out=self.base/'export';self.out.mkdir();self.legacy=self.base/'old.json'
        self.legacy.write_text(json.dumps({'repo':'onlyvictus-bit/trade-vision-app','schema':'orb-state/1.0','documents':[],'nodes':[],'edges':[]}))
        self.g('init','-q');self.write('a.md','# A\n[dependent](b.md)\nStatus: pass\nStatus: fail\n');self.write('b.md','# B\n[cycle](a.md)\n');self.write('z.md','# Unrelated\n');self.write('.hidden/file name.MARKDOWN','# hidden\n');self.write('large.md','start\n'+'a\n'*40000+'end\n');self.commit()
    def tearDown(self):m.INTERRUPT_AFTER=None;self.tmp.cleanup()
    def g(self,*args):return subprocess.check_output(['git','-c',f'safe.directory={self.repo.as_posix()}','-C',str(self.repo),*args],stderr=subprocess.STDOUT).decode().strip()
    def write(self,p,t):path=self.repo/p;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(t,encoding='utf-8')
    def commit(self):self.g('add','.');self.g('-c','user.name=Synthetic fixture','-c','user.email=fixture@example.invalid','commit','-qm','isolated test data')
    def build(self):return m.generate(self.repo,self.legacy,self.out)
    def cli(self,*args):return subprocess.run([sys.executable,str(ROOT/'scripts/overview.py'),*args],capture_output=True,text=True)
    def test_equal_count_missing_duplicate_names(self):
        a=[{'path':p,'mode':'100644','type':'blob','object_id':p} for p in ['one','two']];r=m.reconcile(a,[a[0],a[0]])
        self.assertEqual(r['missing'],['two']);self.assertEqual(r['duplicates'],['one']);self.assertTrue(r['equal_counts'])
    def test_legacy_ids_survive_reordering_and_orb_area(self):
        source={'nodes':[{'id':'ctx','name':'Point-in-time context','file':'apps/api/app/orb/context.py'}],'consolidation':[['First group','Reason A'],['Second group','Reason B']]};a=m.legacy_records(source);source['consolidation'].reverse();b=m.legacy_records(source);self.assertEqual({r['title']:r['id'] for r in a},{r['title']:r['id'] for r in b});self.assertEqual(next(r['area'] for r in a if r['kind']=='feature'),'ORB')
    def test_truncated_and_mismatched_listing(self):
        a=m.direct_tree_inventory(self.repo);r=m.reconcile(a,a[:-1]);self.assertTrue(r['missing']);b=copy.deepcopy(a);b[0]['object_id']='wrong';self.assertEqual(m.reconcile(a,b)['mismatched'],[a[0]['path']])
    def test_exact_tree_and_hidden_unusual_names(self):
        m.CURRENT_REVISION=None;a=m.direct_tree_inventory(self.repo);b=m.recursive_tree_inventory(self.repo);self.assertEqual(m.identity_set(a),m.identity_set(b));self.assertIn('.hidden/file name.MARKDOWN',[r['path'] for r in a])
    def test_missing_overlapping_ranges(self):
        q={'path':'a','status':'mechanically_read','expected_bytes':10,'completed_intervals':[[0,3],[4,10]]};self.assertTrue(m.validate_intervals([q]));q['completed_intervals']=[[0,5],[4,10]];self.assertTrue(m.validate_intervals([q]))
    def test_blocked_object_access_is_explicit(self):
        with patch.object(m,'blob_bytes',side_effect=PermissionError('synthetic access denied')):p=self.build()
        self.assertTrue(p['coverage']['unreadable']);self.assertTrue(all(q['status']=='unreadable' for q in p['coverage']['queue']))
    def test_unreadable_utf8_is_not_silently_replaced(self):
        (self.repo/'bad.md').write_bytes(b'\xff');self.commit();p=self.build();self.assertEqual(next(q for q in p['coverage']['queue'] if q['path']=='bad.md')['status'],'unreadable')
    def test_missing_source_and_section_corruption_fail_recovery(self):
        p=self.build();source=self.out/'private/sources'/p['snapshot']['commit']/'a.md';source.write_text('corrupt');r=self.cli('recover','--out',str(self.out));self.assertEqual(r.returncode,2);self.assertIn('Archived source changed',r.stdout);source.unlink();r=self.cli('recover','--out',str(self.out));self.assertIn('Archived source missing',r.stdout)
    def test_changed_cached_hash_cannot_claim_read(self):
        p=self.build();archive=self.out/'private/sources'/p['snapshot']['commit']/'a.md';archive.write_text('wrong');p=self.build();q=next(q for q in p['coverage']['queue'] if q['path']=='a.md');self.assertEqual(q['status'],'unreadable');self.assertIn('hash changed',q['error'])
    def test_interrupt_fresh_process_matches_uninterrupted(self):
        first=self.cli('build','--repo',str(self.repo),'--legacy',str(self.legacy),'--out',str(self.out),'--interrupt-after','2');self.assertEqual(first.returncode,2)
        progress=json.loads((self.out/'private/read-progress.json').read_text());self.assertEqual(progress['next_cursor'],2);self.assertTrue(progress['remaining'])
        second=self.cli('build','--repo',str(self.repo),'--legacy',str(self.legacy),'--out',str(self.out));self.assertEqual(second.returncode,0,second.stderr)
        done=json.loads((self.out/'site/data/project.json').read_text());other=self.base/'other';other.mkdir();expected=m.generate(self.repo,self.legacy,other)
        self.assertEqual(done['content_digest'],expected['content_digest']);self.assertEqual(self.cli('recover','--out',str(self.out)).returncode,0)
    def test_idempotent_and_immutable_snapshot(self):
        p=self.build();snap=self.out/'private/snapshots'/(p['snapshot_id']+'.json');before=snap.read_bytes();again=self.build();self.assertEqual(p['content_digest'],again['content_digest']);self.assertEqual(snap.read_bytes(),before)
        snap.write_text('{}');self.assertRaises(m.OverviewError,self.build)
    def test_refresh_preserves_decision_and_confirmed_stop(self):
        self.legacy.write_text(json.dumps({'documents':[],'nodes':[],'consolidation':[['Original choice','Reason','Rejected option']]}));p=self.build();self.assertIsNone(p['checkpoint']['confirmed_review']);decision=[r for r in p['records'] if r['kind']=='decision'];self.assertTrue(decision)
        r=self.cli('end-session','--out',str(self.out),'--confirm-commit',p['snapshot']['commit']);self.assertEqual(r.returncode,0);p=self.build();self.assertTrue(p['checkpoint']['confirmed_review']['explicit_confirmation']);self.assertEqual(p['checkpoint']['last_stop']['command'],'end-session');p=self.build();self.assertEqual(p['checkpoint']['last_stop']['command'],'end-session');self.assertEqual(decision,[r for r in p['records'] if r['kind']=='decision'])
    def test_conflicts_cycles_and_broken_links_keep_evidence(self):
        p=self.build();candidate=next(c for c in p['conflicts'] if c['kind']=='candidate_text_conflict');self.assertEqual(len(candidate['claims']),2);self.assertTrue(any(c['kind']=='dependency_cycle' for c in p['conflicts']))
        (self.repo/'b.md').unlink();self.commit();p=self.build();self.assertTrue(any(c['kind']=='broken_link' and 'b.md' in c['subject'] for c in p['conflicts']))
    def test_selective_change_impact(self):
        p=self.build();self.write('b.md','# changed\n');self.commit();new=self.build();impact=new['change_impact'];self.assertIn('a.md',impact['affected_paths']);self.assertNotIn('z.md',impact['affected_paths']);self.assertTrue((self.out/'private/manifests'/(p['snapshot']['commit']+'.json')).exists())
    def test_status_combinations_and_impossible_ones(self):
        p=self.build();base=p['records'][0]
        for work in ['Unknown','proposed','in progress','reported complete','implemented','retired']:
            for ev in ['unchecked','document only','code located','partial','failed','stale','conflicting']:
                q=copy.deepcopy(p);q['records'][0].update(work_status=work,evidence_status=ev);self.assertEqual(m.validate_project(q),[])
        for change in [{'work_status':'approved'},{'evidence_status':'verified for stated scope'},{'work_status':'magic'},{'evidence_status':'profitable'}]:
            q=copy.deepcopy(p);q['records'][0].update(change);self.assertTrue(m.validate_project(q))
    def test_missing_tools_and_import_fixture_validation(self):
        p=self.build();self.assertTrue(all(a['availability']=='absent_or_not_detected' for a in p['adapters']))
        m.atomic_json(self.out/'private/adapters.json',{'groma':{'path':'fixture.json'},'backlog':{'path':'missing.json'}})
        m.atomic_json(self.out/'fixture.json',{'schema':'project-overview-import/1','provider':'Groma','revision':'synthetic','records':[{'id':'A','title':'Fixture architecture only'}]})
        p=self.build();self.assertEqual(p['adapters'][0]['records'],1);self.assertEqual(p['adapters'][1]['status'],'failed');self.assertTrue(any(r['id'].startswith('import-groma') for r in p['records']));self.assertIn('UNVERIFIED',p['adapters'][0]['native_tool_status'])
    def test_missing_repo_failure_preserves_last_good(self):
        self.build();good=(self.out/'site/data/project.json').read_bytes();r=self.cli('build','--repo',str(self.base/'absent'),'--legacy',str(self.legacy),'--out',str(self.out));self.assertEqual(r.returncode,2);self.assertEqual((self.out/'site/data/project.json').read_bytes(),good);self.assertEqual(json.loads((self.out/'site/data/sync-status.json').read_text())['state'],'failed')
    def test_writer_lock_is_not_overwritten(self):
        p=self.build()
        with m.build_lock(self.out):
            self.assertRaises(m.OverviewError,m.build_lock(self.out).__enter__)
            r=self.cli('end-session','--out',str(self.out),'--confirm-commit',p['snapshot']['commit']);self.assertEqual(r.returncode,2)
    def test_review_import_requires_current_explicit_export(self):
        p=self.build();entry={'schema':'project-overview-user-review/1','repo':'onlyvictus-bit/trade-vision-app','commit':p['snapshot']['commit'],'content_digest':p['content_digest'],'explicit_confirmation':True};path=self.base/'review.json';path.write_text(json.dumps(entry));r=self.cli('build','--repo',str(self.repo),'--legacy',str(self.legacy),'--out',str(self.out),'--review-file',str(path));self.assertEqual(r.returncode,0,r.stderr)
        entry['content_digest']='stale';path.write_text(json.dumps(entry));r=self.cli('build','--repo',str(self.repo),'--legacy',str(self.legacy),'--out',str(self.out),'--review-file',str(path));self.assertEqual(r.returncode,2)
    def test_source_branch_move_detected(self):
        original=m.augment
        def move(*args):
            result=original(*args);self.write('move.txt','branch moved');self.commit();return result
        with patch.object(m,'augment',side_effect=move):self.assertRaisesRegex(m.OverviewError,'branch moved',self.build)
    def test_review_history_conflict_and_staleness(self):
        p=self.build();q=next(q for q in p['coverage']['queue'] if q['path']=='a.md')
        sys.path.insert(0,str(ROOT/'scripts'));import record_review
        entry={'schema':'project-overview-review/1','path':'a.md','source_hash':q['content_hash'],'revision':q['revision'],'reviewer':'Synthetic fixture only','scope':'adapter test; no actual semantic verdict','status':'partial','statement':'Fixture interpretation A','reviewed_ranges':[[0,3]],'at':'2000-01-01T00:00:00Z'}
        record_review.record(self.out,entry);record_review.record(self.out,entry);record_review.record(self.out,{**entry,'statement':'Fixture interpretation B'})
        p=self.build();self.assertEqual(len(p['review_ledger']),2);self.assertTrue(any(c['kind']=='interpretation_conflict' for c in p['conflicts']));self.assertTrue(any(r['read_status']=='partial' for r in p['records']))
        self.write('z.md','# unrelated edit\n');self.commit();p=self.build();self.assertTrue(all(r['freshness']=='current' for r in p['review_ledger']))
        self.write('b.md','# changed dependency\n');self.commit();p=self.build();self.assertTrue(all(r['freshness']=='stale' for r in p['review_ledger']));self.assertEqual(len(p['review_ledger']),2)
    def test_lfs_and_symlink_objects_are_not_followed(self):
        self.write('pointer.dat','version https://git-lfs.github.com/spec/v1\noid sha256:'+'a'*64+'\nsize 900000\n');self.g('add','.');oid=self.g('hash-object','-w','a.md');self.g('update-index','--add','--cacheinfo','120000,'+oid+',outside-link');self.g('-c','user.name=Synthetic fixture','-c','user.email=fixture@example.invalid','commit','-qm','pointer fixture')
        p=self.build();pointer=next(r for r in p['inventory'] if r['path']=='pointer.dat');link=next(r for r in p['inventory'] if r['path']=='outside-link');self.assertTrue(pointer['lfs_pointer']);self.assertFalse(link['link_followed'])

def run():
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(Checks);names=[t.id() for t in suite];runner=unittest.TextTestRunner(verbosity=2);result=runner.run(suite)
    report={'scope':'Synthetic isolated Git repos and file fixtures; fixture commits never touch user repository','tests_run':result.testsRun,'passed':result.testsRun-len(result.errors)-len(result.failures),'failures':[{'test':str(t),'trace':s} for t,s in result.failures],'errors':[{'test':str(t),'trace':s} for t,s in result.errors],'result':'PASS' if result.wasSuccessful() else 'FAIL'}
    bad={t.id() for t,_ in result.failures+result.errors};report['checks']=[{'name':n,'status':'failed' if n in bad else 'passed'} for n in names]
    report['at']=datetime.datetime.now(datetime.timezone.utc).isoformat();report['command']='python tests/test_pipeline.py';report['artifact_hashes']={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in ['scripts/overview.py','scripts/record_review.py','tests/test_pipeline.py']}
    (ROOT/'reports/pipeline-tests.json').write_text(json.dumps(report,indent=2),encoding='utf-8');return 0 if result.wasSuccessful() else 1
if __name__=='__main__':raise SystemExit(run())
