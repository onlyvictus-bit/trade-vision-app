import {DepthHistory} from "./DhanBook";
import {useEffect,useMemo,useRef,useState} from "react";
import {request, type Instrument, instrumentName, whenIST} from "./useDhan";
import {estimateGamma, type Slice, type GammaLeg} from "./dhanGamma";
import {depthDecision, quantumSession, type QuantumBar, type QuantumSession, type DhanBar, type DhanTick} from "./dhanFlowModel";
import {DhanTerminal} from "./DhanFlow";

type Entry={date:string;instrument:Instrument};
type Leg=GammaLeg&{security_id?:string;delta?:number;theta?:number;vega?:number;rho?:number;volume?:number;gex_estimate?:number};
type Saved=Entry&{snapshot_at?:number;
  bars:DhanBar[];
  ticks:(DhanTick&{received_at?:number})[];
  books:{observed_at:number;received_at?:number;bids:DhanTick["bids"];asks:DhanTick["asks"]}[];
  chains:(Omit<Slice,"contracts">&{contracts:Leg[]})[];
  warnings:string[];
};
const label=(e:Entry)=>e.date+" · "+instrumentName(e.instrument)+" · "+e.instrument.security_id;
const show=(n?:number|null)=>n==null||!Number.isFinite(n)?"—":Number(n.toFixed(5)).toLocaleString("en-IN",{maximumFractionDigits:5});

// Replay at the close of each minute. Standard prices are from Dhan candles.
// Observations arriving after a bar's close cannot retroactively populate it.
function reconstruct(data:Saved){
 const i=data.instrument,step=i.tick_size;
 if(!step)return null;
 const cutoff=Math.floor(Math.min(Date.now()/1000,data.snapshot_at??Infinity)/60)*60;
 const ticks=data.ticks.filter(t=>t.time<cutoff&&(!t.received_at||t.received_at<(Math.floor(t.time/60)+1)*60));
 const observed=quantumSession(ticks,{symbol:instrumentName(i),securityId:i.security_id,tickSize:step,timeframe:"1m",sessionDate:data.date});
 const byTime=new Map<number,QuantumBar>();
 let conflicts=0;
 for(const b of observed?.bars??[])byTime.set(b.time,b);
 for(const b of data.bars){
   const time=b.time*1000;
   let captured=byTime.get(time);
   if(captured&&(captured.totalVolume>b.volume||captured.high>b.high+1e-6||captured.low<b.low-1e-6)){
    conflicts++;
    captured=undefined;
   }
   byTime.set(time,{...b,time,levels:captured?.levels??[],delta:captured?.delta??null,totalVolume:captured?.totalVolume??0});
 }
 const bars=Array.from(byTime.values()).sort((a,b)=>a.time-b.time);
 if(!bars.length)return null;
 const depth=new Map((observed?.depth??[]).map(r=>[r.time,r]));
 let pos=0,accepted=0;
 const side=(rows:DhanTick["bids"])=>rows.map(r=>({price:r.price,size:r.quantity}));
 for(const b of data.books){
   while(pos<ticks.length&&ticks[pos].time<=b.observed_at)pos++;
   const t=ticks[pos-1];
   if(!t||(t.received_at??0)>b.observed_at||(b.received_at??0)>=(Math.floor(b.observed_at/60)+1)*60||depthDecision(t,b,b.observed_at,step)!=="Matched")continue;
   accepted++;
   depth.set(b.observed_at*1000,{time:b.observed_at*1000,bids:side(b.bids),asks:side(b.asks)});
 }
 const session:QuantumSession={
  instrument:{symbol:instrumentName(i),venue:"DHAN",timezone:"Asia/Kolkata",tickSize:step,description:"Research replay · "+i.security_id},
  provenance:{kind:"recorded",source:"Dhan local archive",label:"Recorded",sessionDate:data.date,asOf:new Date(bars.at(-1)!.time+60000).toISOString()},
  referenceClose:bars[0].open,barIntervalMs:60000,bars,depth:Array.from(depth.values()).sort((a,b)=>a.time-b.time)
 };
 return {session,accepted,conflicts,late:data.ticks.length-ticks.length};
}

// Minute-close research export. No future chain may be used to explain an earlier bar.
function exportBars(data:Saved,session:QuantumSession,expiry:string){
 const header=["time_utc","security_id","open","high","low","close","volume","captured_volume","estimated_delta","chain_received_utc",
   "expiry","spot","oi","iv","option_delta","gamma","theta","vega","rho","estimated_gex_pct","call_wall","put_wall","negative_gamma","zero_gamma"];
 const lines=[header.join(",")];
 const receipts=data.chains.filter(c=>c.expiry===expiry);
 let next=0,last:typeof receipts[number]|undefined,g:ReturnType<typeof estimateGamma>;
 for(const b of session.bars){
  while(next<receipts.length&&receipts[next].received*1000<b.time+session.barIntervalMs){
    last=receipts[next++];g=estimateGamma([last]);
  }
  const leg=last?.contracts.find(c=>c.security_id===data.instrument.security_id);
  const mark=(kind:string)=>g?.levels.find(m=>m.kind===kind)?.price;
  lines.push([new Date(b.time).toISOString(),data.instrument.security_id,b.open,b.high,b.low,b.close,b.volume,
   b.levels.length?b.totalVolume:null,b.delta,last?new Date(last.received*1000).toISOString():null,last?.expiry,last?.spot,leg?.open_interest,
   leg?.implied_volatility,leg?.delta,leg?.gamma,leg?.theta,leg?.vega,leg?.rho,g?.net,mark("call"),mark("put"),mark("negative"),mark("zero")].join(","));
 }
 download(data,lines.join("\r\n")+"\r\n","csv");
}
function download(data:Saved,content:string,format:"csv"|"json"){
 const url=URL.createObjectURL(new Blob([content],{type:format==="csv"?"text/csv":"application/json"}));
 const link=document.createElement("a");
 link.href=url;link.download="Dhan-"+data.date+"-"+data.instrument.security_id+"."+format;link.click();
 window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function ResearchChart({data}:{data:Saved}){
 const built=useMemo(()=>reconstruct(data),[data]);
 const [cursor,seek]=useState((built?.session.bars.length??1)-1);
 const end=((built?.session.bars[cursor]?.time??0)/1000)+60;
 const dates=Array.from(new Set(data.chains.map(s=>s.expiry))).sort();
 const [expiry,select]=useState(data.instrument.expiry??dates[0]??"");
 const receipt=data.chains.filter(s=>s.expiry===expiry&&s.received<end).at(-1);
 const gamma=useMemo(()=>receipt?estimateGamma([receipt]):undefined,[receipt]);
 const leg=receipt?.contracts.find(c=>c.security_id===data.instrument.security_id);
 const [expanded,expand]=useState(false);
 if(!built)return <p>No usable prices or verified tick size for this selection.</p>;
 const mark=(kind:string)=>show(gamma?.levels.find(l=>l.kind===kind)?.price);
 const cols=["Strike","Side","OI","IV %","Delta","Gamma","Theta","Vega","Rho","Volume","Est. GEX"];
 return <section className="dhan-flow">
  {data.snapshot_at&&<p className="dh-warning">Offline snapshot · saved {whenIST(data.snapshot_at)}</p>}
  <div className="dh-line"><b>Recorded · {whenIST(end-1)}</b>
    <span>{data.bars.length} closed minutes · {data.ticks.length} saved updates · {built.accepted} matched deep books</span>
    {dates.length>0&&!data.instrument.expiry&&<label>Chain expiry <select value={expiry} onChange={e=>select(e.target.value)}>{dates.map(d=><option key={d}>{d}</option>)}</select></label>}
  </div>
  <div className="dh-line">
   <button type="button" onClick={()=>exportBars(data,built.session,expiry)}>Download backtest CSV</button>
   <button type="button" onClick={()=>download(data,JSON.stringify(data),"json")}>Download replay JSON</button>
   <small>Both files cover the whole selection. JSON includes saved chains, ticks and sampled depth.</small>
  </div>
  <section className="dh-gamma" aria-label="Archive option analytics">
   {receipt?<><div className="dh-line"><b>{expiry} · stock levels at {whenIST(receipt.received)}</b>
    <span>Est. GEX {show(gamma?.net)}% of gross</span>
    {["call","put","zero","negative"].map((k,j)=><span className={"dh-mark m"+j} key={k}>{["Call wall","Put wall","Zero γ","Negative γ"][j]} {mark(k)}</span>)}</div>
    <small>Last saved chain · {Math.max(0,Math.floor((end-1-receipt.received)/60))} min before cursor. Estimates use recorded gamma, IV and open interest.</small>
    {leg&&<div className="dh-line"><b>Contract</b><span>OI {show(leg.open_interest)}</span><span>IV {show(leg.implied_volatility)}%</span><span>Delta {show(leg.delta)}</span><span>Gamma {show(leg.gamma)}</span><span>Theta {show(leg.theta)}</span><span>Vega {show(leg.vega)}</span><span>Rho {show(leg.rho)}</span></div>}
    <button onClick={()=>expand(!expanded)} aria-expanded={expanded}>{expanded?"Hide chain":"Inspect saved chain"}</button>
    {expanded&&<div className="dh-table" style={{maxHeight:245,overflow:"auto"}}><table><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}</tr></thead>
     <tbody>{receipt.contracts.map(c=><tr key={c.side+c.strike}><td>{c.strike}</td><td>{c.side}</td>{[c.open_interest,c.implied_volatility,c.delta,c.gamma,c.theta,c.vega,c.rho,c.volume,c.gex_estimate].map((v,k)=><td key={k}>{show(v)}</td>)}</tr>)}</tbody></table></div>}
    </>:<p>No saved option chain at this replay time. Later snapshots stay hidden.</p>}
  </section>
  <small>1m replay · candles show price history. Footprints and heat require captured updates. Gaps are unavailable. Heat highlights the largest 20% of visible quotes. Teal bids · amber asks. Only aligned quotes enter the chart. Unverified depth is separate. A dash means unavailable.</small>
  {built.conflicts>0&&<p className="dh-warning">Flow omitted in {built.conflicts} minutes where prices or volume disagree with the history. Original observations remain in JSON.</p>}
  <DepthHistory books={data.books} end={end}/>
  <DhanTerminal session={built.session} live={false} monitoring={false} onBar={seek} chain={gamma}/>
  <details><summary>Coverage and backtest limits</summary>
    <p>{data.books.length} deep samples · {data.chains.length} chain receipts · {built.late} late or forming ticks excluded. Captured volume uses the last trade when crossing minutes. Feed snapshots can miss trades. Earlier rolling records lack receipt times. Provider candles can be revised. Use this for historical analysis only.</p>
    {data.warnings.map(w=><p key={w}>{w}</p>)}
  </details>
 </section>;
}

export function DhanResearch(){
 const [list,setList]=useState<Entry[]>([]),[index,setIndex]=useState(0),[data,set]=useState<Saved>();
 const [error,fail]=useState(""),[busy,wait]=useState(false);
 const seq=useRef(0);
 async function read(entry?:Entry){
   const id=++seq.current;
   wait(true);fail("");set(undefined);
   try{
    if(!entry){
      const response=await request<{sessions:Entry[]}>("archive-list");
      if(id!==seq.current)return;
      const params=new URLSearchParams(location.search);
      const selected=response.sessions.findIndex(e=>e.instrument.security_id===params.get("security")&&e.date===params.get("day"));
      setList(response.sessions);setIndex(Math.max(0,selected));
      if(selected>=0)await read(response.sessions[selected]);
      if(!response.sessions.length)fail("No locally saved sessions yet.");
    }else{
     const i=entry.instrument;
     const result=await request<Saved>("archive-read",{date:entry.date,segment:i.exchange_segment,security_id:i.security_id});
     if(id!==seq.current)return;
     if(result.date!==entry.date||result.instrument.security_id!==i.security_id||result.instrument.exchange_segment!==i.exchange_segment)throw Error();
     set(result);
    }
   }catch{if(id===seq.current)fail("Unable to load the local archive. Check the Dhan service and refresh.")}
   finally{if(id===seq.current)wait(false)}
 }
 useEffect(()=>{void read();return()=>{seq.current++}},[]);
 return <section className="dh-panel" aria-label="Research replay">
  <div className="dh-line"><label>Session and contract <select aria-label="Archived session" value={index} onChange={e=>{setIndex(Number(e.target.value));set(undefined)}} disabled={busy}>
   {list.map((e,i)=><option key={label(e)} value={i}>{label(e)}</option>)}</select></label>
   <button className="dh-primary" disabled={busy||!list[index]} onClick={()=>void read(list[index])}>Load replay</button>
   <button disabled={busy} onClick={()=>void read()}>Refresh archive</button>
  </div>
  <small>Local history · replay runs independently of the active subscription and paper guidance.</small>
  {busy&&<p role="status">Reading saved data…</p>}{error&&<p role="alert">{error}</p>}
  {data&&<ResearchChart key={label(data)} data={data}/>}
 </section>;
}
