import {useEffect, useRef, useState} from "react";
import {api} from "../../api/client";
import {Facts, pick, type Row} from "./DeskEvidence";

type Result = {label:string; fields:Row};

// This fills specific gaps in the original desk evidence.  It deliberately uses
// an explicit button, current selection, and a small allowlist of returned
// fields.  None of these research results can change paper eligibility.
function asRow(value: unknown): Row {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
}

export function UnknownConnectionsB({topic,symbol,timeframe,series,cutoff,prior}:{topic:string;symbol:string;timeframe:string;series?:Row;cutoff:number;prior?:Row}) {
  const [result,setResult]=useState<Result|null>(null);
  const [state,setState]=useState<"idle"|"loading"|"ready"|"empty"|"failed">("idle");
  const request=useRef(0);
  const controller=useRef<AbortController|null>(null);

  useEffect(()=>()=>controller.current?.abort(),[]);
  useEffect(()=>{controller.current?.abort();setResult(null);setState("idle")},[topic,symbol,timeframe]);

  const load=async()=>{
    controller.current?.abort();
    const abort=new AbortController(); controller.current=abort;
    const id=++request.current; setResult(null); setState("loading");
    const timer=setTimeout(()=>{if(request.current===id&&!abort.signal.aborted){abort.abort();setState("failed")}},20000);
    function check(row:Row){
      if((row.symbol&&row.symbol!==symbol)||(row.timeframe&&row.timeframe!==timeframe)||row.trade_allowed===true||row.order_routing_enabled===true||row.live_trading_blocked===false)throw Error("Selection or guard mismatch");
      return row;
    }
    try {
      let next:Result|null=null;
      if(topic==="C03"&&series&&prior){
        const date=new Date(cutoff/1e6-60000+330*60000).toISOString().slice(0,10);
        const bars=series.bars.filter((b:Row)=>new Date(b.timestamp_ns/1e6+330*60000).toISOString().slice(0,10)===date);
        if(!bars.length||new Date(bars[0].timestamp_ns/1e6+330*60000).toISOString().slice(11,16)!=="09:15")throw Error("Session opening unavailable");
        const {data}=await api.orbGap({series:{...series,bars,snapshot_id:null},previous_close:prior.close});
        const gap=check(asRow(data));
        if(gap.previous_close!==prior.close||gap.opening_price!==bars[0].open||gap.latest_close!==bars.at(-1).close)throw Error("Gap source mismatch");
        next={label:"Session gap · historical context only",fields:pick(gap,"symbol timeframe opening_price previous_close latest_close gap_pct gap_type gap_trap_risk blocks_trade reasons")};
      }
      if(topic==="R07") {
        const [{data:memory},{data:ood}]=await Promise.all([api.nineCandleSetupMemory(symbol,timeframe),api.nineCandleOodStatus(symbol,timeframe)]);
        const m=check(asRow(memory)),o=check(asRow(ood));
        next={label:"Memory and similarity guards",fields:{...pick(m,"symbol timeframe memory_version setup_count complete_setup_count pending_setup_count latest_setup_id"),...pick(o,"ood_flag volatility_status gate nearest_distance threshold_source")}};
      }
      if(topic==="R09") {
        const [{data:calibration},{data:guard}]=await Promise.all([api.nineCandleCalibration(symbol,timeframe),api.nineCandlePromotionGuard(symbol,timeframe)]);
        const g=check(asRow(guard)), bins=Array.isArray(calibration)?calibration:asRow(calibration).bins;
        next={label:"Calibration and promotion guard",fields:{calibration_bins:Array.isArray(bins)?bins.length:0,...pick(g,"symbol timeframe promotion_allowed paper_candidate_allowed usable_for_probability calibration_sample_count max_calibration_error block_reasons live_trading_blocked order_routing_enabled trade_allowed")}};
      }
      if(topic==="R10") {
        if(!series||series.bars.length<64)throw Error("Need 64 closed candles");
        const {data}=await api.orbKronos({symbol,timeframe,series:{...series,bars:series.bars.slice(-64)},replay_snapshot_id:series.snapshot_id,decision_time_ns:cutoff,lookback_candles:64,forecast_horizon_bars:12});
        const forecast=check(asRow(data));
        if(!forecast.research_only||forecast.input_snapshot_id!==series.snapshot_id)throw Error("Forecast identity mismatch");
        const valid=forecast.no_future_leakage&&forecast.input_validation?.passed&&forecast.sanity_check?.passed;
        next={label:valid?"Historical forecast · "+forecast.source_mode:"Forecast blocked",fields:pick(forecast,"symbol timeframe input_snapshot_id model_name model_version input_validation sanity_check research_only live_trading_blocked"+(valid?" forecast_path uncertainty":""))};
      }
      if(topic==="R11") {
        const twin=check(asRow((await api.orbTwin(symbol)).data));
        next={label:"Application comparison · independent snapshot",fields:pick(twin,"symbol run_id agreement_state agreement_score arbiter_action conflict_reasons behavior_decision behavior_risk_blocked kronos_available kronos_direction behavior_trade_allowed kronos_cannot_override_no_trade kronos_cannot_override_risk live_trading_blocked order_routing_enabled trade_allowed")};
      }
      if(topic==="R12") {
        const {data}=await api.indicatorCacheResults(symbol,timeframe,25);
        const cache=check(asRow(data));
        next={label:"Indicator cache results",fields:pick(cache,"symbol timeframe result_count failed_count cache_version closed_candle_only future_bar_blocked no_future_leakage used_for_probability live_trading_blocked order_routing_enabled trade_allowed")};
      }
      if(topic==="V04") {
        const {data}=await api.behaviorGoldenFixtures();
        const fixtures=data as Row[];
        const receipt=fixtures.length?asRow((await api.behaviorGoldenVerify(fixtures[0].fixture_id)).data):undefined;
        if(receipt&&receipt.fixture?.fixture_id!==fixtures[0].fixture_id)throw Error("Fixture mismatch");
        next={label:"Golden scenarios · first fixture checked",fields:{fixtures:fixtures.map(f=>pick(f,"fixture_id symbol scenario_id seed expected_event_count")),first_verification:receipt&&pick(receipt,"actual_event_count deterministic passed actual_chain_hash issues")}};
      }
      if(topic==="V08") {
        const manifest=(await api.orbCapabilityManifest()).data;
        const capabilities=Array.isArray(manifest.capabilities)?manifest.capabilities:[];
        next={label:"Behavior capability manifest",fields:{capability_count:capabilities.length,capabilities:capabilities.map(asRow).map(row=>pick(row,"name status ui_module backend_services required_data_contracts promotion_gates"))}};
      }
      if(id!==request.current || abort.signal.aborted) return;
      if(!next) {setState("idle");return;}
      setResult(next);setState(Object.values(next.fields).some(value=>value!==null&&value!==undefined)?"ready":"empty");
    } catch {
      if(id===request.current&&!abort.signal.aborted) setState("failed");
    }finally{clearTimeout(timer)}
  };

  if(topic==="C03"&&(!prior||!series))return <p>Gap requires a complete previous session and a matching decision.</p>;
  if(topic==="R10"&&(!series||series.bars.length<64))return <p>Load at least 64 closed guidance candles for the forecast.</p>;
  if(!["C03","R07","R09","R10","R11","R12","V04","V08"].includes(topic)) return null;
  return <div className="od-extra-evidence">
    <button disabled={state==="loading"} onClick={()=>void load()}>{state==="loading"?"Loading…":result?"Refresh connected evidence":"Load connected evidence"}</button>
    {result&&<><p>{result.label} · research evidence only</p><Facts items={result.fields}/></>}
    {state==="empty"&&<p role="status">No matching result returned for this selection.</p>}
    {state==="failed"&&<p role="alert">Connected evidence unavailable. Retry. Paper eligibility did not change.</p>}
  </div>;
}
