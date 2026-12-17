import {useEffect, useRef, useState} from "react";
import {depthDecision,type DhanBar,type DhanTick} from "./dhanFlowModel";
import type {OrbCsvInput} from "./useOrbConnection";

export type Instrument={symbol:string;security_id:string;tick_size?:number;exchange_segment?:string;depth_level?:number;
 expiry?:string;strike?:number;side?:string;underlying_security_id?:string};
export const instrumentName=(i:Instrument)=>i.exchange_segment==="NSE_FNO"?[i.symbol,i.expiry,i.strike,i.side].join(" "):i.symbol;
type Status={saved:boolean;masked_id:string;connected:boolean;expires_at:number|null;now:number;
 auto_renew:boolean;plan:boolean|null;live:boolean;feed_state:string;last_tick:number|null;
 last_test:number|null;instrument:Instrument|null;generation:number;notice:string;archive_notice?:string;trading_enabled:false};
type DepthSample=Pick<DhanTick,"bids"|"asks">&{level:number;observed_at:number;security_id:string;exchange_segment:number};
type Feed=Instrument & {provider_bars?:DhanBar[];history_revision?:number;ticks:DhanTick[];bars:DhanBar[];forming:DhanBar|null;stream_id?:string;cursor?:number;incremental?:boolean;
 depth_state?:string;depthCheck?:string;archive_error?:boolean|string;archive_written?:number;archive_dropped?:number;book?:DepthSample;bookHistory?:DepthSample[];rawDepth?:DepthSample[]};
type Chain={expiry:string;net_gex_estimate:number;assumptions:string[];spot:number;gex_unit:string;
 contracts:{strike:number;side:string;security_id?:string;contract_verified?:boolean;open_interest:number;implied_volatility:number|null;gamma:number;lot_size:number;gex_estimate:number}[]};
export type Data={instrument:Instrument;generation:number;received_at:number;bars:DhanBar[];total:number;expiries:string[];ticks:DhanTick[];options:Chain};
type Action="archive-list"|"archive-read"|"status"|"test"|"save"|"auto"|"disconnect"|"remove"|"renew"|"start"|"stop"|"snapshot"|"history"|"recordings"|"expiries"|"options";
class DeskError extends Error {}
export async function request<T>(action:Action,body:object={}):Promise<T>{
 const archived=action==="archive-list"||action==="archive-read";
 const read=(url:string)=>fetch(url,{  method:"POST",credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",
  signal:AbortSignal.timeout(["history","start","options","expiries","recordings"].includes(action)?120000:30000),
  headers:{"Content-Type":"application/json","X-Trade-Vision":"market-data"},body:JSON.stringify(body)
 });
 const snapshot=()=>read("/orb-saved-replay/"+action);
 let response=await read("http://127.0.0.1:8771/market/"+action).catch(err=>{
  if(!archived)throw err;
  return snapshot();
 });
 if(archived&&response.status===400&&(await response.clone().json()).error==="Unknown data action.")response=await snapshot();
 const result=await response.json();
 if(!response.ok)throw new DeskError(result.error||"Dhan request failed.");
 return result;
}
export const dayIST=(days=0)=>new Date(Date.now()+19800000-days*86400000).toISOString().slice(0,10);
export const whenIST=(epoch?:number|null)=>epoch?new Date(epoch*1000).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",hour12:false})+" IST":"—";
export const dateIST=(epoch:number)=>new Date(epoch*1000+19800000).toISOString().slice(0,10);
export const beforeDay=(day:string,days=1)=>new Date(Date.parse(day+"T00:00:00Z")-days*86400000).toISOString().slice(0,10);
export function useDhan(autoInterval?:string){
 const [status,setStatus]=useState<Status>(),[feed,setFeed]=useState<Feed|null>(null);
 const [history,setHistory]=useState<Data>(),[chain,setChain]=useState<Data>(),[record,setRecord]=useState<Data>();
 const snapshot=useRef<Feed|null>(null);
 const [premium,setPremium]=useState<Data>();
 const [dates,setDates]=useState<string[]>([]),[expiry,setExpiry]=useState("");
 const [symbol,setSymbol]=useState("RELIANCE"),[start,setStart]=useState(dayIST(6)),[end,setEnd]=useState(dayIST());
 const [busy,setBusy]=useState(""),[error,setError]=useState(""),[now,setNow]=useState(Date.now()/1000);
 const generation=useRef<number|undefined>(undefined),seq=useRef(0),working=useRef(false),current=useRef<Status|undefined>(undefined);
 const requested=useRef(""), selection=useRef("");
 const [specific,setSpecific]=useState(false);
 const query=JSON.stringify([symbol,start,end,status?.generation,autoInterval,specific]);
 selection.current=query;
 const [loaded,setLoaded]=useState("");
 function clear(){setPremium(undefined);setHistory(undefined);setRecord(undefined);setChain(undefined);setDates([]);setExpiry("")}
 function update(s?:Status,f?:Feed|null){
  if(s?.trading_enabled!==false)s=undefined;
  if(!s?.connected||!s.plan||s.generation!==generation.current)clear();
  generation.current=s?.generation;current.current=s;setStatus(s);
  const prev=snapshot.current, i=s?.instrument;
  if(!f||!i||i.security_id!==f.security_id||i.symbol!==f.symbol||i.exchange_segment!==f.exchange_segment)f=null;
  if(f?.incremental){
   if(!prev||prev.stream_id!==f.stream_id||prev.security_id!==f.security_id||
      prev.exchange_segment!==f.exchange_segment||Number(prev.cursor)+f.ticks.length!==f.cursor)f=null;
   else f={...f,provider_bars:f.provider_bars??prev.provider_bars,ticks:f.ticks.length?[...prev.ticks,...f.ticks].slice(-1200):prev.ticks};
  }
  // Avoid reprocessing an unchanged 1,200-tick window between market messages.
  if(f?.incremental&&prev&&f.cursor===prev.cursor&&f.depth_level===prev.depth_level&&
     f.history_revision===prev.history_revision&&f.depth_state===prev.depth_state&&f.archive_error===prev.archive_error&&
     (f.depth_level===5||!f.depth_level)){
    setFeed(prev);return;
  }
  if(f&&f.depth_level&&f.depth_level>5){
   const prevBooks=prev?.stream_id===f.stream_id&&prev?.security_id===f.security_id&&prev?.exchange_segment===f.exchange_segment?prev?.bookHistory??[]:[];
   const b=f.book;
   f.depthCheck=depthDecision(f.ticks.at(-1),b,s?.now??Date.now()/1000,i?.tick_size);
   // Keep receipt-time depth separate from trade-aligned chart observations.
   const prior=prev?.security_id===f.security_id&&prev.stream_id===f.stream_id&&prev.exchange_segment===f.exchange_segment&&prev.depth_level===f.depth_level?prev.rawDepth??[]:[];
   f.rawDepth=prior;
   if(b&&b.level===f.depth_level&&b.security_id===f.security_id&&b.exchange_segment===(f.exchange_segment==="NSE_FNO"?2:1)
      &&b.bids.length&&b.asks.length&&b.bids[0].price<b.asks[0].price&&b.observed_at>=(prior.at(-1)?.observed_at??0)){
    f.rawDepth=[...prior.slice(-299,b.observed_at===prior.at(-1)?.observed_at?-1:undefined),b];
   }
   f.bookHistory=prevBooks;
   if(b&&f.depthCheck==="Matched"&&b.level===f.depth_level&&b.security_id===f.security_id&&b.exchange_segment===(f.exchange_segment==="NSE_FNO"?2:1)
       &&b.bids.length&&b.asks.length&&b.bids[0].price<=b.asks[0].price&&b.observed_at>=(prevBooks.at(-1)?.observed_at??0)){
    const same=b.observed_at===prevBooks.at(-1)?.observed_at;
    f.bookHistory=[...(same?prevBooks.slice(-179,-1):prevBooks.slice(-179)),b];
   }else if(f.depthCheck==="Matched")f.depthCheck="Depth unavailable";
  }
  snapshot.current=f;setFeed(f);
 }
 async function poll(){
  if(working.current)return;
  const id=++seq.current;
  try{
   const r=current.current?.instrument?await request<{status:Status;feed:Feed|null}>("snapshot",{stream_id:snapshot.current?.stream_id,cursor:snapshot.current?.cursor,history_revision:snapshot.current?.history_revision}):
    {status:await request<Status>("status"),feed:null};
   if(id===seq.current)update(r.status,r.feed);
  }catch{if(id===seq.current)update()}
 }
 useEffect(()=>{
  let active=true,timer:number;
  async function next(){await poll();if(active)timer=window.setTimeout(next,current.current?.instrument?(document.hidden?1000:250):3500)}
  void next();const clock=setInterval(()=>setNow(Date.now()/1000),1000);
  return()=>{active=false;seq.current++;clearInterval(clock);clearTimeout(timer)};
 },[]);
 async function act(action:Action|"premium",body?:object){
  if(working.current)return;
  const id=++seq.current;working.current=true;setBusy(action);setError("");
  if(action==="history"){requested.current=query;setHistory(undefined)}
  if(action==="recordings")setRecord(undefined);
  if(action==="premium")setPremium(undefined);
  if(action==="expiries"){setDates([]);setExpiry("")}
  if(action==="options"||action==="expiries")setChain(undefined);
  try{
   if(action==="premium"){
    const data=await request<Data>("history",{symbol,start:beforeDay(end,6),end,...body});
    if(id!==seq.current||query!==selection.current)return;
    if(data.generation!==generation.current||data.instrument.symbol!==symbol||
       data.instrument.exchange_segment!=="NSE_FNO"||data.instrument.security_id!==(body as {expected_id:string}).expected_id)
      throw new DeskError("Contract changed. Refresh the chain.");
    setPremium(data);
   }else if(["history","recordings","expiries","options"].includes(action)){
    // The first requested minute can be excluded by the provider. Fetch a lead-in
    // day and keep only the requested IST window, including 09:15 when present.
    const range=action==="history"?{start:beforeDay(start),end}:body;
    const data=await request<Data>(action,{symbol,...range});
    if(id!==seq.current||query!==selection.current)return;
    if(data.instrument.symbol!==symbol||data.generation!==generation.current)throw new DeskError("Session changed. Reload the selection.");
    if(action==="history"){
     const bars=data.bars.filter(b=>dateIST(b.time)>=start&&dateIST(b.time)<=end);
     if(!bars.length||specific&&dateIST(bars.at(-1)!.time)!==end)throw new DeskError("No closed candles for this session. Choose another date.");
     if(bars.some((b,i)=>!Number.isInteger(b.time)||b.time%60!==0||b.time+60>Date.now()/1000||
       (i>0&&bars[i-1].time>=b.time)||("symbol" in b&&b.symbol!==symbol)||
       ![b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite)||b.volume<0||b.low<=0||
       b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)))throw new DeskError("Invalid candle or symbol. Reload Dhan history.");
     setHistory({...data,bars,total:data.total>5000?data.total:bars.length});setLoaded(query);
    }
    if(action==="recordings")setRecord(data);
    if(action==="expiries"){setDates(data.expiries);setExpiry(data.expiries[0]??"")}
    if(action==="options")setChain(data);
   }else{
    const s=await request<Status>(action,body);
    if(id===seq.current)update(s);
   }
  }catch(e){
   if(id===seq.current&&query===selection.current){
    setError(e instanceof DeskError?e.message:"Local Dhan service unavailable. Check connection and retry.");
    try{const s=await request<Status>("status");if(id===seq.current)update(s)}catch{update()}
   }
  }finally{working.current=false;setBusy("")}
 }
 const remaining=status?.expires_at?Math.floor(status.expires_at-now):null;
 const connected=!!status?.connected&&remaining!==null&&remaining>0;
 const ready=connected&&status?.plan===true;
 const live=!!(ready&&status?.live&&status.last_tick&&Math.max(now,status.now)-status.last_tick<=15&&Math.max(now,status.now)>=status.last_tick-2);
 const stream=ready&&feed?.symbol===symbol?feed:null;
 const matched=stream&&stream.exchange_segment!=="NSE_FNO"?stream:null;
 useEffect(()=>{
  if(!autoInterval||!ready){requested.current="";return}
  if(busy||!start||!end||start>end||end>dayIST()||!symbol||requested.current===query)return;
  const timer=window.setTimeout(()=>{if(selection.current===query)void act("history")},420);
  return()=>clearTimeout(timer);
 },[query,busy,ready]);
 const selected=ready&&loaded===query&&history?.instrument.symbol===symbol?history:undefined;
 const base=selected?.bars??[];
 const bars=matched?.provider_bars?.length&&selected&&matched.security_id===selected.instrument.security_id&&end===dayIST()
  ?Array.from(new Map([...base,...matched.provider_bars].map(b=>[b.time,b])).values()).sort((a,b)=>a.time-b.time):base;
 const active=(matched?.bars??[]).filter(b=>{
  const m=Math.floor((b.time+19800)%86400/60);
  return m>=555&&m<930;
 });
 // Provider history takes precedence over a locally observed candle at the same time.
 const latest=bars.at(-1)?.time??0;
 const observed=(!autoInterval||selected)&&matched&&live&&(!history||end===dayIST())&&(!history||history.instrument.security_id===matched.security_id)
   ?active.filter(b=>b.time>latest&&b.time+60<=now):[];
 const closed=[...bars,...observed].slice(-5000);
 const instrument=selected?.instrument??(matched?status?.instrument:null);
 const session=closed.length?dateIST(closed.at(-1)!.time):"";
 const opening=Date.parse(session+"T09:15:00+05:30")/1000;
 const todayBars=closed.filter(b=>b.time>=opening);
 const continuous=todayBars.length>0&&todayBars.every((b,i)=>b.time===opening+i*60);
 const fullStart=continuous&&(now<opening+375*60||todayBars.length===375);
 const pending=!!autoInterval&&ready&&!!symbol&&!!start&&!!end&&start<=end&&end<=dayIST()&&(requested.current!==query||busy==="history");
 const historyIssue=!symbol?"Choose an NSE symbol.":!start||!end||start>end||end>dayIST()?"Check the date range.":
   !ready?"Connect Dhan or select saved data.":pending?"Loading "+symbol+" candles…":!closed.length?error||"No closed bars. Reload history.":
   !fullStart?"Incomplete session or missing 09:15 bar. Paper guidance paused.":"";
 const pin=():OrbCsvInput=>({symbol,timeframe:"1m",timezone_offset_minutes:330,
  csv_text:["timestamp,open,high,low,close,volume",...closed.map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume].join(","))].join("\n")});
 return {status,connected,ready,live,remaining,act,error,busy,symbol,session,sessionLength:todayBars.length,historyIssue,pending,fullStart,
  sessionDate:specific?end:"",setSession:(x:string)=>{setSpecific(!!x);setHistory(undefined);requested.current="";setStart(x?beforeDay(x,6):dayIST(6));setEnd(x||dayIST())},
  changeSymbol:(x:string)=>{if(x.trim().toUpperCase()===symbol)return;clear();setError("");requested.current="";setSymbol(x.toUpperCase().trim())},
  start,end,from:(x:string)=>{requested.current="";setHistory(undefined);setStart(x)},to:(x:string)=>{setSpecific(false);requested.current="";setHistory(undefined);setEnd(x)},
  dates,expiry,choose:(x:string)=>{setExpiry(x);setChain(undefined)},chain:ready?chain:undefined,history:selected,record:ready?record:undefined,
  stream,premium:ready?premium:undefined,matched,closed,observed:observed.length,instrument,pin,now};
}
export type DhanState=ReturnType<typeof useDhan>;
