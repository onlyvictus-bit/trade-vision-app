import {useEffect,useRef,useState} from "react";
import {api} from "../../api/client";
import {Panel,Metric} from "../primitives";
import type {OrbImportResult} from "./contracts";
import {SeededReplaySpeed} from "./SeededReplaySpeed";

import {Facts} from "./DeskEvidence";

function researchDeadline<T>(work:Promise<T>){
 let timer:ReturnType<typeof setTimeout>;
 return Promise.race([work,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("Request timed out. Check job status before retrying.")),30000)})]).finally(()=>clearTimeout(timer));
}
type ResearchRow = Record<string, any>;

function DiscoveryFacts({result}:{result:ResearchRow}) {
  const best=result.best_composite as ResearchRow|undefined;
  return <div className="capability-table compact">
    <div><b>{result.symbol} · {result.timeframe}</b><span>{result.combination_count} combinations</span><small>{result.combination_cap_applied?"Combination cap applied":"Full requested set"} · costs applied {String(result.costs_applied)}</small></div>
    {best&&<div><b>Best composite</b><span>{best.strategy_family} · {best.combo_id}</span><small>score {Number(best.composite_score).toFixed(2)} · net R {Number(best.net_r).toFixed(2)} · trades {best.trade_count}</small></div>}
    <div><b>Minimum trade count passed</b><span>{result.ranked_combinations?.filter((row:ResearchRow)=>row.minimum_trades_pass).length??0}</span><small>Research result only. Playbook promotion remains unavailable here.</small></div>
    <details><summary>Ranked combinations and trades</summary>{result.ranked_combinations.map((row:ResearchRow)=><details key={row.combo_id}><summary>{row.combo_id} · {row.trade_count} trades</summary><Facts items={row}/><Facts items={{trades:result.trades.filter((t:ResearchRow)=>t.combo_id===row.combo_id)}}/></details>)}</details>
  </div>;
}

/** Uses the existing v1.90 discovery job and v1.91 proof route against the loaded, identity-checked candles. */
export function DiscoveryProofLab({source}:{source:OrbImportResult|null}) {
  const [job,setJob]=useState<ResearchRow|null>(null),[proof,setProof]=useState<ResearchRow|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const requestRef=useRef(0);
  const discoveryRequest=source?.safe_for_research===true&&source.payload_hash&&source.symbol===source.series.symbol&&source.timeframe===source.series.timeframe&&source.series.bars.length>0?{series:source.series,strategy_families:["orb_breakout","orr_reversal","hybrid_orb"],orb_bar_counts:[3,6],clock_windows:[],reward_risk_grid:[1,2,3],volume_confirmation_grid:[false,true],maximum_combinations:250,minimum_trades:5}:null;
  const sourceIdentity=source?`${source.payload_hash??source.series.snapshot_id??"unsaved"}|${source.series.symbol}|${source.series.timeframe}|${source.series.bars.length}`:"";
  const storedJobKey="tradevision:orb-discovery-job";
  function validJob(next:ResearchRow){
    const result=next.result as ResearchRow|undefined;
    return !!next.job_id&&!!next.request_hash&&next.research_only===true&&next.trade_allowed===false&&next.live_trading_blocked===true&&next.order_routing_enabled===false&&["queued","running","completed","failed"].includes(next.status)&&
      (next.status==="completed"?!!result&&!next.error&&!result.order_routing_enabled&&result.no_future_leakage===true&&Array.isArray(result.trades)&&Array.isArray(result.ranked_combinations)&&result.request_hash===next.request_hash&&result.symbol===source?.series.symbol&&result.timeframe===source?.series.timeframe&&result.research_only===true&&result.trade_allowed===false&&result.live_trading_blocked===true:!result);
  }
  function saveJob(next:ResearchRow){
    try{localStorage.setItem(storedJobKey,JSON.stringify({job_id:next.job_id,request_hash:next.request_hash,source_identity:sourceIdentity}))}catch{/* Storage is only a recovery aid. */}
  }
  useEffect(()=>{
    const request=++requestRef.current;setBusy(false);setJob(null);setProof(null);setMessage("");
    if(!sourceIdentity||!discoveryRequest)return;
    try{
      const stored=JSON.parse(localStorage.getItem(storedJobKey)??"null");
      if(!stored||stored.source_identity!==sourceIdentity||typeof stored.job_id!=="string")return;
      setMessage("Recovering saved discovery job…");
      void researchDeadline(api.orbDiscoveryJob(stored.job_id)).then(response=>{
        const recovered=response.data as ResearchRow;
        if(request!==requestRef.current)return;
        if(recovered.job_id!==stored.job_id||recovered.request_hash!==stored.request_hash||!validJob(recovered))throw Error("Mismatched saved discovery job");
        setJob(recovered);setMessage(`Recovered ${recovered.status} discovery job.`);
      }).catch(()=>{if(request===requestRef.current)setMessage("Saved discovery job is unavailable. Submit a new discovery only after checking the source.")});
    }catch{/* Ignore an unreadable local recovery marker. */}
    return ()=>{requestRef.current++};
  },[sourceIdentity]);
  async function discover(){
    if(!discoveryRequest){setMessage("Load matching saved candles or CSV before discovery.");return}
    const request=++requestRef.current;setBusy(true);setProof(null);setMessage("Submitting discovery job…");
    try {
      const queued=await researchDeadline(api.orbDiscover(discoveryRequest));if(request!==requestRef.current)return;let next=queued.data as ResearchRow;
      if(!next.job_id||!validJob(next))throw new Error("Discovery response does not match the loaded source.");
      setJob(next);
      saveJob(next);
      for(let poll=0;poll<60&&next.status!=="completed"&&next.status!=="failed";poll++){
        await new Promise(resolve=>setTimeout(resolve,500));
        const response=await researchDeadline(api.orbDiscoveryJob(String(next.job_id)));
        next=response.data as ResearchRow;
        if(request!==requestRef.current)return;
        if(next.request_hash!==(queued.data as ResearchRow).request_hash||String(next.job_id)!==String(queued.data && (queued.data as ResearchRow).job_id)||!validJob(next))throw new Error("Discovery status does not match the submitted job or source.");
        setJob(next);setMessage(`${next.status} · ${next.progress_pct??0}%`);
      }
      if(request!==requestRef.current)return;
      if(next.status==="completed")setMessage("Discovery completed. Inspect ranking or run proof.");
      else if(next.status==="failed")setMessage(`Discovery failed: ${next.error??"No server reason returned."}`);
      else setMessage("Discovery is still running. Use Refresh discovery status. Do not submit again until the job finishes.");
    }catch(error:any){if(request===requestRef.current)setMessage(`Discovery request failed: ${error?.message??"Unknown error"}. If no job ID was returned, server recovery is unavailable and a later submission may repeat work.`)}finally{if(request===requestRef.current)setBusy(false)}
  }
  async function refreshDiscovery(){
    if(!job?.job_id)return;
    const request=++requestRef.current;setBusy(true);setMessage("Checking saved discovery job…");
    try{
      const response=await researchDeadline(api.orbDiscoveryJob(String(job.job_id)));
      if(request!==requestRef.current)return;
      const next=response.data as ResearchRow;
      if(next.request_hash!==job.request_hash||String(next.job_id)!==String(job.job_id)||!validJob(next))throw new Error("Discovery status does not match the loaded source.");
      setJob(next);setMessage(next.status==="failed"?`Discovery failed: ${next.error??"No server reason returned."}`:`${next.status} · ${next.progress_pct??0}%`);
    }catch(error:any){if(request===requestRef.current)setMessage(`Discovery status failed: ${error?.message??"Unknown error"}`)}finally{if(request===requestRef.current)setBusy(false)}
  }
  async function prove(){
    if(!discoveryRequest){setMessage("Load matching source candles before proof.");return}
    const request=++requestRef.current;setBusy(true);setProof(null);setMessage("Checking train, holdout and walk-forward proof…");
    try{
      const response=await researchDeadline(api.orbProve({discovery_request:discoveryRequest,top_k:20,holdout_fraction:0.25,walk_forward_folds:4}));
      if(request!==requestRef.current)return;
      const report=response.data as ResearchRow;
      if(!report.proof_id||!report.proof_hash||!Array.isArray(report.combo_proofs)||report.no_future_leakage!==true||report.order_routing_enabled!==false||report.symbol!==source?.series.symbol||report.timeframe!==source?.series.timeframe||report.trade_allowed!==false||report.research_only!==true||report.live_trading_blocked!==true)throw new Error("Proof identity or safety contract did not match.");
      setProof(report);setMessage("Proof completed. Eligibility is evidence only and does not promote a playbook.");
    }catch(error:any){if(request===requestRef.current)setMessage(`Proof request failed: ${error?.message??"Unknown error"}`)}finally{if(request===requestRef.current)setBusy(false)}
  }
  return <Panel title="ORB Discovery and Proof" span="wide" badge="research only">
    <div className="toolbar"><button disabled={busy||!discoveryRequest||job?.status==="queued"||job?.status==="running"} onClick={()=>void discover()}>{busy?"Working…":"Discover strategies"}</button><button disabled={busy||!discoveryRequest} onClick={()=>void prove()}>Verify proof</button><button disabled={busy||!job?.job_id} onClick={()=>void refreshDiscovery()}>Refresh discovery status</button><span>{source?`${source.series.symbol} · ${source.series.bars.length} source bars`:"Source candles required"}</span></div>
    {message&&<p role="status">{message}</p>}
    {job&&<><small>Job {String(job.job_id)} · {String(job.status)} · {String(job.progress_pct)}%</small>{job.result&&<DiscoveryFacts result={job.result as ResearchRow}/>}</>}
    {proof&&<div className="capability-table compact"><div><b>Proof {String(proof.proof_id)}</b><span>{proof.eligible_combo_ids?.length??0} promotion-eligible combinations</span><small>Train dates {proof.train_dates?.length??0} · holdout dates {proof.holdout_dates?.length??0} · deterministic {String(proof.deterministic)}</small></div></div>}
    {proof&&<details><summary>Proof gates and walk-forward folds</summary><Facts items={{proof_hash:proof.proof_hash,thresholds:proof.thresholds_used,selection:proof.selection_scope,fold_scheme:proof.fold_scheme}}/>{proof.combo_proofs.map((r:ResearchRow)=><details key={r.combo_id}><summary>{r.combo_id} · {r.promotion_eligible?"Passed research gates":"Blocked"}</summary><Facts items={r}/></details>)}</details>}
    <small>Uses the loaded historical snapshot only. Changed source data clears this view. Failed, missing or late results never update a newer source selection.</small>
  </Panel>;
}

// Shared by the existing Research workspace and the local historical ORB desk.
export function TimingLab({initial="RELIANCE, SBIN, TCS, INFY"}:{initial?:string}) {
  const [timingSymbols, setTimingSymbols] = useState(initial);
  const [timingRunning, setTimingRunning] = useState(false);
  const [timingProgress, setTimingProgress] = useState("");
  const [timingResult, setTimingResult] = useState<any | null>(null);
  const [timingError, setTimingError] = useState<string | null>(null);
  const [savedRuns,setSavedRuns]=useState<any[]>([]);
  const [interval,chooseInterval]=useState("5m"),[windows,chooseWindows]=useState([5,15,20,25]);
  const [selectedRun,setSelectedRun]=useState("");
  const [from,startDate]=useState(""),[to,endDate]=useState("");
  const current = useRef(true);
  const requestRef=useRef(0),savedRunsRef=useRef(0);
  useEffect(()=>{current.current=true;return()=>{current.current=false;requestRef.current++;savedRunsRef.current++}},[]);
  function timed<T>(request:Promise<T>,label:string):Promise<T>{
    let timer:ReturnType<typeof setTimeout>|undefined;
    return Promise.race([request,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} timed out.`)),15000)})]).finally(()=>{if(timer)clearTimeout(timer)});
  }
  async function loadSavedRuns() {
    const request=++savedRunsRef.current;
    try {
      const response=await timed(api.orbTimingRuns(20),"Saved research lookup");
      if(current.current&&request===savedRunsRef.current)setSavedRuns(response.data as any[]);
    } catch {
      if(current.current&&request===savedRunsRef.current)setTimingError("Saved research runs are unavailable. Run a new research job or retry.");
    }
  }
  useEffect(()=>{void loadSavedRuns()},[]);
  async function inspectSavedRun(runId:string) {
    if(!runId){setTimingResult(null);setTimingError(null);return}
    const request=++requestRef.current;
    setTimingError(null);setTimingRunning(true);setTimingResult(null);
    try {
      const response=await timed(api.orbTimingRun(runId),"Saved run lookup");
      if(!current.current||request!==requestRef.current)return;
      const result=response.data as any;
      if(!Array.isArray(result.rows)||result.order_routing_enabled!==false||result.run_id!==runId||result.trade_allowed!==false||result.research_only!==true||result.live_trading_blocked!==true)throw new Error("Saved run identity or safety contract failed.");
      setTimingResult(result);
    } catch (err:any) {
      if(current.current&&request===requestRef.current)setTimingError(`Saved run unavailable: ${err?.message??"unknown error"}`);
    } finally {if(current.current&&request===requestRef.current)setTimingRunning(false)}
  }
  async function runTimingResearch() {
    const request=++requestRef.current;
    setSelectedRun("");setTimingProgress("");setTimingRunning(true);
    setTimingError(null);
    setTimingResult(null);
    try {
      const symbols = timingSymbols.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (symbols.length === 0) throw new Error("Enter at least one symbol");
      const jobResp = await timed(api.orbTimingSubmit({
        symbols_source: "explicit",
        symbols,
        timeframe: interval, clock_windows:windows.map(minutes=>["09:15","09:"+String(minutes+15).padStart(2,"0")]), start_date: from || null, end_date: to || null,
      }),"Timing research submission");
      const jobId = (jobResp.data as any).job_id as string;
      let job: any = null;
      for (let i = 0; i < 600; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        if (!current.current||request!==requestRef.current) return;
        const resp = await timed(api.orbTimingJob(jobId),"Timing research status");
        job = resp.data as any;
        if(job.job_id!==jobId)throw Error("Timing job identity mismatch.");
        if (!current.current||request!==requestRef.current) return;
        setTimingProgress(`${job.progress_pct ?? 0}% ${job.current_symbol ?? ""}`);
        if (job.status === "completed" || job.status === "failed") break;
      }
      if (!current.current||request!==requestRef.current) return;
      if (job?.status === "completed") {
        if(!job.result?.run_id||job.result.trade_allowed!==false||job.result.research_only!==true||job.result.live_trading_blocked!==true||job.result.order_routing_enabled!==false)throw Error("Invalid timing result.");
        setTimingResult(job.result);
        void loadSavedRuns();
      } else {
        setTimingError("The research job did not finish. Check local data availability.");
      }
    } catch (err: any) {
      if(current.current&&request===requestRef.current)setTimingError(`Research unavailable: ${err?.message??"Check saved symbols and local history."}`);
    } finally {
      if(current.current&&request===requestRef.current)setTimingRunning(false);
    }
  }
  return (
    <Panel title="ORB Timing Lab (v1.97)" span="wide" badge="research only">
      <div className="toolbar">
        <input
          value={timingSymbols}
          disabled={timingRunning} onChange={(e) => {setSelectedRun("");setTimingResult(null);setTimingSymbols(e.target.value)}}
          placeholder="RELIANCE, SBIN, TCS"
          aria-label="Timing symbols" style={{width:280,maxWidth:"100%"}}
        />
        <label>Research from<input type="date" disabled={timingRunning} value={from} max={to||undefined} onChange={e=>{setSelectedRun("");setTimingResult(null);startDate(e.target.value)}}/></label>
        <label>Research through<input type="date" disabled={timingRunning} value={to} min={from||undefined} onChange={e=>{setSelectedRun("");setTimingResult(null);endDate(e.target.value)}}/></label>
        <label>Evaluation candles<select disabled={timingRunning} value={interval} onChange={e=>{chooseInterval(e.target.value);setTimingResult(null);setSelectedRun("")}}>{["1m","3m","5m","15m","30m"].map(t=><option key={t}>{t}</option>)}</select></label>
        <fieldset disabled={timingRunning}><legend>Opening ranges from 09:15 IST · select at least two</legend>{[5,10,15,20,25,30].map(m=><label key={m}><input type="checkbox" checked={windows.includes(m)} onChange={e=>{chooseWindows(e.target.checked?[...windows,m].sort((a,b)=>a-b):windows.filter(w=>w!==m));setTimingResult(null);setSelectedRun("")}}/>{m} min</label>)}</fieldset>
        <button onClick={runTimingResearch} disabled={timingRunning||windows.length<2||!!(from&&to&&from>to)}>
          {timingRunning ? `Running ${timingProgress}` : "Run Timing Research"}
        </button>
        {!timingResult&&<button disabled title="Select a saved result or finish research">Download CSV</button>}
        {timingResult && (
          <a href={api.orbTimingExportUrl(timingResult.run_id)}>Download CSV</a>
        )}
        <label>Saved run<select aria-label="Saved Timing Lab run" disabled={timingRunning} value={selectedRun} onChange={e=>{setSelectedRun(e.target.value);void inspectSavedRun(e.target.value)}}><option value="">Select saved run</option>{savedRuns.map(run=><option key={run.run_id} value={run.run_id}>{run.run_id} · {run.timeframe} · {run.symbols_completed?.length??0} symbols</option>)}</select></label>
        <button disabled={timingRunning} onClick={()=>void loadSavedRuns()}>Refresh saved runs</button>{selectedRun&&timingError&&<button disabled={timingRunning} onClick={()=>void inspectSavedRun(selectedRun)}>Retry saved run</button>}
      </div>
      {timingResult&&<details><summary>Saved result {timingResult.run_id} · {timingResult.rows?.length} rows</summary><Facts items={{evaluation:timingResult.timeframe,clock_windows:timingResult.clock_windows,failed_symbols:Object.keys(timingResult.symbols_failed??{}),rows:timingResult.rows}}/></details>}
      {timingError && <small style={{ color: "#ff6b6b" }}>{timingError}</small>}
      {timingResult && (
        <div className="capability-table compact">
          {timingResult.leaderboard?.map((entry: any) => (
            <div key={entry.symbol}>
              <b>{entry.symbol}</b>
              <span>
                {entry.verdict === "OK"
                  ? `BEST ${entry.best_window_composite?.[0]}-${entry.best_window_composite?.[1]}`
                  : entry.verdict}
              </span>
              <small>
                score {(entry.top_composite_score ?? 0).toFixed(2)} · spread {(entry.composite_spread ?? 0).toFixed(2)} · days {entry.session_days ?? 0}
              </small>
            </div>
          ))}
        </div>
      )}
      {timingResult && (
        <small>
          Window wins · {JSON.stringify(timingResult.universe_window_win_counts ?? {})} · Research only. No trade authority. Default windows: 09:20 / 09:30 / 09:35 / 09:40.
        </small>
      )}
      {!timingResult && !timingError && (
        <small>Per-stock ORB clock-window research (09:20 / 09:30 / 09:35 / 09:40) on saved HSTRY data. Research only. No trade authority.</small>
      )}
      {timingResult && Object.keys(timingResult.symbols_failed??{}).length>0 && <p role="alert">No result for {Object.keys(timingResult.symbols_failed).join(", ")}. Check local history.</p>}
    </Panel>
  );
}

export function ReplayControls({initial}:{initial?:any}){
  const [busy,working]=useState(false),[failure,failed]=useState(false);
  async function invoke(action:()=>Promise<void>){
    working(true);failed(false);
    try{await action()}catch{failed(true)}finally{working(false)}
  }
  const [seed, setSeed] = useState(42);
  const [session, setSession] = useState<any>(initial);
  const replay = session ?? initial;
  const firstEventTime = replay?.events?.[0]?.virtual_timestamp_ns ?? replay?.current_timestamp_ns ?? 0;
  const lastEventTime = replay?.events?.[replay.events.length - 1]?.virtual_timestamp_ns ?? replay?.current_timestamp_ns ?? 0;
  async function start() {
    const response = await api.startReplay(seed);
    setSession(response.data);
  }
  async function play() {
    if (!replay?.session_id) return;
    const response = await api.playReplay(replay.session_id);
    setSession(response.data);
  }
  async function pause() {
    if (!replay?.session_id) return;
    const response = await api.pauseReplay(replay.session_id);
    setSession(response.data);
  }
  async function step(steps = 1) {
    if (!replay?.session_id) return;
    const response = await api.stepReplay(replay.session_id, steps);
    setSession(response.data);
  }
  async function seek(timestamp: number) {
    if (!replay?.session_id) return;
    const response = await api.seekReplay(replay.session_id, timestamp);
    setSession(response.data);
  }
  return (
    <Panel title="Deterministic Replay" span="wide" badge={replay?.state ?? "No session"}>
      <div className="toolbar">
        {failure&&<p role="alert">Replay failed. Retry the last action.</p>}
        <input aria-label="Replay seed" type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
        <button disabled={busy} onClick={()=>void invoke(start)}>Start Seeded Replay</button>
        <button disabled={busy || !replay?.session_id} onClick={()=>void invoke(play)}>Play</button>
        <button disabled={busy || !replay?.session_id} onClick={()=>void invoke(pause)}>Pause</button>
        <button disabled={busy || !replay?.session_id} onClick={()=>void invoke(() => step(1))}>Step 1</button>
        <button disabled={busy || !replay?.session_id} onClick={()=>void invoke(() => step(5))}>Step 5</button>
        <button disabled={busy || !replay?.session_id} onClick={()=>void invoke(() => seek(firstEventTime))}>Seek Start</button>
        <button disabled={busy || !replay?.session_id} onClick={()=>void invoke(() => seek(lastEventTime))}>Seek End</button>
        <span>Session: {replay?.session_id}</span>
      </div>
      <SeededReplaySpeed session={replay} onChange={setSession}/>
      <div className="replay-strip">
        <Metric label="Seed" value={String(replay?.seed ?? seed)} />
        <Metric label="State" value={replay?.state ?? "pending"} />
        <Metric label="Current ns" value={String(replay?.current_timestamp_ns ?? "—")} />
        <Metric label="Events" value={String(replay?.events?.length ?? 0)} />
      </div>
      <div className="event-list">
        {replay?.events.map((event: any) => <div className="event" key={event.event_id}><b>#{event.sequence_number}</b><span>{event.symbol}</span><span>{String(event.payload.price)}</span><small>{event.watermark?.slice(0, 12)}</small></div>)}
      </div>
    </Panel>
  );
}
