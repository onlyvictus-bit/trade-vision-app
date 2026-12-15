import {useEffect,useRef,useState} from "react";
import {api} from "../../api/client";
import {Panel,Metric} from "../primitives";

// Shared by the existing Research workspace and the local historical ORB desk.
export function TimingLab({initial="RELIANCE, SBIN, TCS, INFY"}:{initial?:string}) {
  const [timingSymbols, setTimingSymbols] = useState(initial);
  const [timingRunning, setTimingRunning] = useState(false);
  const [timingProgress, setTimingProgress] = useState("");
  const [timingResult, setTimingResult] = useState<any | null>(null);
  const [timingError, setTimingError] = useState<string | null>(null);
  const [from,startDate]=useState(""),[to,endDate]=useState("");
  const current = useRef(true);
  useEffect(()=>{current.current=true;return()=>{current.current=false}},[]);
  async function runTimingResearch() {
    setTimingRunning(true);
    setTimingError(null);
    setTimingResult(null);
    try {
      const symbols = timingSymbols.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (symbols.length === 0) throw new Error("Enter at least one symbol");
      const jobResp = await api.orbTimingSubmit({
        symbols_source: "explicit",
        symbols,
        timeframe: "5m", start_date: from || null, end_date: to || null,
      });
      const jobId = (jobResp.data as any).job_id as string;
      let job: any = null;
      for (let i = 0; i < 600; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        if (!current.current) return;
        const resp = await api.orbTimingJob(jobId);
        job = resp.data as any;
        setTimingProgress(`${job.progress_pct ?? 0}% ${job.current_symbol ?? ""}`);
        if (job.status === "completed" || job.status === "failed") break;
      }
      if (job?.status === "completed") {
        setTimingResult(job.result);
      } else {
        setTimingError("The research job did not finish. Check local data availability.");
      }
    } catch (err: any) {
      setTimingError("Research unavailable. Check the saved symbol and local history.");
    } finally {
      setTimingRunning(false);
    }
  }
  return (
    <Panel title="ORB Timing Lab (v1.97)" span="wide" badge="research only">
      <div className="toolbar">
        <input
          value={timingSymbols}
          disabled={timingRunning} onChange={(e) => {setTimingResult(null);setTimingSymbols(e.target.value)}}
          placeholder="RELIANCE, SBIN, TCS"
          aria-label="Timing symbols" style={{width:280,maxWidth:"100%"}}
        />
        <label>Research from<input type="date" disabled={timingRunning} value={from} max={to||undefined} onChange={e=>{setTimingResult(null);startDate(e.target.value)}}/></label>
        <label>Research through<input type="date" disabled={timingRunning} value={to} min={from||undefined} onChange={e=>{setTimingResult(null);endDate(e.target.value)}}/></label>
        <button onClick={runTimingResearch} disabled={timingRunning||!!(from&&to&&from>to)}>
          {timingRunning ? `Running ${timingProgress}` : "Run Timing Research"}
        </button>
        {timingResult && (
          <a href={api.orbTimingExportUrl(timingResult.run_id)}>Download CSV</a>
        )}
      </div>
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
        <small>Per-stock ORB clock-window research (09:20 / 09:30 / 09:35 / 09:40) on 5m HSTRY data. Research only. No trade authority.</small>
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
