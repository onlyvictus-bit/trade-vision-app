import {useEffect, useRef, useState} from "react";
import type {DhanBar,DhanTick} from "./dhanFlowModel";
import type {OrbCsvInput} from "./useOrbConnection";

type Instrument={symbol:string;security_id:string;tick_size?:number};
type Status={saved:boolean;masked_id:string;connected:boolean;expires_at:number|null;now:number;
 auto_renew:boolean;plan:boolean|null;live:boolean;feed_state:string;last_tick:number|null;
 last_test:number|null;instrument:Instrument|null;generation:number;notice:string;trading_enabled:false};
type Feed=Instrument & {ticks:DhanTick[];bars:DhanBar[];forming:DhanBar|null};
type Chain={expiry:string;net_gex_estimate:number;assumptions:string[];spot:number;gex_unit:string;
 contracts:{strike:number;side:string;open_interest:number;implied_volatility:number|null;gamma:number;lot_size:number;gex_estimate:number}[]};
type Data={instrument:Instrument;generation:number;received_at:number;bars:DhanBar[];total:number;expiries:string[];ticks:DhanTick[];options:Chain};
type Action="status"|"test"|"save"|"auto"|"disconnect"|"remove"|"renew"|"start"|"stop"|"snapshot"|"history"|"recordings"|"expiries"|"options";
class DeskError extends Error {}
async function request<T>(action:Action,body:object={}):Promise<T>{
 const response=await fetch("http://127.0.0.1:8771/market/"+action,{
  method:"POST",credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",
  signal:AbortSignal.timeout(["history","start","options","expiries","recordings"].includes(action)?120000:30000),
  headers:{"Content-Type":"application/json","X-Trade-Vision":"market-data"},body:JSON.stringify(body)
 });
 const result=await response.json();
 if(!response.ok)throw new DeskError(result.error||"Dhan request failed.");
 return result;
}
export const dayIST=(days=0)=>new Date(Date.now()+19800000-days*86400000).toISOString().slice(0,10);
export const whenIST=(epoch?:number|null)=>epoch?new Date(epoch*1000).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",hour12:false})+" IST":"—";
export function useDhan(){
 const [status,setStatus]=useState<Status>(),[feed,setFeed]=useState<Feed|null>(null);
 const [history,setHistory]=useState<Data>(),[chain,setChain]=useState<Data>(),[record,setRecord]=useState<Data>();
 const [dates,setDates]=useState<string[]>([]),[expiry,setExpiry]=useState("");
 const [symbol,setSymbol]=useState("RELIANCE"),[start,setStart]=useState(dayIST(6)),[end,setEnd]=useState(dayIST());
 const [busy,setBusy]=useState(""),[error,setError]=useState(""),[now,setNow]=useState(Date.now()/1000);
 const generation=useRef<number|undefined>(undefined),seq=useRef(0),working=useRef(false),current=useRef<Status|undefined>(undefined);
 function clear(){setHistory(undefined);setRecord(undefined);setChain(undefined);setDates([]);setExpiry("")}
 function update(s?:Status,f?:Feed|null){
  if(s?.trading_enabled!==false)s=undefined;
  if(!s?.connected||!s.plan||s.generation!==generation.current)clear();
  generation.current=s?.generation;current.current=s;setStatus(s);
  setFeed(f&&s?.instrument?.security_id===f.security_id&&s.instrument.symbol===f.symbol?f:null);
 }
 async function poll(){
  if(working.current)return;
  const id=++seq.current;
  try{
   const r=current.current?.instrument?await request<{status:Status;feed:Feed|null}>("snapshot"):
    {status:await request<Status>("status"),feed:null};
   if(id===seq.current)update(r.status,r.feed);
  }catch{if(id===seq.current)update()}
 }
 useEffect(()=>{
  let active=true,timer:number;
  async function next(){await poll();if(active)timer=window.setTimeout(next,current.current?.instrument?1800:10000)}
  void next();const clock=setInterval(()=>setNow(Date.now()/1000),1000);
  return()=>{active=false;seq.current++;clearInterval(clock);clearTimeout(timer)};
 },[]);
 async function act(action:Action,body?:object){
  if(working.current)return;
  const id=++seq.current;working.current=true;setBusy(action);setError("");
  if(action==="history")setHistory(undefined);
  if(action==="recordings")setRecord(undefined);
  if(action==="expiries"){setDates([]);setExpiry("")}
  if(action==="options"||action==="expiries")setChain(undefined);
  try{
   if(["history","recordings","expiries","options"].includes(action)){
    const data=await request<Data>(action,{symbol,...body});
    if(id!==seq.current)return;
    if(data.instrument.symbol!==symbol||data.generation!==generation.current)throw new DeskError("Session changed. Reload the selection.");
    if(action==="history")setHistory(data);
    if(action==="recordings")setRecord(data);
    if(action==="expiries"){setDates(data.expiries);setExpiry(data.expiries[0]??"")}
    if(action==="options")setChain(data);
   }else{
    const s=await request<Status>(action,body);
    if(id===seq.current)update(s);
   }
  }catch(e){
   if(id===seq.current){
    setError(e instanceof DeskError?e.message:"Local Dhan service unavailable. Check connection and retry.");
    try{const s=await request<Status>("status");if(id===seq.current)update(s)}catch{update()}
   }
  }finally{working.current=false;setBusy("")}
 }
 const remaining=status?.expires_at?Math.floor(status.expires_at-now):null;
 const connected=!!status?.connected&&remaining!==null&&remaining>0;
 const ready=connected&&status?.plan===true;
 const live=!!(ready&&status?.live&&status.last_tick&&now-status.last_tick<=15&&now>=status.last_tick-2);
 const matched=ready&&feed?.symbol===symbol?feed:null;
 const bars=ready?history?.bars??[]:[];
 const active=(matched?.bars??[]).filter(b=>{
  const m=Math.floor((b.time+19800)%86400/60);
  return m>=555&&m<930;
 });
 // Provider history takes precedence over a locally observed candle at the same time.
 const latest=bars.at(-1)?.time??0;
 const observed=matched&&live&&(!history||end===dayIST())&&(!history||history.instrument.security_id===matched.security_id)
   ?active.filter(b=>b.time>latest&&b.time+60<=now):[];
 const closed=[...bars,...observed].slice(-5000);
 const instrument=history?.instrument??(matched?status?.instrument:null);
 const pin=():OrbCsvInput=>({symbol,timeframe:"1m",timezone_offset_minutes:330,
  csv_text:["timestamp,open,high,low,close,volume",...closed.map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume].join(","))].join("\n")});
 return {status,connected,ready,live,remaining,act,error,busy,symbol,changeSymbol:(x:string)=>{clear();setSymbol(x.toUpperCase().trim())},
  start,end,from:(x:string)=>{setHistory(undefined);setStart(x)},to:(x:string)=>{setHistory(undefined);setEnd(x)},
  dates,expiry,choose:(x:string)=>{setExpiry(x);setChain(undefined)},chain:ready?chain:undefined,history,record:ready?record:undefined,
  matched,closed,observed:observed.length,instrument,pin,now};
}
export type DhanState=ReturnType<typeof useDhan>;
