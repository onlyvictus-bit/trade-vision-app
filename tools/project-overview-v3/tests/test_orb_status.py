"""Independent synthetic checks for exact test-case evidence, not test filenames."""
from pathlib import Path
import sys,json,tempfile,unittest,hashlib,datetime
import xml.etree.ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from orb_map import recorded_checks
ROOT=Path(__file__).resolve().parents[1]

class StatusChecks(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name)
        (self.root/'reports').mkdir();(self.root/'private/orb-map-upgrade').mkdir(parents=True)
        self.report=self.root/'reports/orb-map-application-tests.json'
        self.xml=self.root/'private/orb-map-upgrade/tests.xml'
        self.report.write_text(json.dumps({'revision':'abc','exit_code':0,'files':['apps/api/tests/test_one.py']}))
    def tearDown(self):self.temp.cleanup()
    def bind(self,exit_code=0):
        run=json.loads(self.report.read_text());run['exit_code']=exit_code;by_file={}
        for case in ET.parse(self.xml).iter('testcase'):
            path=case.get('classname','').replace('.','/')+'.py'
            if path not in run['files']:continue
            row=by_file.setdefault(path,{'passed':0,'skipped':0,'failed':0})
            row['skipped' if case.find('skipped') is not None else 'failed' if case.find('failure') is not None or case.find('error') is not None else 'passed']+=1
        run['junit_binding']={'sha256':hashlib.sha256(self.xml.read_bytes()).hexdigest(),'by_file':by_file,'totals':{k:sum(v[k] for v in by_file.values()) for k in ['passed','skipped','failed']}}
        self.report.write_text(json.dumps(run))
    def test_filename_without_execution_is_not_a_pass(self):
        run,cases=recorded_checks(self.root,'abc');self.assertEqual(cases,{})
    def test_changed_revision_does_not_reuse_pass(self):
        self.xml.write_text('<testsuite><testcase classname="apps.api.tests.test_one" name="one"/></testsuite>')
        self.assertEqual(recorded_checks(self.root,'different')[1],{})
    def test_skip_failure_error_are_never_counted_as_passes(self):
        self.xml.write_text('<testsuite>'+''.join('<testcase classname="apps.api.tests.test_one" name="'+str(i)+'">'+v+'</testcase>' for i,v in enumerate(['','<skipped/>','<failure/>','<error/>']))+'</testsuite>')
        self.bind(exit_code=1)
        self.assertEqual(recorded_checks(self.root,'abc')[1],{'apps/api/tests/test_one.py':{'passed':1,'skipped':1,'failed':2}})
    def test_unlisted_file_is_not_silently_added_to_run(self):
        self.xml.write_text('<testsuite><testcase classname="apps.api.tests.unlisted" name="one"/></testsuite>')
        self.bind()
        self.assertEqual(recorded_checks(self.root,'abc')[1],{})
    def test_corrupt_test_record_fails_visibly(self):
        self.xml.write_text('<testsuite>broken')
        run=json.loads(self.report.read_text());run['junit_binding']={'sha256':hashlib.sha256(self.xml.read_bytes()).hexdigest()};self.report.write_text(json.dumps(run))
        with self.assertRaises(Exception):recorded_checks(self.root,'abc')
    def test_swapped_xml_is_rejected(self):
        self.xml.write_text('<testsuite><testcase classname="apps.api.tests.test_one" name="one"/></testsuite>');self.bind()
        self.xml.write_text('<testsuite/>')
        with self.assertRaises(ValueError):recorded_checks(self.root,'abc')
    def test_inconsistent_totals_are_rejected(self):
        self.xml.write_text('<testsuite><testcase classname="apps.api.tests.test_one" name="one"/></testsuite>');self.bind()
        run=json.loads(self.report.read_text());run['junit_binding']['totals']['passed']=999;self.report.write_text(json.dumps(run))
        with self.assertRaises(ValueError):recorded_checks(self.root,'abc')
    def test_unsuccessful_command_preserves_cases_and_failure_warning(self):
        self.xml.write_text('<testsuite><testcase classname="apps.api.tests.test_one" name="one"/></testsuite>');self.bind(exit_code=1)
        run,cases=recorded_checks(self.root,'abc');self.assertIn('failed',run['overall_warning']);self.assertEqual(cases['apps/api/tests/test_one.py']['passed'],1)
    def test_success_exit_with_failed_cases_is_rejected(self):
        self.xml.write_text('<testsuite><testcase classname="apps.api.tests.test_one" name="one"><failure/></testcase></testsuite>');self.bind()
        with self.assertRaises(ValueError):recorded_checks(self.root,'abc')

if __name__=='__main__':
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(StatusChecks)
    result=unittest.TextTestRunner(verbosity=2).run(suite)
    report={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'result':'PASS' if result.wasSuccessful() else 'FAIL','tests_run':result.testsRun,'failures':[str(x) for x in result.failures+result.errors],'scope':'Synthetic test-evidence attribution checks; not application behavior','artifact_hashes':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in ['scripts/orb_map.py','tests/test_orb_status.py']}}
    (ROOT/'reports/orb-status-checks.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    raise SystemExit(0 if result.wasSuccessful() else 2)
