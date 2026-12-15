from pathlib import Path
import hashlib,json,subprocess,datetime,sys,collections,csv
sys.path.insert(0,'scripts')
import orb_status as o
d=Path('docs/fable/orb-integration');f=d/'connection-followup';runtime=Path('../integration-runtime')
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,r):p.write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
b=read(f/'BASELINE.json');l=read(f/'COVERAGE.json')
now=datetime.datetime.now(datetime.timezone.utc).isoformat()
old={r['feature_id']:r for r in b['original_features']}
rev=subprocess.check_output(['git','rev-parse','HEAD']).decode().strip()
assert rev==b['revision'] and len(l['completed_ids'])==68
evid={k:read(runtime/(k+'.json')) for k in ['routes-observed','boundaries','extra-observed','followup-speed','desk','paper','lost','negative','regression','levels']}
assert evid['boundaries']['duplicateSameCompletedJob'] and evid['routes-observed']['recovered'] and evid['paper']['singleRecordAfterReload'] and evid['lost']['noResubmit'] and not evid['desk']['errors']
assert all(x.get('failed')==False and x['fields']>0 for x in [evid['extra-observed'][i] for i in ('C03','R07','R09','R10','R11','R12','V04','V08')])
assert 'built in' in (runtime/'followup-build.log').read_text(encoding='utf-8-sig')
assert 'rechecked []' in (runtime/'check-fix-chartcheck.cjs.log').read_text(encoding='utf-8-sig')
checks={'followup-chart-tests':27,'followup-research-tests':36,'receipt-tests':54}
for name,count in checks.items():assert str(count)+' passed' in (runtime/(name+'.log')).read_text(encoding='utf8')
v=read(d/'ORB_VERIFICATION_RESULTS.json')
v.setdefault('before_connection_followup',{k:v[k] for k in ['revision','tree','observed_at','backend_passed','audit','fingerprints']})
v['revision']=rev
for name in ['desk','negative','regression','paper','lost','levels']:v[name]=evid[name]
for p in [Path('scripts/orb-checks/audit.cjs'),*Path('apps/web/src/components/orb-integration').glob('*.ts*'),Path('apps/web/src/api/client.ts'),Path('apps/api/app/orb/discovery.py'),*Path('scripts').glob('orb*.*'),*Path('scripts/orb-checks').glob('followup*.*')]:
 v['fingerprints'][p.as_posix()]=o.sha(p)
digest=hashlib.sha256(json.dumps(v['fingerprints'],sort_keys=True).encode()).hexdigest()
v['tree']='local follow-up / '+digest[:16]
v['connection_followup']={'revision':rev,'observed_at':now,'scope':'Local MOCK. Isolated discovery, proof, ticket and replay storage. Existing saved timing run, archived RELIANCE and CSV. Earlier evidence retains its original observation dates.','tests':checks,'build':'typecheck and Vite PASS','browser':evid,'chart':'375 bars, 126 menu entries, MA5 checked at bar 150. Replay rerun contained only closed candles.','notes':'First lost-reply check reused a prior test ledger. Fresh isolated ledger verified one write and one record. The first forecast check omitted replay_snapshot_id. Corrected request returned a validated mock forecast. No real inference or live permission.'}
write(d/'ORB_VERIFICATION_RESULTS.json',v)
write(f/'ROUTES.json',dict(revision=rev,observed_at=now,**{k:evid[k] for k in ['routes-observed','boundaries','extra-observed','followup-speed']}))
paths={'orbDiscover':'v1/orb/discover','orbDiscoveryJob':'v1/orb/discover/{job_id}','orbProve':'v1/orb/prove','orbTimingRun':'v1/orb/timing-research/runs/{run_id}','orbGap':'v1/behavior/context/gap','nineCandleSetupMemory':'v1/behavior/9c-dna/setup-memory/{symbol}','nineCandleOodStatus':'v1/behavior/9c-dna/ood-status/{symbol}','nineCandlePromotionGuard':'v1/behavior/9c-dna/model-promotion-guard','orbKronos':'v1/kronos/forecast','orbTwin':'v1/twin/current','indicatorCacheResults':'v1/behavior/indicator-cache/results/{symbol}','behaviorGoldenFixtures':'v1/behavior/replay/golden-fixtures','behaviorGoldenVerify':'v1/behavior/replay/golden-fixtures/{fixture_id}/verify','orbCapabilityManifest':'v1/behavior/capability-manifest'}
contracts=o.contracts();apis={k:contracts['/api/'+v].copy() for k,v in {**o.clients,**paths}.items()}
for name,ct in apis.items():
 ct.update(api_client_function=name)
 if name in paths:
  ct.update(scope='MOCK research or local evidence',evidence='Browser receipt in connection-followup/ROUTES.json')
assert all(k+':' in Path('apps/web/src/api/client.ts').read_text(encoding='utf8') for k in paths)
l['route_updates']=[apis[k] for k in paths]
l['working_tree_identity']=v['tree']
ids=b['original_unknown_ids']
dismap={r['feature_id']:r for r in read(f/'DISCONNECTED.json')['rows']}
l['additional_rows']=[]
def apply(fid,status,text,client='',fields='',component='ReferenceEvidence',kind=''):
 r=old[fid]
 record=l['rows'].get(fid)
 if not record:
  record=dict(dismap.get(fid,{}));l['additional_rows'].append(record)
 file={'TimingLab':'SharedLabs','DiscoveryProofLab':'SharedLabs','Evidence':'DeskEvidence','ReplayControls':'SharedLabs'}.get(component,component)
 ui=o.UI+file+'.tsx'
 local=status=='LOCAL_UI'; connected=status=='CONNECTED'
 isgreen=fid in ['R06.02','R06.05','V02.05','R04.04']
 data=apis.get(client,{})
 derived=[r['prototype_path'],ui,o.UI+'OrbDesk.tsx']
 if client:derived+=['apps/web/src/api/client.ts','apps/api/app/main.py','apps/api/app/models.py']+[a.split('#')[0] for a in data.get('service_sources',[])]
 if fid.startswith('R06'):derived+=['apps/api/app/orb/discovery.py','apps/api/app/orb/proof.py']
 if fid.startswith('R10'):derived+=['apps/api/app/behavior/kronos_proxy.py','apps/web/src/orbShared.ts']
 if local:derived+=['apps/web/src/components/orb-design/lib/research.ts',o.UI+'DevelopmentAudit.tsx']
 srcs=[p.split('#')[0] for p in record.get('files_inspected',[]) if isinstance(p,str)]
 hashes={p:o.sha(p) for p in dict.fromkeys(derived+srcs) if Path(p).is_file()}
 test='followup-evidence' if fid=='D01.02' else 'followup-speed' if fid=='V02.05' else 'followup-routes' if fid.startswith(('R06','R04')) else 'followup-evidence' if fid[:3] in ['C03','R07','R09','R10','R11','R12','R03','V04','V08','V10','R01'] else 'desk'
 event=evid['extra-observed'].get(fid[:3],{})
 observed=event.get('visible','') if isinstance(event,dict) else ''
 if fid.startswith('R06'):observed='36 ranked combinations, 48 simulated trades, 20 proof combinations and 40 folds. All 20 blocked. Job mismatch and late proof ignored.'
 if fid.startswith('R04'):observed='Loaded four Timing Lab rows by saved ID. Missing and incorrect run ID blocked. Retry succeeded.'
 if fid=='D01.02':observed='19 March 2026 chosen from two complete loaded days. Observed the 15:30 IST decision cutoff with all 20 March candles excluded.'
 if fid=='V02.05':observed='Observed actual event step at 2 events/s, stop, pause and failed step. No D03 chart changes.'
 if fid.startswith('R01'):observed='15m and 10 minute window selectable. Historical 5m timing job completed. Saved CSV contained RELIANCE.'
 if fid in ['R03.01','R03.02','R03.03','R03.04','R03.05']:observed='Archived examples opened. VIX search returned VIX coma.'
 if fid.startswith('V10'):observed='Stage inspector selected BUILD-14.'
 if fid.startswith(('D06','D07','C05','C06','V05','V07')):observed='Panel rendered in desk test. This does not certify the individual sample interpretation.'
 if not connected and not local:observed='Source comparison only. '+text
 if not observed:observed='Source trace only. Exact runtime field not independently verified.'
 verified=bool(connected and isgreen)
 blocker='' if verified else text
 backend=kind or ('NOT_APPLICABLE' if local else 'IMPLEMENTED' if connected else 'UNKNOWN')
 proofpath='docs/fable/orb-integration/connection-followup/'
 paths1=['scripts/orb-checks/'+test+'.cjs'] if (connected or local) and not observed.startswith('Source trace') else []
 if test=='followup-routes':paths1+=['scripts/orb-checks/followup-boundaries.cjs']
 obs=bool(paths1) and not observed.startswith(('Source trace','Panel rendered','Source comparison'))
 override=dict(**data)
 override.update(frontend_component=component,frontend_symbol=component,frontend_path=ui,frontend_status='IMPLEMENTED' if connected or local else 'SAMPLE_ONLY',frontend_event='Inspect '+r['feature_name'] if connected or local else 'Design reference only',backend_status=backend,connection_status=status,verification_status='VERIFIED' if verified else 'PARTIAL' if connected or local else 'UNVERIFIED',overall_status='GREEN' if verified else {'CONNECTED':'AMBER','LOCAL_UI':'AMBER','NOT_CONNECTED':'RED','RESTRICTED':'BLUE','UNKNOWN':'GREY'}[status],status_reason=text,blocker=blocker,blocker_category='verification' if connected or local else 'scope or contract',next_action='Recheck after a dependency changes.' if verified else text,completed_work=text,missing_work=blocker,verification_method='Scoped browser observation and source comparison' if obs else 'Source and contract comparison',test_results='PASS' if verified else 'Observed within the listed scope' if obs else 'Exact field runtime acceptance pending',runtime_observation=observed,test_paths=paths1,test_names=[test] if paths1 else [],last_verified_at=now if obs else None,evidence_paths=[proofpath+'COVERAGE.json']+([proofpath+'ROUTES.json'] if obs else []),data_source='Local reference and saved audit' if local else 'Historical or practice API' if connected else 'Design requirement only',data_status='LOCAL' if local else 'SCOPED_OBSERVATION' if obs else 'UNVERIFIED',capability_status='RESEARCH_ONLY' if connected else status,backend_engine=data.get('backend_service','Not applicable' if local else 'No matched contract'),data_transformation=text,permission_requirement='Historical research or explicit local practice only. No promotion or orders.',working_tree_identity=v['tree'])
 if client:override['response_fields']=fields.split() or data.get('response_fields',[])
 if fid=='R06.02':override['related_routes']=[apis['orbDiscover'],apis['orbDiscoveryJob']]
 if fid=='R07.04':override['related_routes']=[apis['nineCandleOodStatus']]
 if fid=='R12.03':override['related_routes']=[apis['indicatorCacheResults']]
 if not client:
  override.update(api_route='Not applicable' if local else 'No matched route',http_method='N/A',api_client_function='Not applicable' if local else 'No matched client',request_fields=[],response_fields=[],backend_symbol='Not applicable' if local else 'No matched handler')
 if not (connected or local):override.update(frontend_path=r['prototype_path'],frontend_symbol=r['prototype_symbol'],frontend_component=r['prototype_symbol'])
 record.update(feature_id=fid,original_name=r['feature_name'],original_status=r['connection_status'],intended_purpose=r['purpose'],source_hashes=hashes,source_revision=rev,verification_timestamp=now,files_inspected=list(dict.fromkeys(record.get('files_inspected',[])+derived)),search_evidence=record.get('search_evidence',text),existing_backend_capability=data.get('backend_service',text),action_taken=text,current_connection_status=status,api_contract={k:override.get(k) for k in ['api_route','api_client_function','http_method','request_model','response_model','request_fields','response_fields','backend_symbol','service_sources','related_routes']},tests_executed=paths1 or ['Source comparison'],actual_observed_result=observed,blocker=blocker,final_status=override['overall_status'],registry_overrides=override)
 for key in ['current_connection','status','tests','observed']:record.pop(key,None)

def wire(fid,client,fields,component,why,kind='IMPLEMENTED'):
 apply(fid,'CONNECTED',why,client,fields,component,kind)
def gap(fid,reason,kind='PARTIAL'):
 apply(fid,'NOT_CONNECTED',reason,kind=kind)
def ui(fid,reason):apply(fid,'LOCAL_UI',reason)
gap('D02.04','Discovery ranks strategies, not stocks. The candidate intake contains no verified ranking on the saved archive. A populated approved intake is needed.')
gap('D05.04','Paper evidence votes are engine receipts. They do not identify an independent advisor or a time-matched opinion.')
gap('D06.01','Portfolio reports gross exposure, but a matched account exposure ceiling is absent. Cooldown defaults belong to a mock scenario.')
gap('D06.02','Session allowance requires a server-owned account and daily budget. Existing ticket eligibility cannot supply that budget.')
gap('D07.01','The ticket supplies price levels. Account currency risk requires an approved sizing rule and account context.')
gap('C01.06','The user-declared CSV symbol does not establish contract, expiry or calendar identity. A matched instrument master is required.')
gap('C02.04','Chart pattern tools inspect the plotted session. No previous completed candle pattern inspector was identified.')
wire('C03.04','orbGap','opening_price latest_close previous_close gap_pct gap_type gap_trap_risk blocks_trade reasons','UnknownConnectionsB','Reused gap analysis on the current session starting at 09:15 and the verified prior close. Other data sources need further tests.')
ui('C03.05','Review the saved 126-item chart inventory in technical mode. D03 remains the live chart menu. Saved availability depends on the installed chart libraries.')
gap('C04.01','Derivatives scope tabs remain in the design reference. No matched chain or aggregation scope is supplied.')
for fid,reason in [('C04.02','Open interest'),('C04.03','Implied volatility'),('C04.04','Event calendar')]:
 gap(fid,reason+' needs point-in-time data matched to the selected contract. The existing risk response only reports missing feeds. The seeded calendar report cannot supply factual events.')
for fid,side in [('C05.01','LONG'),('C05.02','SHORT')]:
 wire(fid,'nineCandleHypotheses','hypotheses[].direction hypotheses[].thesis_text','Evidence','Filter returned '+side+' research theses. The 9C report uses independent history, and matching snapshot evidence is still required.')
gap('C05.03','The hypotheses include rule scores. No approved mapping converts them to net expectation.')
gap('C05.04','Kronos models a different research output. The design path sketch has no approved thesis-to-path mapping.')
gap('C05.05','The sample observation windows lack a matched workflow. They are unrelated to opening-range research windows.')
gap('C05.06','Supporting and opposing factors are available as text. A causal argument graph with node relationships remains absent.')
gap('C06.01','Market DNA returns component scores. No selected-snapshot fusion formula has been approved.')
gap('C06.02','Calibration bins cannot establish a current market probability. The model guard denies probability use.')
gap('C06.04','Generic engine skip reasons cannot prove why a particular fusion input is missing. Need input-specific provenance.')
wire('C06.05','mode','mode','OrbDesk','Shows the actual application mode with the independent market report. Model-specific input validation is separate.')
for fid,field in [('R01.01','clock_windows'),('R01.03','timeframe')]:wire(fid,'orbTimingSubmit',field+' job_id','TimingLab','User selection drives '+field+'. Default 5m job and saved rows checked. Other history and window pairs require individual validation.')
ui('R01.07','CSV download is disabled without a run. Only a selected or completed result supplies the export ID.')
for fid,text in zip(['R03.01','R03.02','R03.03','R03.04','R03.05'],['Search by condition, family or threshold.','Show rule families alongside each match.','Inspect the archived example threshold.','Display the inactive design warning.','Explain the archived failure categories.']):
 ui(fid,text+' Reference examples only. No verified active rule registry or activation action.')
wire('R04.03','orbTimingRun','leaderboard[].verdict symbols_failed rows','TimingLab','Shows negative verdicts and failed symbols in a saved run. No historical failed-idea narrative is inferred.')
wire('R04.04','orbTimingRun','run_id timeframe clock_windows rows leaderboard symbols_failed deterministic_hash','TimingLab','Reopened a selected saved 5m run in R01 by its real ID, rejected a mismatch and retried a failed lookup.')
wire('R05.03','orbPlaybooks','status promoted_at proof_id proof_hash storage_backend','OrbDesk','Displays active or retired playbook state. No active playbook matched the saved test sample.')
gap('R05.04','OrbPlaybook has status but no persisted retirement or invalidation reason. The ticket entry-plan invalidation is a different concept.','MISSING')
wire('R06.01','orbProve','combo_proofs[].walk_forward_folds train_dates holdout_dates thresholds_used','DiscoveryProofLab','Proof shows server folds, thresholds and rejection reasons. No naturally passing combination observed.')
wire('R06.02','orbDiscoveryJob','job_id request_hash status progress_pct result.ranked_combinations result.trades','DiscoveryProofLab','Historical classification by combo ID. Verified a completed job, populated trades and recovery after reload.')
wire('R06.05','orbProve','research_only trade_allowed order_routing_enabled live_trading_blocked eligible_combo_ids','DiscoveryProofLab','Research output stayed separate from paper eligibility. No promotion control was added.')
wire('R07.01','nineCandlePathAnalogs','history_source total_matches top_matches','Evidence','Selected symbol and timeframe drive the analog query. No claim of current-session identity.')
wire('R07.04','nineCandleSetupMemory','setup_count pending_setup_count complete_setup_count latest_setup_id','UnknownConnectionsB','Loaded setup memory and similarity guard. The archive returned zero setups, so populated memory remains untested.')
gap('R09.01','The calibration route supplies bins only. No matched event definition for the proposed ML forecast was identified.')
gap('R09.02','Calibration bins have no forecast horizon. The separate Kronos horizon does not define this model.')
wire('R09.03','nineCandlePromotionGuard','calibration_sample_count max_calibration_error usable_for_probability','UnknownConnectionsB','Calibration bins and sample count displayed. No independent statistical validation.')
wire('R09.04','nineCandlePromotionGuard','promotion_allowed paper_candidate_allowed block_reasons','UnknownConnectionsB','Read-only model guard. Its decision is separate from playbook promotion.')
for fid in ids[43:]:
 row=l['rows'][fid];contract=row['api_contract']
 if 'client' not in contract:
  batch=next(x for p in sorted(f.glob('B_BATCH_*.json')) for x in read(p)['rows'] if x['feature_id']==fid);contract=batch['api_contract'];row['blocker']=batch['blocker']
 client=contract['client']
 if client=='local':ui(fid,row['blocker'])
 else:wire(fid,client,' '.join(contract['response']),'UnknownConnectionsB' if client in paths else 'OrbDesk' if fid.startswith('V03') else 'Evidence',row['blocker'])
for fid,r in dismap.items():
 if fid=='D01.02':wire(fid,'behaviorImportLocalReliancePreview','series.bars[].timestamp_ns payload_hash','OrbDesk','Switched between complete sessions already loaded in the verified import. Earlier dates require additional CSV data. No arbitrary date download.')
 elif fid=='V02.05':wire(fid,'stepReplay','session_id current_timestamp_ns events state','SeededReplaySpeed','Seeded event pacing uses one step at a time. Stop, pause, failed request and independent chart behavior checked.')
 else:gap(fid,r['remaining_blocker'],'MISSING' if fid in ['V01.04','V01.05','D01.02'] else 'PARTIAL')
for fid in ['R06.03']:
 wire(fid,'orbProve','proof_id proof_hash combo_proofs eligible_combo_ids','DiscoveryProofLab','Shows the submitted research proof separately from the proposal proof. All tested combinations blocked.')
for fid,r in l['rows'].items():
 assert r.get('registry_overrides'),fid
 r['original_name']=old[fid]['feature_name']
l.update(blocked_ids=[fid for fid,r in l['rows'].items() if r['final_status'] in ['RED','GREY','BLUE']],failed_ids=[],next_action='Resolve signed ticket policy, saved date index and playbook invalidation provenance, then recheck remaining data-dependent functions.')
catalog=read(d/'ORB_CHART_MENU.json')
l['checkpoint']=dict(branch=subprocess.check_output(['git','branch','--show-current']).decode().strip(),revision=rev,manifest=digest,investigated=68,tests='117 focused backend tests passed. TypeScript, Vite and scoped browser checks passed.',routes='Four research routes verified. Automatic promotion remains restricted.',indicators=[x['id']+' · '+x['display_name'] for x in catalog['items']])
write(f/'COVERAGE.json',l)
print('Original rows',len(l['rows']),'additional',len(l['additional_rows']))
