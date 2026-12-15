import {useEffect, useState} from "react";
import {api} from "../../api/client";

// Only fields selected for this screen are displayed. Do not render API envelopes,
// local paths, credentials or user notes in the evidence inspector.
export type Row = Record<string, any>;
export const timeIST = (ns: number) => new Date(ns / 1e6).toLocaleString("en-GB", {timeZone:"Asia/Kolkata", dateStyle:"medium",timeStyle:"short"}) + " IST";
export const value = (v:unknown):string => v == null || v === "" ? "Unavailable" :
  typeof v === "boolean" ? (v ? "Yes" : "No") : String(v).replace(/[A-Z]:[\\/][^\n]+/gi,"[local path]");
export function Facts({items}:{items:Row}) {
  return <dl className="od-facts">{Object.entries(items).map(([k,v])=><div key={k}><dt>{k.replaceAll("_"," ")}</dt>
    <dd>{v && typeof v==="object" ? Array.isArray(v) ? v.length ? v.map((item,i)=><div key={i}>{typeof item==="object" && item ? <Facts items={item}/> : value(item)}</div>) : "None returned" : <Facts items={v}/> : value(v)}</dd></div>)}</dl>
}
export function pick(data:Row|undefined|null,fields:string) {
  return Object.fromEntries(fields.split(" ").map(k=>[k,data?.[k]]))
}
export function Lines({list}:{list?:string[]}) {
  return list?.length ? <ul>{list.map((s,i)=><li key={i}>{value(s)}</li>)}</ul> : <p>No items returned.</p>
}
const readers = (symbol:string,tf:string):Record<string,[string,()=>Promise<{data:unknown}>,string]> => ({
 D06:["Practice portfolio · application-wide",api.portfolio,"gross_exposure_pct sector_concentration_pct correlation_cluster_risk drawdown_governor live_positions_enabled"],
 D07:["Practice account · independent of this proposal",api.risk,"hypothetical_exposure max_drawdown_simulated var95 concentration_risk kill_switch_distance disclaimer"],
 C05:["9C hypotheses · separate from this snapshot",()=>api.nineCandleHypotheses(symbol,tf),"symbol timeframe market_state primary_hypothesis hypotheses calculation_warnings"],
 C06:["Platform market model · separate snapshot",api.marketDna,"status price_score volatility_score options_score breadth_score event_score flow_score"],
 micro:["Practice microstructure · separate snapshot",api.microstructure,"order_book_imbalance sweep_events absorption_events spoofing_warnings hidden_liquidity_suspicion status"],
 R07:["Historical paths · separate research query",()=>api.nineCandlePathAnalogs(symbol,tf),"symbol timeframe history_source history_bar_count total_matches winner_like_matches failure_like_matches top_matches"],
 R09:["Calibration · research only",()=>api.nineCandleCalibration(symbol,tf),"calibration_rows"],
 R10:["Runtime availability only · forecasts excluded",api.kronosStatus,"service_status mode selected_model research_only notes"],
 R11:["Application comparison · independent of the selected chart",api.twinCurrent,"symbol agreement_state arbiter_action conflict_reasons kronos_available trade_allowed"],
 R12:["Indicator cache · separate snapshot",()=>api.indicatorCacheStatus(symbol,tf),"symbol timeframe cache_status stored_count verified_count failed_count cache_size_bytes closed_candle_only source_snapshot_id source_snapshot_hash future_bar_blocked"],
 V02:["Practice replay · independent session",api.replay,"session_id scenario_id state seed current_timestamp_ns"],
 V04:["Practice replay archive",api.replayArchive,"sessions"],
 V05:["Local vault status only · no secret displayed",api.aiCredentialStatus,"vault_locked vault_file_exists secret_key_configured live_trading_blocked"],
 V07:["Knowledge graph summary",api.graph,"node_count edge_count generated_at"],
 V08:["System capabilities",api.features,"capabilities"],
 obs:["Application telemetry",api.observability,"status request_count error_count p95_latency_ms"],
 V09:["Application audit chain",api.auditIntegrity,"chain_valid event_count hashed_event_count checked_at first_event_time last_event_time algorithm head_hash issues"],
 V10:["Application pipeline",api.pipeline,"steps mode fast_path_enabled live_order_routing_enabled"],
});
export function Evidence({id,symbol,tf}:{id:string,symbol:string,tf:string}) {
 const [result,set]=useState<Row|null>(null), [state,status]=useState("idle"), [attempt,retry]=useState(0);
 const [label,read,keys]=readers(symbol,tf)[id];
 useEffect(()=>{
  if(!attempt)return;
  let active=true; status("loading"); set(null);
  const timeout=setTimeout(()=>{active=false;status("timed out")},15000);
  read().then(({data})=>{
   if(!active)return;
   const d=data as Row;
   const fields=id==="R09"?{calibration_bins:Array.isArray(d)?d:d.bins}:Array.isArray(d)?{[keys]:d.length}:pick(d,keys);
   if(id==="V04"&&Array.isArray(d))fields.archive=d.map(r=>pick(r,"session_id scenario_id seed state created_at event_count"));
   if(id==="V05"&&!Array.isArray(d)){fields.gemini_slots=d.gemini?.configured_slots;fields.grok_configured=d.grok?.configured}
   if(id==="V07"&&!Array.isArray(d)){fields.summary=d.summary;fields.nodes=d.nodes?.map((r:Row)=>pick(r,"id label type"));fields.edges=d.edges?.map((r:Row)=>pick(r,"from to label"));fields.node_count=d.nodes?.length??fields.node_count;fields.edge_count=d.edges?.length??fields.edge_count}
   if(id==="V05"){fields.providers=["Gemini","Grok"]}
   if(id==="C05"&&!Array.isArray(d)&&Array.isArray(d.hypotheses)){
     fields.long_theses=d.hypotheses.filter((h:Row)=>h.direction==="LONG").map((h:Row)=>h.thesis_text);
     fields.short_theses=d.hypotheses.filter((h:Row)=>h.direction==="SHORT").map((h:Row)=>h.thesis_text);
   }
   set(fields);status(Object.values(fields).some(v=>v!=null)?"ready":"empty");
  }).catch(()=>{if(active)status("failed")}).finally(()=>clearTimeout(timeout));
  return ()=>{active=false;clearTimeout(timeout)};
 },[attempt,id,symbol,tf]);
 return <><p>{label}</p><button disabled={state==="loading"} onClick={()=>retry(a=>a+1)}>{state==="loading"?"Checking…":attempt?"Refresh evidence":"Load evidence"}</button>
 {state==="ready"&&result?<Facts items={result}/>:state!=="idle"&&state!=="loading"?<p role="alert">Evidence {state}. No decision can be inferred.</p>:null}</>
}

export function Reliability({book,symbol,tf}:{book:string,symbol:string,tf:string}){
 const [result,set]=useState<Row|null>(null),[loading,state]=useState("");
 return <><button disabled={loading==="Loading…"} onClick={async()=>{
  state("Loading…");set(null);
  try{const {data}=await api.paperGuidanceOrbReliability(book,symbol,tf);
    if(data.playbook_id!==book||data.symbol!==symbol||data.timeframe!==tf)throw Error();
    set(pick(data,"completed_sample_count minimum_sample_count minimum_sample_pass reliability_state average_net_r reason can_boost_guidance"));state("");
  }catch{state("Reliability unavailable. Retry.")}}}>Check completed outcomes</button> {loading}{result&&<Facts items={result}/>}</>
}

export function Runs(){
 const [runs,set]=useState<Row[]>([]),[status,show]=useState(""),[attempt,refresh]=useState(0);
 useEffect(()=>{let active=true;show("Loading saved runs…");set([]);
 api.orbTimingRuns(25).then(({data})=>{if(active){set(data);show(data.length?"":"No saved research runs returned.")}}).catch(()=>{if(active)show("Saved research unavailable. Retry.")});
 return ()=>{active=false}},[attempt]);
 return <><p>All instruments · latest 25 saved research runs</p><button onClick={()=>refresh(v=>v+1)}>Refresh runs</button> {status}
 {runs.map(row=><details key={row.run_id}><summary>{row.run_id} · {row.timeframe}</summary>
 <Facts items={pick(row,"symbols_requested symbols_completed symbols_failed clock_windows leaderboard")}/>
 {typeof row.run_id==="string"&&<a href={api.orbTimingExportUrl(row.run_id)} download>Export CSV</a>}</details>)}</>
}

const nodes = [
 ["TrendForge","D02","No signed shortlist loaded."],["Derivatives","C04","No contract-matched chain."],["Calendar","C04","No verified event snapshot."],
 ["Signal engine","D03","Classic opening range · research."],["Timing lab / proof","R05","Requires a matching frozen playbook."],
 ["AFRE / D6","D04","Adaptive permission is excluded. Display uses paper guidance."],["Paper outcomes","V01","Explicit human approval and a later observation."]
];
export function DependencyGraph(){
 const [active,set]=useState(3);
 return <section id="system-graph" aria-label="System dependency graph"><h3>System dependency graph</h3>
 <p>Design dependencies · select a node to inspect it. Arrows show the intended flow, not service health.</p>
 <div className="od-graph">{[[0,1,2],[3,4],[5],[6]].map((group,i)=><div key={i}>{group.map(n=><button key={n} aria-pressed={active===n} onClick={()=>set(n)}>{nodes[n][0]}</button>)}</div>)}</div>
 <p>{nodes[active][2]} <a href={"#orb/"+nodes[active][1]}>Inspect {nodes[active][0]} →</a></p></section>
}
