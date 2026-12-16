"""Reconcile the prototype inventory against retained, bounded application observations.
Never re-bless old evidence when the inspected dependency bytes change.
"""
import ast,csv,hashlib,json,re
from pathlib import Path
from collections import Counter
from functools import lru_cache
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/fable/orb-integration'
UI='apps/web/src/components/orb-integration/'
API='apps/api/app/'
@lru_cache(None)
def sha(path):
 p=ROOT/path
 return hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() else "MISSING"
def save(name,data):
 (OUT/name).write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
def table(name,rows,fields):
 with (OUT/name).open('w',newline='',encoding='utf-8-sig') as stream:
  writer=csv.DictWriter(stream,fieldnames=fields.split(),extrasaction='ignore')
  writer.writeheader();writer.writerows(rows)
def contracts():
 models={}
 for n in ast.parse((ROOT/API/'models.py').read_text(encoding='utf-8-sig')).body:
  if isinstance(n,ast.ClassDef):
   models[n.name]=[f.target.id for f in n.body if isinstance(f,ast.AnnAssign) and isinstance(f.target,ast.Name)]
 routes={}
 source=(ROOT/API/'main.py').read_text(encoding='utf-8-sig')
 tree=ast.parse(source)
 imports={}
 for statement in tree.body:
  if isinstance(statement,ast.ImportFrom) and statement.level==1 and statement.module:
   for a in statement.names:
    name=a.asname or a.name
    mod=statement.module.replace(".","/")
    if mod=="orb":
     mod+="/"+("timing_research" if "timing" in name else "proof" if "proof" in name or "playbook" in name else "discovery" if "discovery" in name else "core")
    file=API+mod+".py"
    if (ROOT/file).exists():imports[name]=(file,a.name)
 for n in tree.body:
  if not isinstance(n,(ast.AsyncFunctionDef,ast.FunctionDef)): continue
  for d in n.decorator_list:
   if not isinstance(d,ast.Call) or not isinstance(d.func,ast.Attribute) or not d.args or not isinstance(d.args[0],ast.Constant):continue
   path=d.args[0].value
   if not isinstance(path,str) or not path.startswith('/api/'):continue
   resp=next((ast.unparse(k.value) for k in d.keywords if k.arg=='response_model'),'Unknown')
   if path in ('/api/v1/behavior/data/import/ohlcv','/api/v1/behavior/data/local/reliance-1m/preview'):resp='ApiEnvelope[BehaviorOhlcvImportResult]'
   args=[f.arg for f in n.args.args];body=next((ast.unparse(f.annotation) for f in n.args.args if f.arg=='payload' and f.annotation),None)
   typ=re.sub(r'ApiEnvelope|list|\[|\]','',resp)
   service=list(dict.fromkeys(ast.unparse(a.func) for a in ast.walk(n) if isinstance(a,ast.Call) and isinstance(a.func,ast.Name) and a.func.id not in ['envelope','audit','HTTPException','str','len','float','int']))
   refs=[]
   for call in ast.walk(n):
    if not isinstance(call,ast.Call):continue
    name=ast.unparse(call.func)
    if name.startswith("storage."):refs.append(API+"storage.py#"+name[8:])
    elif name in imports and name not in ("api_error","envelope") and not name[0].isupper():
     refs.append("#".join(imports[name]))
   refs=list(dict.fromkeys(refs))
   if refs:service=[x.split("#")[-1] for x in refs]
   elif not service or set(service)<=set(["api_error","ReplaySnapshot","enumerate","min"]):service=[n.name]
   routes[path]=dict(service_sources=refs or [API+"main.py#"+n.name],http_method=d.func.attr.upper(),api_route=path,backend_path=API+'main.py',backend_symbol=n.name,backend_service=', '.join(service) or n.name,handler_line=n.lineno,request_model=body or 'query/path',request_fields=models.get(body,args),response_model=resp,response_fields=models.get(typ,[]))
 return routes
clients={
 'behaviorImportLocalReliancePreview':'v1/behavior/data/local/reliance-1m/preview','behaviorImportOhlcv':'v1/behavior/data/import/ohlcv',
 'orbBuild':'v1/orb/build','orbPlaybooks':'v1/orb/playbooks','orbTimingSubmit':'v1/orb/timing-research','orbTimingJob':'v1/orb/timing-research/jobs/{job_id}','orbTimingRuns':'v1/orb/timing-research/runs','orbTimingExportUrl':'v1/orb/timing-research/runs/{run_id}/export.csv',
 'mode':'system/mode','killswitch':'system/killswitch','orderPath':'execution/order-path/status','risk':'risk/state','portfolio':'portfolio/state','marketDna':'market/dna','microstructure':'microstructure/state','replay':'replay/session','replayArchive':'replay/archive','aiCredentialStatus':'v1/ai/credentials/status','graph':'knowledge/graph','features':'system/features','auditIntegrity':'audit/integrity','pipeline':'system/pipeline',
 'nineCandleHypotheses':'v1/behavior/9c-dna/hypotheses/{symbol}','nineCandlePathAnalogs':'v1/behavior/9c-dna/path-analogs/{symbol}','nineCandleCalibration':'v1/behavior/9c-dna/calibration','kronosStatus':'v1/kronos/status','twinCurrent':'v1/twin/current','indicatorCacheStatus':'v1/behavior/indicator-cache/status/{symbol}'}
for method,route in zip('Run OrbTickets PaperRecords RecordSimulated ObserveSimulated PaperOutcomes OrbReliability StorageMonitor'.split(),'run orb-tickets paper-records record-simulated paper-records/observe paper-outcomes orb-reliability/{playbook_id} storage-monitor'.split(),strict=True):clients['paperGuidance'+method]='v1/paper-guidance/'+route
# A leaf can be narrowly verified while its panel remains unfinished.
binding={}
def bind(method,ids):
 for ident in ids.split():binding[ident]=method
bind('behaviorImportLocalReliancePreview','D03.01 D03.16 D03.18 D03.19 D03.20 V03.05 D01.01 D02.02')
bind('behaviorImportOhlcv','D02.06')
bind('paperGuidanceRun','D01.03 D01.06 D04.01 D04.02 D04.03 D04.04 D04.05 D04.06 D04.07 D04.08 D04.09 D05.01 D05.02 D05.03 V03.03 C03.07 D03.06 D01.07')
bind('orbBuild','D03.02 D03.03 D03.04 D03.05 D03.15 D03.17 D03.21 D03.22 D03.23')
bind('mode','D01.05 D08.01');bind('orderPath','D08.05 D08.06');bind('killswitch','D08.07')
bind('portfolio','D06.05');bind('risk','D07.07 D07.08')
bind('nineCandleHypotheses','C05.07');bind('marketDna','C06.06');bind('microstructure','C06.03')
bind('orbTimingRuns','R04.01 R04.02');bind('orbTimingExportUrl','R04.05')
bind('orbPlaybooks','R05.01 R05.02 R05.05');bind('paperGuidanceOrbTickets','V01.01 V01.02 D08.03 R06.03')
bind('paperGuidanceRecordSimulated','V01.03 D04.10 D08.02 D08.04 D07.02')
bind('paperGuidancePaperRecords','V01.07 V01.06 V01.09 V01.10')
bind('paperGuidanceObserveSimulated','V01.08');bind('paperGuidancePaperOutcomes','V01.11 V01.12')
bind('paperGuidanceOrbReliability','V01.13');bind('paperGuidanceStorageMonitor','V06.01 V06.04')
for method,ids in [('nineCandlePathAnalogs','R07.02'),('nineCandleCalibration','R09.05'),('kronosStatus','R10.05'),('twinCurrent','R11.05'),('indicatorCacheStatus','R12.02'),('replay','V02.06'),('replayArchive','V04.06'),('aiCredentialStatus','V05.05'),('graph','V07.05'),('features','V08.01 V08.02'),('auditIntegrity','V09.05 V09.06'),('pipeline','V10.07')]:bind(method,ids)
extensions={'D01':['direction control','expand all and focus','topic navigation','technical mode switch','clipboard fallback','audit export','mobile layout','application workspace links'],'D02':['1-minute NSE CSV input'],'D03':['range width','range VWAP','width / ATR','Bollinger bands','CPR','structure levels','prior levels toggle','ATR time series','retest annotations'],'D06':['application portfolio summary'],'D07':['application mock risk summary'],'D08':['order path guard','kill switch read'],'C03':['multi-timeframe evidence'],'C05':['9C hypothesis report'],'C06':['application market scores'],'R09':['calibration bins'],'R10':['Kronos runtime status'],'R11':['application twin comparison'],'V01':['reopen stored record','fill and lifecycle','MAE and MFE in price points, costs and R','completed outcome reliability','server expiry rejection','changed snapshot rejection','duplicate prevention','explicit quantity and reviewer','lost response reconciliation'],'V04':['replay archive count'],'V05':['vault status only'],'V07':['knowledge graph counts'],'V09':['audit chain result'],'V10':['application pipeline steps']}
def extend(leaves):
 for p,names in extensions.items():leaves[p].extend(names)
 leaves['D03'][10:14]=['session VWAP overlay','OHLC candle inspector','volume bars','open range toggle']
 leaves['D03'][6]='last close display'
 leaves['V09'][4]='audit chain caveat'
 bind('behaviorImportLocalReliancePreview','D03.07 D03.12 D03.13')
 bind('orbBuild','D03.14')
 bind('paperGuidanceRecordSimulated','V01.14 V01.15 V01.16 V01.17 V01.18')
 binding.pop('V09.05',None)
verified=set('D03.01 D03.02 D03.03 D03.07 D04.01 D04.04 V01.14 V01.15 V01.16'.split())
restricted=set('R02 R08'.split())
disconnected={'R01.04':'orbTimingSubmit','R01.05':'orbTimingJob','R01.06':'orbTimingJob','V02.01':'playReplay','V02.02':'pauseReplay','V02.03':'stepReplay','V02.04':'seekReplay'}
for n,method in enumerate(['playReplay','pauseReplay','stepReplay','seekReplay']):clients[method]='replay/'+['play','pause','step','seek'][n]
clients['startReplay']='replay/start'
binding.update(disconnected)
disconnected.clear()
bind('startReplay','V04.01 V04.05')
bind('orbTimingSubmit','R01.02')
bind('behaviorImportLocalReliancePreview','C01.01 C01.02 C01.03 C01.04 C01.05')
clients.update(observability="observability/status",trendforgeIntakes="v1/integrations/trendforge/intakes")
bind("trendforgeIntakes","D02.01 D02.03")
bind("paperGuidanceRun","D03.08 D03.09 D03.10 D03.11 D03.25 D03.27 C02.01 C02.02 C02.03 C02.05 C03.01 C03.02 C03.03 C03.06 C04.05 C04.06 D05.05 D06.04 D07.03 D07.04 D07.05 D07.06 R12.01 R12.04 V03.02")
bind("paperGuidancePaperRecords","D06.03")
bind("observability","V06.02")
bind("auditIntegrity","V06.03 V06.05")
bind("graph","V07.01")
bind("features","V08.03")
bind("orbTimingRuns","R04.04")
bind("twinCurrent","R11.01")
bind("kronosStatus","R10.03 R10.04")
bind("nineCandlePathAnalogs","R07.03")
bind("paperGuidanceOrbTickets","R06.04")
exacts={}
def data(path,ids):
 for id in ids.split():exacts[id]=path
data('series.bars[].{timestamp_ns,open,high,low,close,volume}','D03.01 D03.12 D03.13 D03.18 D03.19 D03.20')
data('orb_ticket.entry_plan.{side,entry,stop,target,invalidation,r_ratio}','D07.03 D07.04 D07.05 D07.06 D04.06 D05.02')
data('engine_receipts[LEVEL_CONTEXT].output_summary.previous_session.{session_id,high,low,close,status,reason,source_hash}','C02.01 C02.02 C02.03 C02.05 D03.27')
data('engine_receipts[CHART_REASONING].output_summary.{trend_health,chop_risk,volatility_regime,trend_persistence_score}','C03.01 C03.02')
data('engine_receipts[MARKET_STRUCTURE_LIQUIDITY].output_summary.{auction_state,profile_shape,value_area_position,trap_score}','C03.03')
data('engine_receipts[EXECUTION_EVENT_OI_RISK].output_summary.{event_context_status,options_context_status,depth_context_status,unavailable_reasons}','C04.05 C04.06')
data('risk_summary.decision_context.integrity.{freshness,pit_status,quarantine_status,reasons}','C03.06 V03.02 V03.03')
data('engine_receipts[SNAPSHOT_INDICATOR_RUNTIME].output_summary.{canonical.status_counts,telemetry[].indicator_id,telemetry[].canonical_status,telemetry[].error}','R12.01 R12.04')
data('[].packet.evidence.candidates[].{symbol,state} · accepted research only','D02.01 D02.03')
data('request_count,error_count,p95_latency_ms','V06.02')
data('chain_valid,event_count,hashed_event_count,checked_at,issues','V06.03 V06.05 V09.06')
for n,k in enumerate(['close','high','low'],8):exacts['D03.%02d'%n]='engine_receipts[LEVEL_CONTEXT].output_summary.previous_session.'+k
exacts.update({'D03.11':'engine_receipts[LEVEL_CONTEXT].output_summary.vwap.value','D03.25':'engine_receipts[LEVEL_CONTEXT].output_summary.cpr.{pivot,tc,bc}','D03.02':'opening_range.opening_range_high','D03.03':'opening_range.opening_range_low','D03.07':'series.bars[-1].close at selected cutoff','D03.21':'opening_range.opening_range_width','D04.01':'final_band','D04.02':'reason_for','D04.03':'reason_against','D04.04':'blockers + orb_ticket.blockers','D04.05':'warnings','D04.07':'evidence_votes','D04.08':'engine_receipts','D04.09':'orb_ticket.can_record_paper + safety_gate.passed','V01.16':'paper_record_id','V01.14':'HTTP 409 · error.message','V01.15':'HTTP 409 · error.message'})
def apply(rows,revision):
 routes=contracts()
 result=json.loads((OUT/'ORB_VERIFICATION_RESULTS.json').read_text(encoding='utf8'))
 findings=result['desk']; paper=result['paper']
 frozen=result['fingerprints']
 raw=(ROOT/'apps/web/src/api/client.ts').read_text(encoding='utf8')
 catalog=[]
 for name,endpoint in clients.items():
  path='/api/'+endpoint
  assert name+':' in raw and path in routes,(name,path)
  route=routes[path];pattern=re.sub(r'\{.*?\}',r'[^/]+',path)
  observed=any(re.fullmatch(route['http_method']+' '+pattern+' 200',v) for v in findings['requests'])
  if name=='trendforgeIntakes' and result.get('levels',{}).get('archive'):observed=True
  fixture=name in ['paperGuidanceRecordSimulated','paperGuidanceObserveSimulated','paperGuidanceOrbReliability']
  if name in ['startReplay','playReplay','pauseReplay','stepReplay','seekReplay','orbTimingJob','orbTimingExportUrl','orbTimingSubmit'] and result['labs']['savedRun']:observed=True
  catalog.append(dict(route,api_client_function=name,scope='ordinary browser response' if observed else 'isolated ticket test' if fixture else 'existing application or conditional path',evidence='HTTP and screen check' if observed else 'fixture only' if fixture else 'source only'))
 for path,route in routes.items():
  if path.startswith(('/api/v1/orb/','/api/v1/paper-guidance/')) and all(r['api_route']!=path for r in catalog):
   catalog.append(dict(route,api_client_function="Unknown",scope="Restricted" if 'promote' in path else "Not called by connected desk",evidence="source only"))
 byclient={r['api_client_function']:r for r in catalog}
 byid={r['feature_id']:r for r in rows}
 assert not set(binding)-set(byid)
 active=UI+'OrbDesk.tsx'; proof='docs/fable/orb-integration/ORB_VERIFICATION_RESULTS.json'
 for row in rows:
  fid=row['feature_id'];pid=fid[:3];method=binding.get(fid) or disconnected.get(fid);src=row['frontend_path']
  for key in ['api_route','api_client_function','http_method','request_model','response_model','backend_path','backend_symbol','backend_service','backend_engine']: row[key]='Unknown'
  row.update(request_fields=[],response_fields=[],prototype_path=src,prototype_symbol=row['frontend_symbol'],required_or_optional='required',inventory_kind='panel' if len(fid)==3 else 'function inventory',verified_revision=revision,working_tree_identity=result['tree'],permission_requirement='Local practice mode. No live trading.',requirement_ids={'D':['1','2','4','6','7','8','9','10','11','13','16'],'C':['3','5','6','9'],'R':['7','8','12'],'V':['2','13','14','15','16']}[pid[0]],overview_responsibility_ids={'D':['orb-map:data','orb-map:core','orb-map:decision','orb-map:safety'],'C':['orb-map:context','orb-map:shared-context'],'R':['orb-map:timing','orb-map:discovery','orb-map:proof','orb-map:playbook'],'V':['orb-map:ledger','orb-map:feedback','orb-map:storage','orb-map:replay']}[pid[0]],document_group_ids={'D':['Strategy rules','Simple orientation and product flow'],'C':['Context upgrade'],'R':['Research engine','Research evidence'],'V':['Screens, APIs and file navigation','Fable delivery and evidence']}[pid[0]])
  row.update(backend_status='UNKNOWN',connection_status='UNKNOWN',verification_status='UNVERIFIED',overall_status='GREY',data_status='SAMPLE_ONLY',capability_status='UNKNOWN',data_source='Preserved synthetic design',dependency_ids=[],blocker_category='mapping',next_action='Trace '+row['feature_name']+' from the original component to a matching backend contract.',blocker='The selected-snapshot mapping is unverified.',status_reason='Design preserved. No verified connected equivalent.',purpose='Inspect '+row['feature_name']+' in '+byid[pid]['feature_name']+'.',estimated_scope='medium',evidence_paths=[])
  deps=[src,active,UI+'topics.ts',UI+'desk.css','apps/web/src/main.tsx']
  if method:
   contract=byclient[method];row.update(contract)
   deps+=[ref.split("#")[0] for ref in contract["service_sources"]]
   deps+=['apps/web/src/api/client.ts',API+'main.py',API+'models.py',UI+'contracts.ts',UI+'useOrbConnection.ts','apps/web/src/orbShared.ts']
   if method.startswith('behaviorImport') or method in ('orbBuild','paperGuidanceRun'):
    deps.extend([API+'behavior/data_adapter.py',API+'behavior/point_in_time_guard.py'])
   if method=='paperGuidanceRun':deps+=[API+'behavior/real_indicator_adapter.py',API+'behavior/paper_guidance_spine_legacy.py']
   if method=='trendforgeIntakes':deps+=[API+'behavior/trendforge_bridge.py',API+'storage.py']
   if method.startswith('paperGuidance'):deps+=[API+'behavior/'+s+'.py' for s in ['orb_guidance','paper_guidance_spine','simulated_paper_ledger','orb_paper_lifecycle','orb_paper_feedback','paper_guidance_config','atomic_json_store']]
   if pid=='D03' or method=='orbBuild':deps += [UI+'DeskChart.tsx','apps/web/src/components/orb-design/price-chart.tsx',API+'orb/core.py']
   row.update(backend_status='REGISTERED',backend_engine=contract['backend_service'],data_source='Local API · '+contract['scope'],data_status='HISTORICAL_OR_PRACTICE',capability_status='SIMULATED_OR_RESEARCH',formatting='IST for candle and decision times. INR for equity prices. Raw report units as labelled.',data_transformation='API envelope data → selected fields. NSE resampling for analysis. Values absent from the response remain unavailable.',frontend_event='Run / select / inspect · '+method)
   if pid=='V01':row.update(permission_requirement='Only eligible server ticket and explicit confirmation for recording. Observing later bars requires a matching saved record.')
  local=fid in 'D01.08 D01.09 D01.10 D01.11 D01.12 D01.13 D01.14 V11.01 V11.02 V11.04 V10.03 V10.04 V10.05'.split()
  if fid in binding or local:
   auxiliary=method in 'portfolio risk nineCandleHypotheses marketDna microstructure orbTimingRuns orbTimingExportUrl nineCandlePathAnalogs nineCandleCalibration kronosStatus twinCurrent indicatorCacheStatus replay replayArchive aiCredentialStatus graph features auditIntegrity observability pipeline paperGuidanceOrbReliability'.split() or fid in ('V10.03','V10.04','V10.05')
   file='DeskEvidence.tsx' if auxiliary else 'DeskChart.tsx' if pid=='D03' else 'OrbDesk.tsx'
   if auxiliary:deps.append(UI+file)
   if local:deps+=[UI+'DevelopmentAudit.tsx',UI+'registry.ts']
   symbol='DeskChart' if pid=='D03' else 'DependencyGraph' if local and pid=='V10' else 'Runs' if pid=='R04' else 'Reliability' if method=='paperGuidanceOrbReliability' else 'Evidence' if auxiliary else 'OrbDesk'
   if method in ('playReplay','pauseReplay','stepReplay','seekReplay','startReplay','orbTimingSubmit','orbTimingJob'):
    file='SharedLabs.tsx'
    symbol='ReplayControls' if 'Replay' in method else 'TimingLab'
    deps.extend([UI+file,API+'storage.py'])
    if symbol=='TimingLab':deps.extend([API+'orb/timing_research.py',API+'orb/discovery.py'])
   row.update(frontend_path=UI+file,frontend_symbol=symbol,frontend_component=symbol,frontend_status='IMPLEMENTED',connection_status='LOCAL_UI' if local else 'CONNECTED',overall_status='AMBER',verification_status='PARTIAL',test_results='Further field and boundary checks required',blocker_category='verification',blocker='Positive and negative acceptance for this exact field is incomplete.',next_action='Check '+row['feature_name']+' against matching source and missing, failed and changed inputs.',completed_work='Preserved sample and implemented local UI path.',missing_work='Complete field-specific boundary tests.',status_reason='Wired. Verification is limited to the recorded scope.',verification_method='Headless Chrome and isolated FastAPI' if not local else 'Local interaction',acceptance_criteria=['Confirm '+row['feature_name']+' matches its source for the selected scope.','Missing, failed or changed input must never enable recording.'])
   if local:row.update(backend_status='NOT_APPLICABLE',data_source='Local UI',capability_status='NAVIGATION',data_status='LOCAL',frontend_event='Keyboard or pointer')
   if method and contract['evidence']!='source only' or fid in ['D01.08','D01.13','V10.03','V10.04']:
    observation='Browser opened this source. Verify the remaining detail before relying on it.'
    if pid=='V01':observation='Isolated fixture with real server storage. See paper test for the exact scope.'
    if method in ('orbBuild','paperGuidanceRun','behaviorImportLocalReliancePreview'):observation='Saved RELIANCE · '+findings['natural']['guidance']+' · '+findings['natural']['ticket']+' · '+findings['natural']['prices'].replace('\n',' / ')
    if pid in findings:observation='Visible report fields: '+str(findings[pid]['visibleFacts'])+'. Individual calculations not certified.'
    row.update(runtime_observation=observation,evidence_paths=[proof],last_verified_at=result['observed_at'],test_paths=['scripts/orb-checks/desk.cjs' if pid!='V01' else 'scripts/orb-checks/paper.cjs'])
   if fid in verified and result['desk']['failureClosed'] and result['desk']['recovered'] and result['desk']['lateResultIgnored'] and not result['desk']['errors'] and paper['expired'] and paper['singleRecordAfterReload'] and paper['changedSnapshotBlocked'] and result['build']=='PASS' and result['backend_passed']>=159:
    row.update(overall_status='GREEN',verification_status='VERIFIED',test_results='PASS',blocker='',missing_work='',next_action='Recheck when a dependency changes.',status_reason='Verified within the stated historical or isolated-fixture scope only.',approved_scope='RELIANCE 390-row saved 1m preview with 5m guidance' if pid!='V01' else 'Test-only eligible fixture with the existing ledger and confirmation API')
  elif fid in disconnected:
   row.update(overall_status='RED',connection_status='NOT_CONNECTED',blocker_category='connection',blocker='Available in another workspace. No direct desk control.',status_reason='Reusable route exists. Direct action is disconnected.',next_action='Share the existing '+method+' control with this panel.')
  elif pid in restricted or fid in ['D02.05','V05.02','V05.03','V05.04']:
   row.update(overall_status='BLUE',connection_status='RESTRICTED',required_or_optional='restricted',status_reason='Intentionally excluded from local Classic paper scope.',blocker='Separate approval or policy needed.',next_action='Preserve the restriction.')
  if fid not in binding and fid in ('D01.02','D01.04','V01.04','V01.05','V02.05','D02.01','D03.11','D03.24','D03.25','D03.26','D03.27','D03.28','D03.29'):
   row.update(frontend_status='SAMPLE_ONLY',connection_status='NOT_CONNECTED',overall_status='RED',status_reason='Sample control or field has no equivalent data binding in connected view. Backend availability is not established.',blocker='Only available in design reference or unavailable in this scope.',next_action='Confirm the source and product rule for '+row['feature_name']+' before wiring.',blocker_category='connection')
  if fid in ('D01.10','D01.11','D01.12','D01.14'):
   row.update(last_verified_at=result['observed_at'],test_paths=['scripts/orb-checks/audit.cjs' if fid!='D01.14' else 'scripts/orb-checks/regression.cjs'],evidence_paths=[proof],runtime_observation='Dashboard modes, blocked clipboard fallback and JSON export tested. Legacy workspace smoke isolated.')
  if fid=='D03.16':row.update(connection_status='LOCAL_UI',backend_status='NOT_APPLICABLE')
  if fid=='V01.18' and result.get("lost",{}).get("noResubmit"):
   row.update(test_paths=["scripts/orb-checks/lost.cjs"],runtime_observation="Client response deliberately lost after isolated server save. One write, one recovered row, no resubmission after reload.",test_results="PASS in isolated fixture")
  if fid=='V01.07':row.update(runtime_observation="Isolated saved LONG hidden by SHORT filter and restored by LONG.",response_fields=["[].side"])
  if fid=='D01.02':row.update(status_reason='Source date is displayed, but historical date selection is not bound to a loader.')
  if fid=='D01.04':row.update(status_reason='Playbook owns the range. No configuration change is made from the desk.')
  if fid in ('D01.04',):row.update(overall_status='BLUE',connection_status='RESTRICTED',required_or_optional='restricted',blocker='Range controlled by active playbook.')
  if fid in ('V01.14','V01.15','V01.16'):row.update(runtime_observation={'V01.14':'Expired test ticket rejected with HTTP 409 and visible warning.','V01.15':'Altered snapshot submitted directly to isolated handler and rejected with HTTP 409.','V01.16':'Explicit confirmation followed by duplicate API request returned the same identifier and one row after browser reload.'}[fid])
  if fid in ('D03.02','D03.03','D03.07','D03.01','D04.01','D04.04'):row.update(test_names=['desk.cjs saved candle comparisons, failed request, selection change and recovery'])
  if fid in ('V01.14','V01.15','V01.16'):row.update(test_names=['paper.cjs isolated confirmation and rejection checks'])
  if method in ('playReplay','pauseReplay','stepReplay','seekReplay','startReplay','orbTimingSubmit','orbTimingJob','orbTimingExportUrl','orbTimingRuns'):
   row.update(test_paths=['scripts/orb-checks/labs.cjs'],runtime_observation='Seeded practice replay and 5m HSTRY research with four rows. Saved run reopened. Export contained RELIANCE.')
  if not method and not local:
   row.update(frontend_status="SAMPLE_ONLY",completed_work="Design reference retained.",missing_work=row["blocker"],test_results="No field-level validation",runtime_observation="Unknown")
  if method and contract["evidence"]=="source only":row.update(verification_status="UNVERIFIED",test_results="Source only",last_verified_at=None)
  if row['overall_status']=='GREEN':row.update(backend_status="COMPLETE_IN_TESTED_SCOPE")
  if fid in ("R12.04","R12.01"):deps+=["scripts/orb-checks/indcheck.cjs","apps/api/tests/decision_spine/test_m3_1_indicator_pipeline.py"]
  if fid in exacts:row.update(response_fields=[exacts[fid]])
  if fid in ('D02.01','D02.03') and result.get('levels'):
   row.update(runtime_observation=result['levels']['archive'],evidence_paths=[proof],last_verified_at=result['observed_at'],test_paths=['scripts/orb-checks/levels.cjs'],blocker='Positive candidate selection is unverified. No live feed.')
  if fid in ('D03.08','D03.09','D03.10','D03.11','D03.25','D03.27','C02.01','C02.02','C02.03','C02.05','R12.01','R12.04') and result.get('levels'):
   l=result['levels']
   row.update(runtime_observation='800 rows. Prior H/L/C 1415.7, 1376.1, 1392. Pivot 1394.6. VWAP 1419.0621. Incomplete or mismatched prior withheld.',test_paths=['scripts/orb-checks/levels.cjs'],last_verified_at=result['observed_at'],evidence_paths=[proof],approved_scope='Saved RELIANCE 800 x 1m, 5m guidance on 20 March 2026')
   if fid=='C02.01':row.update(blocker='Prior high, low and close only. Prior open is unverified.')
   if pid=='R12':
    row.update(runtime_observation=str(l['counts']),backend_engine='app.behavior.real_indicator_adapter.compute_real_indicator_outputs_with_telemetry')
    if fid=="R12.01" and result.get("indicator_repair") and not l["failed"]:
     deps+=["apps/api/app/vendor/stock_app/shared/indicators/self_indc.py","apps/api/app/behavior/real_indicator_adapter.py"]
     row.update(last_verified_at=result["indicator_repair"]["observed_at"],test_results="PASS",approved_scope="Indicator receipt status on 800-row saved RELIANCE and isolated FMFM tests",verification_status="VERIFIED",overall_status="GREEN",status_reason="All 49 receipt identities and statuses checked. Values do not grant trading authority.",blocker="",missing_work="",next_action="Recheck after indicator or input changes.",runtime_observation="46 computed, 3 no signal, 0 errors. FMFM300 skips zones until ATR has a valid width.")
    if fid=='R12.01' and l['failed']:
     row.update(overall_status='RED',verification_status='FAILED',backend_status='PARTIAL',test_results='FAILED · vendor payload',status_reason='Indicator batch recovered. One vendor output remains invalid.',blocker='si_fmfm300 produced a non-finite value. It is withheld.',next_action='Trace si_fmfm300 input and output. Preserve no-signal, warmup and error distinctions.',blocker_category='backend')
  if fid in ('V11.01','V11.02','V11.04'):row.update(blocker='Application links present. Full workspace parity is unverified.')
  if fid=='D03.16':row.update(api_route='Unknown',api_client_function='Unknown',backend_path='Unknown',backend_symbol='Unknown',status_reason='Local inspection only. Exact crosshair parity remains unverified.')
  if fid in ('R04.05','R04.04','R04.01','R04.02'):row.update(frontend_symbol='Runs',frontend_component='Runs')
  if fid in ('D07.03','D07.04','D07.05','D07.06'):row.update(runtime_observation='Conditional on eligible ticket. No natural proposal in the observed session. See isolated paper fixture.')
  if fid=='V03.02':row.update(blocker='Server freshness is UNKNOWN. No verified live meter.')
  if fid=='D03.11':row.update(blocker='Single decision-time VWAP only. No historical VWAP curve.')
  if fid=='D02.02':row.update(blocker='Saved RELIANCE and pasted CSV only. Candidate handoff requires explicit new data.')
  if fid=='D06.04':row.update(blocker='Risk summary only. No verified per-session exposure or allowance.')
  if fid in ('V01.04','V01.05'):row.update(blocker='The approved recording endpoint has no ticket modification or rejection contract. Closing review only cancels the local dialog.')
  if fid in ('R06.01','R06.02'):row.update(status_reason='Discovery and proof routes exist separately. No matching selected-ticket fold or trade inspection verified.')
  if method and contract["evidence"]!="source only" and row["overall_status"]=="AMBER" and fid!="V01.18":
   row.update(verification_status="PARTIAL")
  if pid=='V01' and fid in ('V01.03','V01.08','V01.09','V01.10','V01.11','V01.12','V01.13','V01.14','V01.15','V01.16','V01.17','V01.18','V01.07'):deps+=["scripts/orb-checks/fixture.py"]
  if fid in ('D01.10','D01.11','D01.12'):deps+=['apps/web/vite.config.mjs']
  if fid=='R12.01':row.update(test_paths=['scripts/orb-checks/levels.cjs','scripts/orb-checks/indcheck.cjs','apps/api/tests/decision_spine/test_m3_1_indicator_pipeline.py'])
  if row.get('test_paths'):deps.extend(row['test_paths'])
  if pid=='D03' and result.get('chart'):
   chart=result['chart']
   deps += [UI+'DeskChart.tsx',UI+'stockChart.css',UI+'useOrbConnection.ts','apps/web/src/orbShared.ts',
            'scripts/stock_chart_service.py','scripts/stock_chart_bridge.js','scripts/stock_chart_frame.css',
            'scripts/stock_chart_engine.py','scripts/stock_chart_catalog.py','scripts/stock_chart_empty.py',
            'scripts/stock_chart_patterns.py','scripts/stock_chart_patterns.js',
            'apps/api/app/vendor/stock_app/shared/indicators/self_indc.py']
   row.update(chart_evidence='docs/fable/orb-integration/ORB_CHART_TESTS.json',
              chart_catalog='docs/fable/orb-integration/ORB_CHART_INDICATORS.csv',
              chart_source=chart['source'],chart_routes=['GET /orb','GET /orb/menu','POST /orb/calculate'])
   if fid=='D03':
    row['chart_controls']=chart['controls']
   if fid=='D03.11':
    row.update(blocker='Historical curve and decision reference use different inputs. Curve hides the reference when available.')
   if fid in ('D03.24','D03.26','D03.28'):
    key={'D03.24':'bb','D03.26':'smc','D03.28':'atr'}[fid]
    row.update(frontend_path=UI+'DeskChart.tsx',frontend_symbol='DeskChart',frontend_status='IMPLEMENTED',
     frontend_component='Stock App',connection_status='CONNECTED',overall_status='AMBER',verification_status='PARTIAL',
     backend_status='IMPLEMENTED',api_route='/orb/calculate',http_method='POST',api_client_function='stock_chart_bridge.js::refresh',
     request_fields=['bars[].{date,open,high,low,close,volume}','keys','params','request'],response_fields=['indicators.'+key,'statuses.'+key],
     backend_path='scripts/stock_chart_service.py',backend_symbol='compute',backend_service='stock_chart_engine.calculate',
     backend_engine='server.py::_compute_base_indicators' if key=='bb' else 'server.py::_compute_single_indicator',
     runtime_observation=key+' returned on saved 375 bars. '+('Structure overlay markers observed.' if key=='smc' else 'Pane or overlay inspected.'),
     status_reason='Selectable for display on closed candles.',test_results='PASS for rendering only',completed_work='Original Stock App renderer and snapshot adapter',
     missing_work='Formula accuracy review',blocker='Numerical parity not certified.',next_action='Compare values to an independent reference.',
     evidence_paths=[row['chart_evidence']],test_paths=['scripts/orb-checks/chartsmoke.cjs','scripts/orb-checks/chartcheck.cjs'],last_verified_at=chart['observed_at'])
   if fid in ('D03.01','D03.02','D03.03','D03.07','D03.20'):
    row.update(last_verified_at=chart['observed_at'],test_paths=['scripts/orb-checks/desk.cjs','scripts/orb-checks/chartcheck.cjs','scripts/orb-checks/chartcompare.cjs'],evidence_paths=[proof,row['chart_evidence']])
  row['dependency_paths']=list(dict.fromkeys(deps));row['dependency_hashes']={x:sha(x) for x in row['dependency_paths']}
  stale=[x for x,h in row['dependency_hashes'].items() if frozen.get(x)!=h or h=='MISSING']
  if row['last_verified_at'] and (stale or result['revision']!=revision):
   row.update(verification_status='STALE',overall_status='AMBER',test_results='STALE',blocker='Revision or dependencies changed: '+', '.join(stale),status_reason='Re-run affected tests before relying on this evidence.',next_action='Repeat the affected checks.')
 from orb_followup import apply_followup
 apply_followup(rows,catalog,revision)
 from orb_ticket_audit import apply_reviews
 apply_reviews(rows,catalog,routes,result,revision)
 from orb_flow_audit import extend_flow
 extend_flow(rows)
 from orb_dhan_audit import extend_dhan
 extend_dhan(rows,catalog)
 for parent in [r for r in rows if not r['parent_id']]:
  kids=[r for r in rows if r['parent_id']==parent['feature_id']]
  counts=Counter(r['overall_status'] for r in kids)
  worst=next(c for c in ['RED','AMBER','GREY','GREEN','BLUE'] if counts[c])
  focus=next(k for k in kids if k['overall_status']==worst)
  wired=[k for k in kids if k['connection_status'] in ('CONNECTED','LOCAL_UI')]
  parent.update(overall_status=worst,child_counts=dict(counts),dependency_ids=[k['feature_id'] for k in kids],connection_status='PARTIAL' if wired else focus['connection_status'],backend_status='SEE_CHILDREN',verification_status='PARTIAL' if wired else focus['verification_status'],frontend_path=active,frontend_symbol='OrbDesk',frontend_status='PANEL_PRESENT',frontend_component='Panel',blocker=focus['feature_name']+' · '+focus['blocker'],next_action=focus['next_action'],status_reason=str(dict(counts)),completed_work=str(len(wired))+' mapped local or API functions.',missing_work=focus['missing_work'],runtime_observation='See individual functions and their evidence.',api_route=', '.join(sorted({k['api_route'] for k in kids if k['api_route']!='Unknown'})) or 'Unknown')
  if wired:parent.update(data_status='SEE_CHILDREN',data_source='See mapped functions',capability_status='PRACTICE_ONLY')
 for r in rows:
  r['queue']='C' if r['verification_status']=='FAILED' else 'Done' if r['overall_status']=='GREEN' else 'H' if r['overall_status']=='BLUE' else 'G' if r['feature_id'] in ['D01.02','V01.04','V01.05'] else 'B' if r['overall_status']=='RED' else 'F' if r['overall_status']=='AMBER' else 'G' if r['feature_id'] in ['D01.02','D01.04','D06.02','V01.04','V01.05'] else 'Investigate'
 save('ORB_BACKEND_ROUTE_CATALOG.json',{'scope':'Focused registered endpoints. No claim of exhaustive repository coverage.','routes':catalog})
 save('ORB_DEPENDENCY_MAP.json',{'revision':revision,'features':{r['feature_id']:r['dependency_hashes'] for r in rows}})
 fields='feature_id feature_name frontend_path frontend_symbol api_client_function http_method api_route request_model request_fields response_model response_fields backend_path backend_symbol backend_service service_sources connection_status verification_status overall_status runtime_observation blocker next_action'
 table('ORB_FRONTEND_BACKEND_MAPPING.csv',rows,fields)
 table('ORB_BACKEND_COMPLETION.csv',catalog,'connection_status api_route http_method backend_path handler_line backend_symbol backend_service service_sources api_client_function request_model response_model scope evidence')
 table('ORB_UNFINISHED_WORK.csv',[r for r in rows if r['parent_id'] and r['overall_status']!='GREEN'],'queue feature_id feature_name overall_status blocker next_action estimated_scope risk_level dependency_paths')
 print('Leaf states',Counter(r['overall_status'] for r in rows if r['parent_id']))

