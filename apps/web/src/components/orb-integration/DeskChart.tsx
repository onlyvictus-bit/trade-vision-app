import {useEffect, useMemo, useRef, useState} from "react";
import {buildOrbSeriesMap} from "../../orbShared";
import {Facts, pick, timeIST, type Row} from "./DeskEvidence";
import type {OrbCandleSeries} from "./contracts";
import "./stockChart.css";

const minute=60e9, origin="http://127.0.0.1:8766";
const money=(v:number|undefined)=>v==null?"—":v.toFixed(2);
type Candle=OrbCandleSeries["bars"][number];
export type ChartInterval="1m"|"5m"|"15m";
export type ReplayPoint={time:number,playing:boolean,active:boolean};
interface Props {
 source:OrbCandleSeries; cutoff:number; build?:Row|null; ticket?:Row|null;
 prior?:Row; cpr?:Row; vwap?:number; tf:string; identity:string;
 replay:ReplayPoint|null; onCursor:(point:ReplayPoint)=>void;
 onInterval:(value:ChartInterval)=>void; locked:boolean;
 /** Preferred first view for a supplied, closed-candle session. */
 initialInterval?:ChartInterval;
}
export function DeskChart({source,cutoff,build,ticket,prior,cpr,vwap,tf,identity,replay,onCursor,onInterval,locked,initialInterval}:Props){
 const [showPrior,P]=useState(false),[showCpr,C]=useState(false),[showVwap,V]=useState(false);
 const [levels,toggle]=useState(true),[generation,reload]=useState(0);
 const [state,setState]=useState("loading"),[max,setMax]=useState(false),[interval,setIntervalLabel]=useState<ChartInterval>(initialInterval??"1m");
 const frame=useRef<HTMLIFrameElement>(null);
 const token=useMemo(()=>crypto.randomUUID(),[generation,source,cutoff,initialInterval]);
 const range=ticket?.opening_range??build?.opening_range;
 const signal=ticket?.signal??build?.signal;
 const high=range?.opening_range_high,low=range?.opening_range_low;
 const {series,previous}=useMemo(()=>{
   const t=new Date((cutoff-minute)/1e6+330*60000);
   const start=(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate(),9,15)-330*60000)*1e6;
   const rows=source.bars.filter(b=>b.timestamp_ns>=start&&b.timestamp_ns+minute<=cutoff&&b.timestamp_ns<start+375*minute);
   function intervals(rows:Candle[]){
   const map=buildOrbSeriesMap({...source,bars:rows});
   return Object.fromEntries(["1m","5m","15m"].map(iv=>{
    const duration=parseInt(iv)*minute;
    const bars:Candle[]=map[iv].bars;
    return [iv,bars.filter(b=>b.timestamp_ns+duration<=cutoff).map(({timestamp_ns:ns,open,high,low,close,volume})=>({
       ms:Math.round(ns/1e6),open,high,low,close,
       volume:rows.some(r=>r.timestamp_ns>=ns&&r.timestamp_ns<ns+duration&&r.volume==null)?null:volume??null
    }))];
   })) as Record<string,{ms:number,open:number,high:number,low:number,close:number,volume:number|null}[]>;
   }
   // Same validated import. A partial tail (e.g. the 390-row preview) is not a session.
   const earlier=source.bars.filter(b=>b.timestamp_ns<start).slice(-375);
   const first=earlier[0]?.timestamp_ns;
   const valid=prior&&earlier.length===375&&first===Date.parse(prior.session_id+"T09:15:00+05:30")*1e6&&
     earlier.every((b,i)=>b.timestamp_ns===first+i*minute&&b.volume!=null)&&
     Math.max(...earlier.map(b=>b.high))===prior.high&&Math.min(...earlier.map(b=>b.low))===prior.low&&
     earlier[374].close===prior.close;
   return {series:intervals(rows),previous:valid?intervals(earlier):null};
 },[source,cutoff,prior]);
 const payload=useMemo(()=>{
   const lines:(number|string)[][]=[];
   function add(name:string,price:unknown,color:string){if(typeof price==="number"&&Number.isFinite(price))lines.push([name,price,color])}
   if(levels){
    add("ORH",high,"#f2bb52");add("ORL",low,"#f2bb52");
    if(Number.isFinite(high)&&Number.isFinite(low))add("Mid",(high+low)/2,"#aa9064");
   }
   if(showPrior){add("PDH",prior?.high,"#9baac4");add("PDL",prior?.low,"#9baac4");add("PDC",prior?.close,"#9baac4")}
   if(showCpr){add("CPR",cpr?.pivot,"#bb99ee");add("TC",cpr?.tc,"#bb99ee");add("BC",cpr?.bc,"#bb99ee")}
   if(showVwap)add("VWAP ref",vwap,"#27c6b1");
   return {symbol:source.symbol,identity,cutoff:Math.round(cutoff/1e6),series,previous,lines,
     initialInterval,
     range:levels&&range?.lock_time_ns?{start:series["1m"][0]?.ms,end:Math.round(range.lock_time_ns/1e6)}:null,
     event:signal?.signal_timestamp_ns&&signal.signal_type!=="NO_SETUP"?{ms:Math.round(signal.signal_timestamp_ns/1e6),label:signal.signal_type}:null};
 },[source,series,previous,identity,cutoff,range,signal,high,low,levels,showPrior,showCpr,showVwap,cpr,prior,vwap,initialInterval]);
 const requested=initialInterval??"1m";
 const requestedIsComplete=payload.series[requested].length>0&&
   payload.series[requested].at(-1)!.ms+parseInt(requested)*60000===payload.cutoff;
 const current=useRef({payload,onCursor,onInterval,locked,requested,requestedIsComplete});
 current.current={payload,onCursor,onInterval,locked,requested,requestedIsComplete};
 useEffect(()=>{
   if(!current.current.requestedIsComplete){
    setState("failed");
    return;
   }
   setState("loading");setMax(false);setIntervalLabel(current.current.requested);current.current.onInterval(current.current.requested);
   const timer=setTimeout(()=>setState("failed"),15000);
   function receive(e:MessageEvent){
    if(e.origin!==origin||e.source!==frame.current?.contentWindow||e.data?.token!==token)return;
    const {type,ms,tf:iv,playing,active,count,maxed}=e.data;
    const latest=current.current;
    if(type==="ready")frame.current?.contentWindow?.postMessage({type:"snapshot",token,payload:latest.payload},origin);
    if(type==="painted"&&Number.isInteger(count)&&count>0&&count<=375){clearTimeout(timer);setState("ready")}
    if(type==="failed"){clearTimeout(timer);setState("failed")}
    if(type==="size"&&typeof maxed==="boolean")setMax(maxed);
    if(!["1m","5m","15m"].includes(iv)||!latest.payload.series[iv].length)return;
    if(type==="interval"){setIntervalLabel(iv as ChartInterval);latest.onInterval(iv as ChartInterval)}
    if(type==="cursor"&&typeof active==="boolean"&&typeof playing==="boolean"&&Number.isSafeInteger(ms)
     &&latest.payload.series[iv].some(b=>b.ms+parseInt(iv)*60000===ms)&&ms<=latest.payload.cutoff){
      latest.onCursor({time:ms*1e6,playing,active});
    }
   }
   window.addEventListener("message",receive);
   return()=>{window.removeEventListener("message",receive);clearTimeout(timer)};
 },[token]);
 useEffect(()=>{
   if(state==="ready")frame.current?.contentWindow?.postMessage({type:"snapshot",token,payload},origin);
 },[payload,state,token]);
 const resize=(maxed:boolean)=>frame.current?.contentWindow?.postMessage({type:"resize",token,maxed},origin);
 useEffect(()=>{
   if(!max)return;
   const previous=document.body.style.overflow;
   document.body.style.overflow="hidden";
   const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setMax(false);resize(false)}};
   window.addEventListener("keydown",key);
   return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",key)};
 },[max,token]);
 const rows=series[interval].filter(b=>b.ms+parseInt(interval)*60000<=(replay?.time??cutoff)/1e6);
 if(!series["1m"].length)return <p role="alert">No closed candles for this session.</p>;
 if(!requestedIsComplete)return <p role="alert">Requested {requested} chart needs a complete candle at the selected decision time.</p>;
 return <>
 <div className={"stock-frame"+(max?" is-max":"")}>
  <div className="od-tool stock-actions">
   <button disabled={!range} aria-pressed={levels} onClick={()=>toggle(!levels)}>ORB levels</button>
   {prior&&<button aria-pressed={showPrior} onClick={()=>P(!showPrior)}>Prior levels</button>}
   {cpr&&<button aria-pressed={showCpr} onClick={()=>C(!showCpr)}>CPR</button>}
   {vwap!=null&&<button aria-pressed={showVwap} title="Decision-time reference, hidden when the VWAP curve is on" onClick={()=>V(!showVwap)}>VWAP · {money(vwap)}</button>}
   <button disabled={state!=="ready"&&!max} onClick={()=>{resize(!max);if(max)setMax(false)}}>{max?"Restore":"Open Full Chart"}</button>
   <button disabled={locked} onClick={()=>{if(replay)onCursor({time:cutoff,active:false,playing:false});reload(n=>n+1)}}>Reload Chart</button>
  </div>
  <div className="stock-body">
   {state!=="ready"&&<p role="status">{state==="loading"?"Opening Stock App…":"Chart unavailable. Check the local chart service on port 8766, then reload."}</p>}
   <iframe ref={frame} key={token} title="Stock App chart with indicators and replay" style={{visibility:state==="ready"?"visible":"hidden",pointerEvents:locked?"none":"auto"}}
     src={origin+"/orb?embed=chart&parent="+encodeURIComponent(location.origin)+"#"+token} />
  </div>
  <small>{source.symbol} · {rows.length} × {interval} · {replay?.active?"Replay":"Historical"} · {timeIST(replay?.time??cutoff)} · Guidance {tf} {replay?"· Recheck required":""}</small>
 </div>
 <div className="od-line od-prices"><span>Low <b>{money(low)}</b></span><span>High <b>{money(high)}</b></span><span>Width <b>{money(range?.opening_range_width)}</b></span><span>Close <b>{money(rows.at(-1)?.close)}</b></span></div>
 <p>{range?(ticket?.opening_range?"Playbook range":"Classic research range")+" · "+range.range_start_local+"–"+range.range_end_local+" IST":"Range unavailable"} · INR · {rows.every(b=>b.volume!=null)?"Volume below":"Volume unavailable"}</p>
 {signal&&<p><strong>{signal.signal_type}</strong> · {signal.reason}</p>}
 <details><summary>Events, range and evidence</summary>
   {range&&<Facts items={pick(range,"range_mode range_bar_count opening_range_width_pct range_volume range_vwap locked")}/>}
   {signal&&<Facts items={pick(signal,"signal_type trigger_price entry_price stop_price target_price reason invalidation close_confirmed volume_confirmed vwap_confirmed")}/>}
   {build&&<Facts items={{"Classic research":build.features,Warnings:build.warnings}}/>}
   <p>VWAP ref is the {tf} value at decision time. The optional chart curve uses visible session bars. Reload resets chart settings and replay. Chart indicators are for display only.</p>
 </details>
 <details><summary>Inspect closed candles</summary><div className="od-table"><table><thead><tr>{["IST","Open","High","Low","Close","Volume"].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>
 {rows.slice().reverse().map(b=><tr key={b.ms}><td>{timeIST(b.ms*1e6).slice(-9)}</td>{[b.open,b.high,b.low,b.close,b.volume].map((v,i)=><td key={i}>{v??"—"}</td>)}</tr>)}
 </tbody></table></div></details>
 </>
}

