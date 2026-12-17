import {DhanResearch} from "./DhanResearch";
import {DhanSettings,DhanControls,DhanOptionsTable,DhanDepth,DhanChart} from "./DhanPanel";
import {useDhan,dayIST,whenIST} from "./useDhan";
import {DiscoveryProofLab,TimingLab,ReplayControls} from "./SharedLabs";
import {lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode} from "react";
import {api} from "../../api/client";
import {buildOrbGuidancePayload,buildOrbSeriesMap,ORB_TIMEFRAME_MINUTES} from "../../orbShared";
import {Panel} from "../orb-design/primitives";
import {useOrbConnection, type OrbCsvInput} from "./useOrbConnection";
import {type OrbDeskDirection, type OrbDeskTimeframe, isEligibleOrbTicket} from "./contracts";
import {Reliability,DependencyGraph,Evidence,Facts,Lines,Runs,pick,timeIST,value,type Row} from "./DeskEvidence";
import {DeskChart,type ReplayPoint} from "./DeskChart";
import {ReferenceEvidence} from "./ReferenceEvidence";
import {UnknownConnectionsB} from "./UnknownConnectionsB";
import {topics} from "./topics";
import type {AuditMode,RegistryDocument} from "./registry";
import "./desk.css";

const Audit=import.meta.env.DEV?lazy(()=>import("./DevelopmentAudit").then(m=>({default:m.FeatureAudit}))):null;
const Board=import.meta.env.DEV?lazy(()=>import("./DevelopmentAudit").then(m=>({default:m.Dashboard}))):null;
const groups=[
 ["Decision","D01 D02 D03 D04 D05"],["Verify","D08 D06 D07 V03 R05 R06"],
 ["Context","C01 C02 C03 C04 C05 C06"],["Paper","V01 V02 V04"],
 ["Research","R01 R02 R03 R04 R07 R08 R09 R10 R11 R12"],["Review","V09 V10 V11 V05 V06 V07 V08"]
];
const pending:Record<string,string>={
 C02:"A complete, independently validated prior session is required for prior high, low and close.",
 C04:"Events and derivatives need matching publication times, contracts and source receipts.",
 R02:"Adaptive assessments remain separate from Classic ORB. No adaptive permission or promotion is enabled.",
 R03:"The archived rules are design references. No version-matched rule registry is attached to this decision.",
 R08:"Advisor evidence is unavailable for this snapshot. No external AI call is made.",
 V11:"The sample workspace map is historical. Use Audit for the local source mapping."
};
function jump(id:string){
 const el=document.getElementById(id);if(!el)return;
 for(let e:HTMLElement|null=el;e;e=e.parentElement)if(e instanceof HTMLDetailsElement)e.open=true;
 requestAnimationFrame(()=>{el.scrollIntoView({block:"start"});el.querySelector<HTMLElement>(":scope > summary")?.focus({preventScroll:true})});
}
function useSafety(reload:number){
 const [status,update]=useState<{data?:Row,failed?:boolean}>({});
 useEffect(()=>{
  let mounted=true,seq=0;
  const load=async()=>{
   const s=++seq;
   const timeout=setTimeout(()=>{if(mounted&&s===seq){++seq;update({failed:true})}},12000);
   try{const [order,mode,kill]=await Promise.all([api.orderPath(),api.mode(),api.killswitch()]);
    if(mounted&&s===seq)update({data:{...order.data,mode:mode.data.mode,allows_live_orders:mode.data.allows_live_orders,kill:kill.data.state}});
   }catch{if(mounted&&s===seq)update({failed:true})}finally{clearTimeout(timeout)}
  };update({});void load();const timer=setInterval(load,30000);return()=>{mounted=false;clearInterval(timer)}
 },[reload]);
 return status;
}

export default function OrbDesk(){
 const [inputSource,setInputSource]=useState<"auto"|"dhan"|"saved">("auto");
 const linked=inputSource==="dhan";
 const [previewReplay,setPreviewReplay]=useState(false);
 const [pin,setPin]=useState<{input:OrbCsvInput;label:string}>();
 const [demo,setDemo]=useState(false);
 const [mode,setMode]=useState<AuditMode>("trading"),[selected,inspect]=useState("audit");
 const [registry,setRegistry]=useState<RegistryDocument>(),[loadError,setError]=useState(false);
 const [tf,timeframe]=useState<OrbDeskTimeframe>("5m"),[direction,side]=useState<OrbDeskDirection>("long"),[reserve,setReserve]=useState(0);
 const dhan=useDhan(linked?tf:undefined);
 const [csv,setCsv]=useState<OrbCsvInput>(),[draft,setDraft]=useState(""),[csvText,setText]=useState("");
 const [localRows,historyRows]=useState(390);
 const [query,search]=useState(""),[choices,setChoices]=useState<Row[]>([]),[shortStatus,shortMessage]=useState("");
 const csvForm=useRef<HTMLDetailsElement>(null);
 async function shortlist(){
  shortMessage("Checking saved research…");setChoices([]);
  try{
   const {data}=await api.trendforgeIntakes();
   for(const row of data as Row[]){
    if(row.intakeState!=="ACCEPTED_RESEARCH_ONLY"||row.researchReviewAllowed!==true||row.liveTradingBlocked!==true||row.orderRoutingEnabled!==false||row.automaticExecutionAllowed!==false)continue;
    const rows=row.packet?.evidence?.candidates;
    if(!Array.isArray(rows))continue;
    const valid=rows.filter(r=>["READY","PRIORITY_RADAR"].includes(r?.state)&&typeof r.symbol==="string"&&/^[A-Za-z0-9&.\-]{1,40}$/.test(r.symbol));
    if(valid.length){setChoices(valid.slice(0,50));shortMessage("Archive only · "+value(row.evidenceAsOf)+" · freshness unknown. Select to prepare a new CSV.");return}
   }
   shortMessage("No accepted research candidates in the last five saved reports.");
  }catch{shortMessage("Saved research unavailable. Retry.")}
 }
 const symbol=linked?dhan.symbol:csv?.symbol??"RELIANCE";
 const originLabel=pin&&pin.input===csv?pin.label:"";
 const [refresh,recheck]=useState(0),[auditRefresh,rescan]=useState(0);
 const [expanded,expand]=useState(false);
 const safety=useSafety(refresh),guard=safety.data;
 const safe=guard?.mode==="MOCK"&&guard?.kill==="armed"&&guard?.simulation_only===true&&guard?.live_order_routing_enabled===false&&guard?.allows_live_orders===false;
 const c=useOrbConnection({symbol,timeframe:tf,direction,reservedBars:reserve,localRows,timeoutMs:linked?60000:undefined});
 const [submitting,setSubmitting]=useState(false);
 const [reviewMessage,setReviewMessage]=useState("");
 const [reason,setReason]=useState("");
 const [decision,setDecision]=useState<"MODIFY_REQUESTED"|"REJECTED"|null>(null);
 const busy=submitting||c.phase!=="idle"&&c.phase!=="error";
 const source=c.importResult?.series;
 const watch=linked&&!source;
 const selectedKey=[inputSource,dhan.symbol,dhan.start,dhan.end,dhan.sessionDate,tf].join("/");
 useEffect(()=>{
   if(inputSource==="auto"&&dhan.ready&&!csv&&!source&&!busy)setInputSource("dhan");
 },[dhan.ready,inputSource,csv,source,busy]);
 useEffect(()=>{setPreviewReplay(false)},[selectedKey,dhan.status?.generation,dhan.history]);
 const changeData=(provider:"dhan"|"saved")=>{
   c.clear();setCsv(undefined);setPin(undefined);replayRun.current=null;setReserve(0);setDemo(false);setInputSource(provider);
 };
 const snapshot=()=>{
  const input=dhan.pin();
  setCsv(input);setPin({input,label:"Dhan · "+input.symbol+" · NSE "+dhan.instrument?.security_id+" · frozen through "+whenIST(dhan.closed.at(-1)!.time+60)+" · "+dhan.observed+" observed bars"});
  return input;
 };
 const previewReady=dhan.sessionLength>=parseInt(tf);
 const autoBlock=watch&&(!!dhan.historyIssue||!dhan.history||previewReplay||!previewReady||dhan.busy==="history");

 const [replay,moveReplay]=useState<ReplayPoint|null>(null),[chartInterval,chartTF]=useState("1m");
 const replayRun=useRef<{data:NonNullable<typeof c.importResult>,bars:number}|null>(null);
 useEffect(()=>{moveReplay(null);chartTF(linked?tf:"1m")},[source,linked,tf]);
 const guidance:Row|null=replay?null:c.guidance, ticket=replay?null:c.ticket;
 const cutoff=useMemo(()=>{try{return source?buildOrbGuidancePayload({series:source},tf,direction,reserve).decision_time_ns:0}catch{return 0}},[source,tf,direction,reserve]);
 const build:Row|null=!replay&&c.build?.decision_time_ns===cutoff&&c.build?.symbol===symbol&&c.build?.timeframe===tf?c.build:null;
 const plan=ticket?.entry_plan as Row|undefined;
 const receipt=(id:string)=>Array.isArray(guidance?.engine_receipts)?guidance.engine_receipts.find((r:Row)=>r.engine_id===id&&r.identity_match===true&&!!guidance.snapshot_hash&&r.source_snapshot_hash===guidance.snapshot_hash):undefined;
 const summary=(id:string):Row|undefined=>receipt(id)?.output_summary;
 const context=summary("LEVEL_CONTEXT");
 const day=cutoff?new Date((cutoff-60e9)/1e6+330*60000).toISOString().slice(0,10):"";
 const levels=context?.session?.session_date===day&&context?.session?.exchange==="NSE"?context:undefined;
 const prev=levels?.previous_session;
 const prior=prev?.status==="AVAILABLE"&&prev.source_hash&&prev.session_id<day&&[prev.high,prev.low,prev.close].every(Number.isFinite)?prev:undefined;
 const pivot=levels?.cpr;
 const cpr=prior&&pivot?.status==="AVAILABLE"&&pivot.source_session_id===prior.session_id&&pivot.source_hash===prior.source_hash&&[pivot.pivot,pivot.tc,pivot.bc].every(Number.isFinite)?pivot:undefined;
 const vwap=levels?.vwap?.status==="AVAILABLE"&&Number.isFinite(levels.vwap.value)?levels.vwap:undefined;
 const indicator=receipt("SNAPSHOT_INDICATOR_RUNTIME");
 const canonical=indicator?.output_summary?.canonical;
 const execution=summary("EXECUTION_EVENT_OI_RISK");
 const risk=guidance?.risk_summary;
 const researchSeries=useMemo(()=>{try{return source&&guidance&&!replay&&!c.analysisInvalidated?buildOrbGuidancePayload({series:source},tf,direction,reserve).series:undefined}catch{return undefined}},[source,guidance,replay,c.analysisInvalidated,tf,direction,reserve]);
 const records=c.records.filter(r=>r.symbol===symbol&&r.timeframe===tf);
 const [ledgerSide,filterSide]=useState("ALL");
 const shownRecords=records.filter(r=>ledgerSide==="ALL"||r.side===ledgerSide);
 const recorded=records.some(r=>r.guidance_id===ticket?.guidance_id&&r.source_snapshot_hash===ticket?.source_snapshot_hash);
 const [qty,setQty]=useState("1"),[operator,setOperator]=useState(""),[review,setReview]=useState("");
 const dialog=useRef<HTMLDialogElement>(null);
 const issue=Object.values(c.errors).filter(Boolean);
 const canRecord=!!ticket?.deterministic_hash&&safe&&!busy&&!recorded&&!issue.length&&!c.analysisInvalidated&&
   isEligibleOrbTicket(ticket)&&guidance?.next_action==="OFFER_PAPER_TICKET"&&ticket.final_band==="ENTER_PAPER"&&guidance.final_band==="ENTER_PAPER"&&guidance.guidance_id===ticket.guidance_id&&ticket.blockers?.length===0&&guidance?.safety_gate?.passed===true&&
   guidance?.snapshot_hash===ticket.source_snapshot_hash&&ticket.decision_time_ns===cutoff&&
   ticket.symbol===symbol&&ticket.timeframe===tf&&c.importResult?.safe_for_research===true&&
   c.monitor?.integrity_passed===true&&c.tickets.some(t=>t.guidance_id===ticket.guidance_id&&t.source_snapshot_hash===ticket.source_snapshot_hash&&t.can_record_paper===true&&t.deterministic_hash===ticket.deterministic_hash&&t.proof_hash===ticket.proof_hash&&JSON.stringify(t.entry_plan)===JSON.stringify(ticket.entry_plan))&&
   [plan?.entry,plan?.stop,plan?.target].every(v=>Number.isFinite(v)&&v>0);
 const blockers=[...new Set<string>([...(guidance?.blockers??[]),...(ticket?.blockers??[])])];
 const savedReview=c.tickets.find(t=>t.guidance_id===ticket?.guidance_id&&t.source_snapshot_hash===ticket?.source_snapshot_hash)?.review as Row|undefined;
 const primary=replay?"Replay changed · guidance cleared":!safe?(safety.failed?"Safety check unavailable":guard?"Practice guard blocked":"Checking practice guard"):issue.length?"Request needs attention":busy?"Checking data":recorded?"Already recorded":savedReview?String(savedReview.decision):ticket?.candidate_state==="NO_PLAYBOOK"?"No active proof-backed playbook":blockers[0]??(canRecord?"Human confirmation required":guidance?"No eligible proposal":"No analysis yet");
 const next=replay?"Pause and rerun guidance":!safe?"Check order guard":busy?"Wait for response":recorded?"Reopen paper record":savedReview?"Use a fresh proposal":canRecord?"Review paper proposal":!guidance?linked?dhan.historyIssue||(!previewReady?"Wait for a complete "+tf+" candle":"Review candles, then run paper guidance"):"Load saved candles":ticket?.candidate_state==="NO_PLAYBOOK"?"Check playbook":"Inspect the evidence";
 useEffect(()=>{if(source&&cutoff)void c.buildCandidate()},[source,cutoff]);
 useEffect(()=>{if(!canRecord)dialog.current?.close()},[canRecord]);
 useEffect(()=>{
  const open=()=>{const id=location.hash.split("/")[1]; if(id)jump(id)};
  open();window.addEventListener("hashchange",open);return()=>window.removeEventListener("hashchange",open)
 },[]);
 useEffect(()=>{
  if(!import.meta.env.DEV||mode==="trading")return;
  let active=true;setError(false);setRegistry(undefined);
  import("./registry").then(m=>m.fetchRegistry()).then(r=>{if(active)setRegistry(r)}).catch(()=>{if(active)setError(true)});
  return()=>{active=false}
 },[mode,auditRefresh]);
 function navigate(id:string){inspect(id);requestAnimationFrame(()=>jump("od-audit"))}
 function changeView(all:boolean){
  expand(all);
  document.querySelectorAll<HTMLDetailsElement>(".od .desk-panel").forEach(d=>d.open=all||["D02","D03","D04"].includes(d.id));
  if(!all)jump("Decision");
 }
 const replayBars=useMemo(()=>{
   if(!replay?.active||!source)return reserve;
   const primary=buildOrbSeriesMap(source)[tf].bars;
   const last=primary.filter((b:Row)=>b.timestamp_ns+ORB_TIMEFRAME_MINUTES[tf]*60e9<=replay.time).length-1;
   return last<0?-1:primary.length-last-1;
 },[source,replay,reserve,tf]);
 useEffect(()=>{
   const pending=replayRun.current;
   if(pending&&pending.bars===reserve){replayRun.current=null;void c.run(csv,pending.data)}
 },[reserve]);
 const run=()=>{
   if(replay?.playing||replayBars<0||autoBlock)return;
   if(watch){
     recheck(n=>n+1);
     void c.run(snapshot());
     return;
   }
   if(linked&&!csv)return;
   recheck(n=>n+1);
   if(replay&&c.importResult&&replayBars!==reserve){
     replayRun.current={data:c.importResult,bars:replayBars};setReserve(replayBars);
   }else void c.run(csv,replay?c.importResult??undefined:undefined);
 };
 // Limit date navigation to complete 09:15–15:30 IST sessions in this exact import.
 const dates=useMemo(()=>{
   if(!source)return [];
   const bars=source.bars;
   const firstByDate=new Map<string,number>();
   bars.forEach((bar,i)=>{const date=new Date(bar.timestamp_ns/1e6+330*60000).toISOString().slice(0,10);
     if(!firstByDate.has(date))firstByDate.set(date,i)});
   const primary=buildOrbSeriesMap(source)[tf].bars;
   return [...firstByDate].flatMap(([date,i])=>{
     const open=Date.parse(date+"T09:15:00+05:30")*1e6;
     if(bars.length-i<375||bars.slice(i,i+375).some((bar,j)=>bar.timestamp_ns!==open+j*60e9))return [];
     const later=primary.filter((b:Row)=>b.timestamp_ns>=open+375*60e9).length;
     return [{date,later}];
   });
 },[source,tf]);
 const filters=<div className="od-tool dh-desk-controls">
  <label>Data source<select aria-label="Data source" value={linked?"dhan":"saved"} disabled={busy} onChange={e=>changeData(e.target.value as "dhan"|"saved")}>
   <option value="dhan">Dhan · NSE</option><option value="saved">Saved / CSV</option></select></label>
  {linked?<><label>Stock<input aria-label="Instrument" list="dh-equities" autoComplete="off" placeholder="NSE symbol" maxLength={40} value={dhan.symbol} disabled={busy&&c.phase!=="refreshing"} onFocus={e=>e.target.select()} onChange={e=>{
    const x=e.target.value.toUpperCase().replace(/[^A-Z0-9&.\-]/g,"");
    if(x!==dhan.symbol){changeData("dhan");dhan.changeSymbol(x)}
  }}/></label>
  <datalist id="dh-equities">{Array.from(new Set(["RELIANCE","INFY","TCS","HDFCBANK","ICICIBANK","SBIN","BHARTIARTL","ITC","LT","AXISBANK",...choices.map(r=>String(r.symbol))])).map(x=><option key={x} value={x}/>)}</datalist>
  <label>Session · IST<input type="date" aria-label="Dhan session" max={dayIST()} value={dhan.sessionDate||dhan.session} disabled={busy} onChange={e=>{changeData("dhan");dhan.setSession(e.target.value)}}/></label>
  {dhan.sessionDate&&<button disabled={busy} onClick={()=>{changeData("dhan");dhan.setSession("")}}>Latest</button>}</>:
  <select aria-label="Instrument" disabled={busy} value={symbol} onChange={()=>{c.clear();setCsv(undefined)}}><option>RELIANCE</option>{csv&&<option>{symbol}</option>}</select>}
  <label>Candle length<select aria-label="Timeframe" disabled={busy&&c.phase!=="refreshing"} value={tf} onChange={e=>{if(linked)changeData("dhan");timeframe(e.target.value as OrbDeskTimeframe)}}>{["1m","5m","15m"].map(t=><option key={t}>{t}</option>)}</select></label>
  <select aria-label="Direction" disabled={c.phase==="recording"||c.phase==="observing"} value={direction} onChange={e=>side(e.target.value as OrbDeskDirection)}><option value="long">Study long</option><option value="short">Study short</option></select>
  <button className="od-go" disabled={busy||autoBlock||!!replay?.playing||replayBars<0} onClick={run}>{busy?c.phase.replaceAll("_"," "):"Run paper guidance"}</button>
 </div>;
 useEffect(()=>{setReviewMessage("")},[ticket?.guidance_id]);
 async function saveReview(){
   if(!ticket||!canRecord||!decision||review!==ticket.guidance_id||!reason.trim()||!operator.trim())return;
   const request={guidance_id:ticket.guidance_id,source_snapshot_hash:ticket.source_snapshot_hash,
     deterministic_hash:String(ticket.deterministic_hash),decision,reason:reason.trim(),reviewed_by:operator.trim()};
   setSubmitting(true);
   dialog.current?.close();
   try{
     const {data}=await api.reviewPaperTicket(request);
     if(data.guidance_id!==request.guidance_id||data.source_snapshot_hash!==request.source_snapshot_hash||
        data.deterministic_hash!==request.deterministic_hash||data.review.decision!==decision||
        data.review.reason!==request.reason||data.review.reviewed_by!==request.reviewed_by)throw Error();
     setReviewMessage(decision==="REJECTED"?"Ticket rejected.":"Modification requested. A fresh proposal needs approval.");
   }catch{
     setReviewMessage("Decision unconfirmed. Check stored tickets and refresh before retrying.");
   }finally{
     await c.refresh();
     setSubmitting(false);
   }
 }
 const initialFlow=new URLSearchParams(window.location.search).get("flow");
 const [chartView,setChartView]=useState(initialFlow==="live"||initialFlow==="archive"?"Order Flow":"Candles");
 const [archive,setArchive]=useState(initialFlow==="archive");
 const paper=<>
  <div className="od-line"><strong>{symbol} · {tf} · simulation only</strong><button disabled={busy} onClick={()=>void c.refresh()}>Refresh ledger</button></div>
  {ticket&&<Facts items={pick(ticket,"candidate_state final_band decision_time_ns guidance_id source_snapshot_hash proof_id proof_hash playbook_id entry_plan")}/>}
  <p>Expiry time is unavailable. The server checks eligibility and age on submission. A saved record is not a fill.</p>
  <button disabled={!canRecord} onClick={()=>{setReview(ticket!.guidance_id);setOperator("");setQty("1");setDecision(null);setReason("");dialog.current?.showModal()}}>Review proposal</button>
  {!canRecord&&<p>{recorded?"This proposal is already saved.":primary}</p>}
  {reviewMessage&&<p role="status">{reviewMessage}</p>}
  {savedReview&&<Facts items={pick(savedReview,"decision reason reviewed_by reviewed_at")}/>}
  {c.recordRecovery.message&&<p role="status">{value(c.recordRecovery.message)}</p>}
  <dialog ref={dialog} aria-label="Confirm simulated paper record">
   <h2>Review simulated paper record</h2><p>Historical replay only · no real order</p>
   {ticket&&<Facts items={pick(ticket,"symbol timeframe guidance_id source_snapshot_hash playbook_id proof_id proof_hash entry_plan")}/>}
   <form onSubmit={e=>{e.preventDefault();if(!ticket||!canRecord||review!==ticket.guidance_id||!operator.trim())return;
    if(decision){void saveReview();return}
    dialog.current?.close();void c.record({guidance_id:ticket.guidance_id,source_snapshot_hash:ticket.source_snapshot_hash,quantity:Number(qty),approved_by:operator.trim(),approval_text:"RECORD_SIMULATED_PAPER_TRADE",note:""})}}>
    {!decision&&<label>Quantity<input type="number" required min={1} max={1000000} step={1} value={qty} onChange={e=>setQty(e.target.value)}/></label>}
    <label>{decision?"Reviewed by":"Approved by"}<input autoFocus required maxLength={80} value={operator} onChange={e=>setOperator(e.target.value)}/></label>
    <button type="button" onClick={()=>dialog.current?.close()}>Cancel</button>
    {decision?<><p>This closes the proposal without recording a trade. Any change requires fresh guidance.</p>
     <label>Reason<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
     <button disabled={!canRecord||!operator.trim()||!reason.trim()}>{decision==="REJECTED"?"Confirm rejection":"Confirm modification request"}</button>
    </>:<>
     <button disabled={!canRecord||!operator.trim()||review!==ticket?.guidance_id}>Confirm simulated record</button>
     <button type="button" onClick={()=>setDecision("MODIFY_REQUESTED")}>Request modification</button>
     <button type="button" onClick={()=>setDecision("REJECTED")}>Reject ticket</button>
    </>}
   </form>
  </dialog>
  <details><summary>Stored tickets · {c.tickets.length}</summary>{c.tickets.map(t=><details key={String(t.guidance_id)}><summary>{String((t.review as Row)?.decision??t.candidate_state)} · {timeIST(Number(t.decision_time_ns))}</summary><Facts items={pick(t,"guidance_id source_snapshot_hash playbook_id proof_id proof_hash entry_plan review blockers warnings")}/></details>)}</details>
  <h3>Saved records</h3>
  <label>Record direction<select aria-label="Record side" value={ledgerSide} onChange={e=>filterSide(e.target.value)}><option value="ALL">Both sides</option><option value="LONG">Long</option><option value="SHORT">Short</option></select></label>
  {c.errors.records?<p role="alert">Records unavailable. Refresh before retrying.</p>:!shownRecords.length?<p>{busy?"Checking records…":"No records returned for this selection."}</p>:shownRecords.map(r=>{
   const outcomes=c.outcomes.filter(o=>o.paper_record_id===r.paper_record_id&&o.source_snapshot_hash===r.source_snapshot_hash);
   const match=c.tickets.find(t=>t.guidance_id===r.guidance_id&&t.source_snapshot_hash===r.source_snapshot_hash);
   return <details key={String(r.paper_record_id)}><summary>{String(r.status)} · {String(r.side)} · {String(r.approved_at)}</summary>
   <Facts items={pick(r,"paper_record_id guidance_id source_snapshot_hash playbook_id proof_id proof_hash entry stop target risk_reward_ratio invalidation quantity approved_at")}/>
   {c.errors.outcomes?<p>Outcome request failed.</p>:!outcomes.length?<p>No observation returned.</p>:outcomes.map(o=><Facts key={String(o.outcome_id)} items={{...pick(o,"fill_status lifecycle_status outcome_label simulated_fill_price exit_price bars_observed bars_to_fill bars_to_target bars_to_stop same_bar_ambiguous conservative_stop_first_used gross_r net_r costs reason"),"MAE · price points":o.mae,"MFE · price points":o.mfe}}/>)}
   <Reliability key={String(r.playbook_id)+symbol+tf} book={String(r.playbook_id)} symbol={symbol} tf={tf}/>
   <button disabled={busy||!safe||!source||!match||!guidance||guidance.snapshot_hash!==r.source_snapshot_hash||ticket?.decision_time_ns!==match.decision_time_ns||c.monitor?.integrity_passed!==true||!!c.errors.outcomes||outcomes.some(o=>o.completed)||Number(source?.bars.at(-1)?.timestamp_ns)<Number(match?.decision_time_ns)}
    onClick={()=>{if(window.confirm("Evaluate this simulated record using later closed bars?"))void c.observe({paper_record_id:String(r.paper_record_id),source_snapshot_hash:String(r.source_snapshot_hash),observation_text:"EVALUATE_SIMULATED_PAPER_OUTCOME"})}}>Observe later candles</button>
   <p>Rerun the original selection and reserved bars to match the stored snapshot. Requires later closed candles. Costs use basis points, price per unit and R as labelled.</p></details>
  })}
 </>;

 const content:Record<string,ReactNode>={
 D01:<><p>Classic ORB · local historical replay. The active playbook controls range and stops. Where no playbook matches, the chart uses the backend research defaults.</p>
 <label>Session date · loaded complete days<select aria-label="Loaded session date" value={dates.find(x=>x.later===reserve)?.date??""} disabled={busy||!!replay||!dates.length} onChange={e=>{
   const next=dates.find(x=>x.date===e.target.value);
   if(!next||!c.importResult||reserve===next.later)return;
   replayRun.current={data:c.importResult,bars:next.later};setReserve(next.later);
 }}><option disabled value="">Choose loaded session</option>{dates.map(x=><option key={x.date}>{x.date}</option>)}</select></label>
 <p>Load 800 rows or a multi-day CSV to switch days. Selecting a day reruns historical guidance at its close.</p>
 <label>Reserve later candles<select aria-label="Reserved bars" disabled={c.phase==="recording"||c.phase==="observing"} value={reserve} onChange={e=>setReserve(Number(e.target.value))}>{[...new Set([0,1,3,5,10,reserve])].map(n=><option value={n} key={n}>{n} bars · {tf}</option>)}</select></label>
 <p>Changing instrument, timeframe, direction or reserve clears the current analysis. Saved records stay on the server.</p></>,
 D02:<><strong>{symbol} · NSE</strong><p>{originLabel?originLabel:linked?"Dhan · "+(dhan.session||"waiting for session")+" · "+tf:csv?"User-supplied CSV · identity declared by user":"Saved 1-minute data · latest "+localRows+" rows"}</p>
 {!linked&&!csv&&<label>Saved history<select aria-label="Saved history" disabled={busy} value={localRows} onChange={e=>historyRows(Number(e.target.value))}><option value={390}>390 rows · latest session</option><option value={800}>800 rows · include prior session</option></select></label>}
 <details ref={csvForm}><summary>Use another equity CSV</summary><p>Enter a symbol and paste 1-minute data with timestamp, open, high, low, close, volume. Separate date and time columns are also supported. IST · NSE equities only.</p>
 <form onSubmit={e=>{e.preventDefault();changeData("saved");setCsv({symbol:draft.trim().toUpperCase(),timeframe:"1m",csv_text:csvText,timezone_offset_minutes:330,...(csvText.split("\n")[0].toLowerCase().split(",").includes("date")?{date_column:"date",time_column:"time"}:{})})}}>
 <label>Equity symbol<input required maxLength={40} pattern="[A-Za-z0-9&.\-]+" value={draft} onChange={e=>setDraft(e.target.value)}/></label>
 <label>CSV text<textarea required rows={5} minLength={20} maxLength={1500000} value={csvText} onChange={e=>setText(e.target.value)}/></label><button disabled={busy}>Select CSV</button></form></details>
 {csv&&<button disabled={busy} onClick={()=>changeData("saved")}>Use saved RELIANCE</button>}
 <details><summary>Saved TrendForge research</summary>
 <button disabled={shortStatus==="Checking saved research…"} onClick={()=>void shortlist()}>Find saved candidates</button><p role="status">{shortStatus}</p>
 <input placeholder="Filter symbols" aria-label="Filter saved candidates" value={query} onChange={e=>search(e.target.value)}/>
 {choices.filter(r=>r.symbol.toUpperCase().includes(query.trim().toUpperCase())).map((r,i)=><button key={i} disabled={busy} onClick={()=>{setDraft(r.symbol.toUpperCase());setText("");if(csvForm.current)csvForm.current.open=true}}>{r.symbol} · {r.state}</button>)}
 <p>Saved research only. No active feed or commodity support.</p></details></>,
 D03:<>
 <div className="od-line" role="group" aria-label="Chart view">
 {["Candles","Split","Order Flow"].map(view=><button type="button" key={view} aria-pressed={chartView===view} onClick={()=>{setChartView(view);setArchive(false);if(view==="Order Flow")setDemo(false)}}>{view}</button>)}
 {linked&&source&&<button disabled={busy} onClick={()=>changeData("dhan")}>Return to Dhan preview</button>}
 {chartView!=="Candles"&&<><button aria-pressed={!demo&&!archive} onClick={()=>{setDemo(false);setArchive(false)}}>Dhan depth</button>
 <button aria-pressed={archive} onClick={()=>{setDemo(false);setArchive(true)}}>Research replay</button>
 <button aria-pressed={demo} onClick={()=>{setDemo(true);setArchive(false)}}>ES demo</button>
 <small>{archive?"Saved market data · independent replay":demo?"SIMULATED ES · unrelated to the selected stock":linked?dhan.symbol+" · "+tf+" · stock or option depth":"Select Dhan for stock depth"}</small></>}
 </div>
 {mode!=="trading"&&registry&&<details className="od-flow-index">
   <summary>Order Flow audit · Dhan + ES demo · {registry.features.filter(r=>r.feature_id.startsWith("D03.OF")).length} features</summary>
   <p>These records describe the ES demo and import controls. Dhan depth has a separate audit and replay cursor. Export is restricted inside this embedded screen.</p>
   <div className="od-line">{registry.features.filter(r=>r.feature_id.startsWith("D03.OF")).map(r=>
     <button key={r.feature_id} type="button" onClick={()=>navigate(r.feature_id)}>{r.feature_id} · {r.feature_name}</button>)}</div>
 </details>}
 <div className={chartView==="Split"?"od-chart-pair":""}>
 <div hidden={chartView==="Order Flow"} style={{minWidth:0}}>{watch?<DhanChart key={selectedKey} d={dhan} tf={tf} onInterval={v=>{chartTF(v);if(v!==tf&&["1m","5m","15m"].includes(v)&&!busy){changeData("dhan");timeframe(v as OrbDeskTimeframe)}}} onReplay={setPreviewReplay}/>:source&&cutoff?<>{replay&&<p className="od-warn" role="status">{replay.playing?"Pause replay to run guidance.":replayBars<0?"No complete guidance candle yet.":"Run paper guidance for the last complete "+tf+" candle at this cursor. Chart settings reset on a new analysis."}</p>}
 <DeskChart initialInterval={linked?tf:undefined} key={symbol+cutoff} identity={c.sourcePayloadHash??String(cutoff)} locked={c.phase==="recording"||c.phase==="observing"}
 onInterval={chartTF} replay={replay} onCursor={point=>{moveReplay(point);dialog.current?.close()}} source={source} cutoff={cutoff} build={build} ticket={ticket} prior={prior} cpr={cpr} vwap={vwap?.value} tf={tf}/></>:<p>{busy?"Loading closed bars…":"Run paper guidance to view the selected session. No sample candles are shown."}</p>}</div>
 <div hidden={chartView==="Candles"} style={{minWidth:0}}>
 {archive?<DhanResearch/>:!demo?linked?(previewReplay||replay?.active?<p>Depth is hidden during candle replay to avoid showing future data. Exit candle replay to inspect depth.</p>:<DhanDepth visible={chartView!=="Candles"} key={[inputSource,dhan.symbol,dhan.status?.generation].join("/")} d={dhan} tf={tf} sessionDate={source?day:undefined}/>):<p>Choose Dhan · NSE above to inspect observed depth. The ES demo is independent.</p>:<iframe title="Quantum Order Flow demo" sandbox="allow-scripts" allowFullScreen loading="lazy" src="/quantum-order-flow.html" style={{display:"block",width:"100%",height:"clamp(620px,78vh,950px)",border:0}}/>}
 </div></div></>,
 D04:guidance?<><Facts items={{...pick(guidance,"final_band next_action"),"Decision time":cutoff?timeIST(cutoff):null}}/><strong>Blockers</strong><Lines list={blockers}/><details><summary className="od-warn">Warnings · {guidance.warnings?.length??0}</summary><Lines list={guidance.warnings}/></details><details><summary>Decision checks and engine receipts</summary><Facts items={pick(guidance,"evidence_votes engine_receipts engines_run engines_skipped safety_gate")}/></details><p>MOCK paper guidance. AFRE is separate.</p></>:<p>No current paper guidance. Recording is disabled.</p>,
 D05:guidance?<><strong>Support</strong><Lines list={guidance.reason_for}/><strong>Opposition</strong><Lines list={guidance.reason_against}/><Facts items={pick(guidance,"entry_plan risk_summary memory_summary")}/></>:<p>Run guidance for the decision brief.</p>,
 D06:<><Facts items={{...pick(risk,"system_mode kill_switch_state data_quality_score point_in_time_passed liquidity_grade paper_entry_authority orb_playbook_active orb_snapshot_identity_match"),"Current ticket already recorded":ticket?recorded:null}}/><Evidence id="D06" symbol={symbol} tf={tf}/></>,
 D07:<>{plan?<Facts items={pick(plan,"side entry stop target invalidation r_ratio")}/>:<p>No proposal levels. Money risk and position size have no verified policy.</p>}<Evidence id="D07" symbol={symbol} tf={tf}/></>,
 D08:guard?<Facts items={pick(guard,"mode simulation_only live_order_routing_enabled kill_switch_state accepts_simulated_orders blocks_reason required_gates")}/>:<p>Safety state unavailable. Recording is blocked.</p>,
 C01:<Facts items={{Session:levels?.session??(linked?dhan.session:undefined),Symbol:symbol,Source:originLabel|| (linked?"Dhan NSE":csv?"User CSV":"Saved local preview"),Market:"NSE equity · historical",Timezone:"IST · UTC+05:30",Timeframe:tf,"Session close used":cutoff?timeIST(cutoff):null,"Instrument verification":"Contract master and holiday calendar pending"}}/>,
 C02:<>{prior?<Facts items={{...pick(prior,"session_id high low close source_bar_count first_bar_timestamp_ns last_bar_timestamp_ns source_hash"),"CPR":cpr,Relation:levels?.latest}}/>:<p>{value(prev?.reason??"No matching complete prior session.")} {csv?"Supply more closed history.":"Select 800 rows in Decision and rerun guidance."}</p>}
 {vwap&&<Facts items={{"Session VWAP at decision":vwap}}/>}<p>Previous open and candle patterns are unverified.</p></>,
 C04:<><DhanOptionsTable d={dhan}/><p>Decision snapshot below. No automatic option matching or live calendar.</p><Facts items={pick(execution,"liquidity_grade slippage_risk event_context_status options_context_status depth_context_status unavailable_reasons")}/></>,
 C03:guidance?<><p>Multi-timeframe evidence for this decision. The full context matrix is pending.</p><Facts items={{Evidence:guidance.mtf_evidence,Trend:pick(summary("CHART_REASONING"),"trend_health chop_risk volatility_regime trend_persistence_score"),Liquidity:pick(summary("MARKET_STRUCTURE_LIQUIDITY"),"auction_state profile_shape value_area_position trap_score"),Quality:levels?.quality,Integrity:risk?.decision_context?.integrity}}/></>:<p>Awaiting a matching decision snapshot.</p>,
 C06:<><p>Application mode · {guard?.mode??"Unavailable"}. Separate model inputs can be missing. No calibrated ORB probability.</p><Evidence id="C06" symbol={symbol} tf={tf}/><Evidence id="micro" symbol={symbol} tf={tf}/></>,
 R01:<><p>Independent timing research on saved server history. This does not use your pasted CSV or change the active playbook.</p><TimingLab key={symbol} initial={symbol}/><a href="#research">Open Research →</a></>,
 V02:<><Evidence id="V02" symbol={symbol} tf={tf}/><p>Independent seeded simulation. Start a session to use replay controls. It does not advance the selected chart.</p><ReplayControls/></>,
 R04:<Runs/>,
 R05:c.errors.playbooks?<p>Playbook lookup failed.</p>:c.playbooks.length?c.playbooks.map(b=><Facts key={String(b.playbook_id)} items={pick(b,"symbol timeframe status playbook_id config proof_id proof_hash research_only promoted_at storage_backend retirement_reason retired_at replaced_by")}/>):<p>{busy?"Checking playbooks…":"No matching playbook returned for "+symbol+" · "+tf+"."}</p>,
 R06:<><p>Discovery and proof use the loaded historical source. A proof report never promotes a playbook or enables paper recording.</p><DiscoveryProofLab key={symbol+tf+cutoff} source={replay||busy||c.analysisInvalidated||reserve?null:c.importResult}/>{ticket?.proof_id?<Facts items={pick(ticket,"proof_id proof_hash proof_metrics historical_match_count minimum_evidence_count")}/>:<p>Missing proposal proof. Paper recording stays blocked.</p>}</>,
 R12:<>{canonical?<>{canonical.status_counts?.ERROR>0&&<p className="od-indicator-error">Indicator errors · {canonical.status_counts.ERROR} of {canonical.requested_count}. Excluded from this display.</p>}<Facts items={pick(canonical,"requested_count accounted_count status_counts used_for_probability")}/><Lines list={indicator.warnings}/><details><summary>Individual indicator results</summary>
 {indicator.output_summary.telemetry?.map((r:Row)=><details key={r.indicator_id}><summary>{r.indicator_id} · {r.canonical_status??r.status}</summary><Facts items={pick(r,"status canonical_status cache_hit latency_ms output_present error")}/></details>)}</details></>:<p>No matched indicator receipt.</p>}<Evidence id="R12" symbol={symbol} tf={tf}/></>,
 V01:paper,
 V03:source?<><Facts items={{"Selected data provider":originLabel||(csv?"User CSV":"Local RELIANCE archive"),"Other provider coverage":"Dhan monitored separately",Source:originLabel|| (csv?"User CSV":"Saved RELIANCE CSV"),"Rows parsed":c.importResult?.parsed_bar_count,"Source hash":c.sourcePayloadHash,"Decision hash":guidance?.snapshot_hash,"Last closed":cutoff?timeIST(cutoff):null,"Data quality":c.dataQuality,"Point in time":c.importResult?.point_in_time,Integrity:risk?.decision_context?.integrity}}/><Lines list={c.sourceWarnings}/></>:<p>Source unverified. Run guidance to check timestamps and quality.</p>,
 V06:<>{c.monitor&&!c.errors.monitor?<Facts items={pick(c.monitor,"generated_at integrity_passed guidance_ticket_count paper_record_count completed_outcome_count stale_ticket_count orphan_outcome_count retention_days blockers")}/>:<p>Storage status unavailable.</p>}<Evidence id="obs" symbol={symbol} tf={tf}/><Evidence id="V09" symbol={symbol} tf={tf}/></>,
 V11:<><p>Current application workspaces · the sample remains a design reference.</p><div className="od-tool">{["cockpit","marketdna","behavior","research","jarvis","replay","knowledge","implementation","system"].map(w=><a key={w} href={"#"+w}>{w} ↗</a>)}</div></>,
 V10:<><DependencyGraph/><Evidence id="V10" symbol={symbol} tf={tf}/></>
 };
 function panel(id:string){
  const [anchor,title]=topics[id];
  const status=registry?.features.find(f=>f.feature_id===id);
  return <Panel key={id} id={id} title={title+(id==="D03"?" · "+symbol:"")} hint={mode!=="trading"?<span className="od-tag" data-status={status?.overall_status}> ● {id} {status?.overall_status}</span>:undefined}>
   {content[id]??(pending[id]?<p>{pending[id]}</p>:<Evidence key={symbol+tf} id={id} symbol={symbol} tf={tf}/>)}
   <ReferenceEvidence topic={id} registry={registry} technical={mode!=="trading"}/>
   <UnknownConnectionsB key={[symbol,tf,cutoff,c.sourcePayloadHash,!!researchSeries].join("|")} topic={id} symbol={symbol} timeframe={tf} series={researchSeries} cutoff={cutoff} prior={prior}/>
   {import.meta.env.DEV&&<div className="od-ref"><a target="_blank" rel="noreferrer" href={"/orb-sample.html#"+anchor}>Sample details ↗</a>
   {mode!=="trading"&&<button onClick={()=>navigate(id)}>Inspect {id} · Copy AI task</button>}</div>}
  </Panel>
 }
 return <div className="od">
 <header className="od-head"><div className="od-tool"><a className="od-home" href="#cockpit">Trade Vision</a><span className="od-logo">ORB Command Center</span></div>
 <nav>{groups.map(([name])=><a key={name} href={"#orb/"+name} onClick={()=>jump(name)}>{name}</a>)}</nav>
 <div className="od-tool"><DhanSettings d={dhan}/><strong className="od-safe">MOCK · No live orders</strong>
 {import.meta.env.DEV&&<><select aria-label="Desk view" value={mode} onChange={e=>{setMode(e.target.value as AuditMode);inspect("audit")}}><option value="trading">Trading</option><option value="development">Development</option><option value="audit">Audit</option></select><a href="/orb-sample.html" target="_blank" rel="noreferrer">Sample design ↗</a></>}</div></header>
 <main>
 <details className="dh-tray"><summary>Dhan market data · History, live feed, depth and options {dhan.live?" · "+dhan.status?.instrument?.symbol:""}</summary>
 <DhanControls d={dhan} linked={linked} locked={busy||previewReplay||!!source&&linked} pin={()=>{
   if(busy||!dhan.closed.length||!dhan.fullStart)return;
   changeData("dhan");snapshot();
 }}/>
 {dhan.chain&&<DhanOptionsTable d={dhan}/>}
 {mode!=="trading"&&registry&&<details className="dh-audit"><summary>Dhan audit · local checks and live limits</summary>
 <div className="od-line">{registry.features.filter(r=>r.feature_id.includes(".DH")).map(r=><button key={r.feature_id} onClick={()=>navigate(r.feature_id)}>{r.feature_id} · {r.feature_name} · {r.overall_status}</button>)}</div></details>}
 </details>
 {originLabel&&source&&<p className="od-warn">{originLabel} · Paper snapshot</p>}
 <div className="od-line" id="Decision"><div className="od-tool"><h2><span>01</span>Decision</h2>{filters}</div>
 <div className="od-tool"><a href="#orb/system-graph" onClick={()=>jump("system-graph")}>System dependency graph</a>
 <button onClick={()=>changeView(!expanded)}>{expanded?"Collapse all":"Expand all"}</button><button onClick={()=>changeView(false)}>Focus view</button></div></div>
 {linked&&<div className="dh-desk-status" role="status">
  <strong>{watch?"Dhan candles":"Frozen paper analysis"} · {symbol||"Select stock"} · {tf}</strong>
  <span>{watch?(previewReplay?"Exit preview replay to run paper guidance.":dhan.historyIssue||dhan.session+" · through "+whenIST(dhan.closed.at(-1)!.time+60)):timeIST(cutoff)}</span>
  <span>Opening range · playbook rule</span>
  {watch&&<button disabled={!!dhan.busy||busy||!dhan.ready||!symbol||!dhan.start||!dhan.end} onClick={()=>void dhan.act("history")}>Refresh candles</button>}
 </div>}
 <div className="od-line"><span className="od-warn">Paper snapshot · {cutoff?timeIST(replay?.time??cutoff):"Data not loaded"} · Separate from live feed</span>
 <span>Guard · {guard?.kill??(safety.failed?"Unavailable":"Checking")} · Explicit approval required</span></div>
 <div className="od-signals" aria-live="polite">
 <div><small>Paper guidance</small><strong>{safe&&!issue.length&&!busy?guidance?.final_band??"WAIT":"WAIT"}</strong></div>
 <details><summary><small>Main blocker</small>{primary}</summary><Lines list={blockers.length?blockers:[primary]}/></details>
 <details><summary><small>Next check</small>{next}</summary><p>Recheck after new closed candles or updated proof. Historical data does not refresh automatically.</p><a href={"#orb/"+(!safe?"D08":recorded||canRecord?"V01":!guidance?"D02":"R05")}>Show details →</a></details>
 <details><summary><small>Invalid if</small>{plan?.invalidation??"No active proposal"}</summary>Expired, changed or unverified tickets require a fresh check.</details>
 </div>
 {issue.map(e=><div className="od-alert od-strip" role="alert" key={e!.source}>{e!.source} · {value(e!.message)} · Refresh or rerun to recover.</div>)}
 <div className="od-line od-strip"><a href="#orb/V01" onClick={()=>{filterSide("ALL");jump("V01")}}>Paper · {c.errors.records?"Unavailable":busy?"Loading":records.length+" saved"} ↗</a>
 <span>Chart {chartInterval} · Guidance {tf} · {ticket?.candidate_state??"No ticket"}</span>
 <select aria-label="Find topic" value="" onChange={e=>{jump(e.target.value);location.hash="orb/"+e.target.value}}><option value="">Find a topic · 37</option>{Object.entries(topics).map(([id,[,label]])=><option key={id} value={id}>{id} · {label}</option>)}</select></div>
 {mode!=="trading"&&Audit&&Board&&<div className="od-audit" id="od-audit">
 <div className="od-tool"><button onClick={()=>navigate("audit")}>Dashboard</button><button onClick={()=>rescan(i=>i+1)}>Reload status</button>
 {selected!=="audit"&&<button onClick={()=>jump(selected.slice(0,3))}>Show panel</button>}<button onClick={()=>setMode("trading")}>Hide development details</button></div>
 <Suspense fallback={<p>Opening audit…</p>}>{registry?selected==="audit"?<Board registry={registry} mode={mode} onNavigate={navigate}/>:<Audit key={selected+mode} registry={registry} panelId={selected} mode={mode} onNavigate={navigate}/>:<p>{loadError?"Registry unavailable. Trading warnings remain visible.":"Checking evidence…"}</p>}</Suspense>
 </div>}
 {panel("D01")}
 <div className={linked||archive?"od-three dh-market-layout":"od-three"}>{panel("D02")}{panel("D03")}<div className="od-stack">{panel("D04")}{panel("D05")}</div></div>
 {groups.slice(1).map(([name,ids],i)=><section key={name} id={name}><h2><span>0{i+2}</span>{name}</h2><div className={name==="Paper"?"od-stack":"od-grid"}>{ids.split(" ").map(panel)}</div></section>)}
 <p>Read-only research and explicitly confirmed simulations · <a href="#jarvis">Jarvis</a> · <a href="#research">Research</a> · <a href="#replay">Replay</a> · <a href="#system">System</a></p>
 </main></div>
}
