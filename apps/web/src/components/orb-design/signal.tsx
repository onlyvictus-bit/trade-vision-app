import type { Candidate } from "./lib/types";
import { useWorkbench } from "./primitives";
import { Checklist } from "./checklist";

// Short labels for this fixed set of demo snapshots. Original guidance remains
// visible in every disclosure. No market inference or change to D6 guidance.
const labels: Record<string, [string,string,string,string,string,string,string,string]> = {
  alphamot: ["1031.80 unconfirmed", "10:25 · 5m close", "> 1031.80 · RVOL ≥ 1.2×", "5m close < 1016.80", "11:30", "Retest held", "Options stale · 10:14", "H1 · 1031.80"],
  betastl: ["No primary blocker", "2 more 5m closes", "Both above 501.60", "5m close < 495.10", "12:00", "501.60 reclaimed", "Feeds fresh", "PDC · 512.00"],
  gammapharm: ["Prior close conflict", "Check source health", "Verify session identity", "Unknown", "15:30", "Volume · 2.3×", "Data blocked", "Prior data missing"],
  deltacem: ["Results · 14:00", "Recheck after results", "New snapshot required", "5m close < 3914.40", "After results", "Retest held", "Feeds fresh", "Results · 14:00"],
  epsilonfmg: ["No close above 159.60", "5m close > 159.60", "Then check retest", "5m close < 157.40", "10:30", "Range locked", "Volume missing", "No confirmation"],
  crudeoil: ["Settlement ≠ close", "Check exchange file", "Then check 5m close", "5m close < 6408", "13:00", "Overnight support", "Reference conflict", "6412 vs 6438"],
  synvolt: ["Proof incomplete", "Check timing study", "96 / 240 sessions", "5m close < 221.00", "13:30", "Retest held", "Feeds fresh", "No playbook"],
};
const paths = {
  watch:"M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  wait:"M9 8v8m6-8v8M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  stop:"M8 2h8l6 6v8l-6 6H8l-6-6V8ZM12 7v6m0 3v.5",
  clock:"M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  fail:"M12 3 3 20h18ZM12 9v4m0 3v.3",
  ok:"m5 12 4 4L19 6",
  data:"M4 18v-4m5 4V9m5 9V5m5 13V2",
  oppose:"M4 7h16m-8 4v10m-4-6 4-4 4 4",
};
function Mark({name}:{name:keyof typeof paths}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export function Signal({c}:{c:Candidate}) {
  const d=c.d6;
  const [block,next,condition,invalid,expiry]=labels[c.id];
  const {jump}=useWorkbench();
  const refs:Record<string,[string,string]> = {
    alphamot:["chart","Inspect chart"], betastl:["chart","Inspect chart"],
    gammapharm:["source-health-lineage","Source health"], deltacem:["events-derivatives-intelligence","Event details"],
    epsilonfmg:["chart","Inspect chart"], crudeoil:["instrument-contract-session-identity","Contract identity"],
    synvolt:["timing","Timing research"]
  };
  const [target,caption]=refs[c.id];
  const watch=d.band==="WATCH";
  return <div className="signal" aria-label="Decision summary" aria-live="polite">
    <div className={watch?"band watch":"band wait"}>
      <Mark name={watch?"watch":"wait"}/>
      <div><small>D6 · DEMO</small><strong>{d.band}</strong></div>
    </div>
    <details className={d.dominantBlocker?"blocked":"clear"}>
      <summary><Mark name={d.dominantBlocker?"stop":"ok"}/><span><small>Main blocker</small><strong>{block}</strong></span><i className="fold-icon"/></summary>
      <p>{d.dominantBlocker ?? "No dominant blocker. The remaining observations are still pending."}<a href={"#"+target} onClick={e=>{e.preventDefault();jump(target)}}>{caption} ↗</a></p>
    </details>
    <details className="next">
      <summary><Mark name="clock"/><span><small>Next check</small><strong>{next}</strong><em>{condition}</em></span><i className="fold-icon"/></summary>
      <p>{d.nextObservation}</p>
    </details>
    <details className="invalid">
      <summary><Mark name="fail"/><span><small>Invalid if</small><strong>{invalid}</strong><em>Expiry · {expiry}</em></span><i className="fold-icon"/></summary>
      <p>{d.invalidation} {d.expiry}</p>
    </details>
  </div>
}
export function Evidence({c}:{c:Candidate}) {
  const d=c.d6;
  const [,,,,,support,health,opposition]=labels[c.id];
  return <>
    <Checklist c={c}/>
    <div className="facts">
      <details className={health==="Feeds fresh"?"clear":"blocked"}><summary><Mark name="data"/>Data <strong>{health}</strong><i className="fold-icon"/></summary><p>{d.dataQuality}</p></details>
      <details className="clear"><summary><Mark name="ok"/>Support <strong>{support}</strong><i className="fold-icon"/></summary><p>{d.strongestSupport}</p></details>
      <details className="invalid"><summary><Mark name="oppose"/>Opposition <strong>{opposition}</strong><i className="fold-icon"/></summary><p>{d.strongestOpposition}</p></details>
    </div>
  </>
}
