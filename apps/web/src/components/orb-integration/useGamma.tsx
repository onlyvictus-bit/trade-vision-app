import {useEffect,useMemo,useState} from "react";
import {dayIST,whenIST,request,type Data,type DhanState} from "./useDhan";
import {estimateGamma,type Slice} from "./dhanGamma";

export function useGamma(d:DhanState,active:boolean){
 const [scope,select]=useState("selected"),[version,refresh]=useState(0);
 const [result,set]=useState<{key:string;rows:Slice[];message:string;dates:string[];asOf:number}>();
 const key=[d.symbol,d.status?.generation,scope,d.expiry,version,dayIST()].join("/");
 const enabled=active&&d.ready&&!!d.symbol&&!!d.history;
 useEffect(()=>{
  if(!enabled)return;
  let quit=false,timer:number;
  async function read(){
   let dates:string[]=[];
   const check=(data:Data)=>{
    if(data.generation!==d.status?.generation||data.instrument.symbol!==d.symbol||
       data.instrument.security_id!==d.history?.instrument.security_id)throw Error("Selection changed.");
   };
   try{
    const cached=d.dates;
    if(cached.length)dates=cached;
    else{
     const res=await request<Data>("expiries",{symbol:d.symbol});
     check(res);dates=res.expiries;
    }
    if(quit)return;
    const requested=scope==="all"?dates:scope==="today"?dates.filter(v=>v===dayIST()):[d.expiry||dates[0]];
    if(!requested.length||!requested[0]){
     set({key,dates,rows:[],message:scope==="today"?"No expiry today.":"No expiry available.",asOf:0});return;
    }
    const rows:Slice[]=[];
    for(const expiry of requested){
     if(quit)return;
     const data=d.chain&&d.chain.options.expiry===expiry&&Date.now()/1000-d.chain.received_at<15?d.chain:
       await request<Data>("options",{symbol:d.symbol,expiry});
     check(data);
     if(data.options.expiry!==expiry)throw Error("Wrong expiry");
     rows.push({...data.options,received:data.received_at});
     if(quit)return;
     if(rows.length<requested.length)await new Promise(resolve=>setTimeout(resolve,3250));
    }
    set({key,dates,rows,message:"",asOf:Math.min(...rows.map(s=>s.received))});
   }catch{
    if(!quit)set({key,dates,rows:[],message:"Chain unavailable or incomplete. Retry after the request limit.",asOf:0});
   }
   if(!quit)timer=window.setTimeout(read,60000);
  }
  timer=window.setTimeout(read,650);
  return()=>{quit=true;clearTimeout(timer)};
 },[key,enabled,d.history?.instrument.security_id]);
 const current=enabled&&result?.key===key?result:undefined;
 const estimate=useMemo(()=>current?.rows.length?estimateGamma(current.rows):undefined,[current]);
 const fresh=current&&current.asOf&&d.now-current.asOf>=-2&&d.now-current.asOf<120&&
   current.rows.every(r=>Date.parse(r.expiry+"T15:30:00+05:30")>d.now*1000);
 const gamma=fresh?estimate:undefined;
 const label=scope==="all"?"All expiries":scope==="today"?"0DTE":current?.rows[0]?.expiry??"Selected expiry";
 const controls=<section className="dh-gamma" aria-label="Estimated underlying gamma">
  <div className="dh-line"><b>{d.symbol} · Estimated GEX</b>
  <select aria-label="GEX expiry scope" value={scope} onChange={e=>select(e.target.value)}>
   <option value="selected">Selected / nearest</option><option value="today">0DTE</option><option value="all">All expiries</option>
  </select>
  {scope==="selected"&&!!current?.dates.length&&<select aria-label="Gamma expiry" value={d.expiry||current.dates[0]} onChange={e=>d.choose(e.target.value)}>
  {current.dates.map(v=><option key={v}>{v}</option>)}</select>}
  <button disabled={!enabled||!current} onClick={()=>refresh(x=>x+1)}>Refresh GEX</button>
  {gamma&&<><span>{label} · {gamma.net.toFixed(2)}% of gross</span>
  {(["call","put","negative","zero"] as const).map((kind,j)=>{
   const mark=gamma.levels.find(l=>l.kind===kind);
   return <span key={kind} className={"dh-mark m"+j}>{["Call wall","Put wall","Negative γ","Zero γ"][j]} <b>{mark?"₹"+mark.price.toFixed(2):"—"}</b></span>
  })}</>}</div>
  <small>{!enabled?"Requires a current stock selection.":!current?"Loading Dhan chain…":current.message||
    (!gamma?"Expired, stale or insufficient inputs.":current.rows.length+(current.rows.length===1?" expiry":" expiries")+" · Latest receipt "+whenIST(Date.parse(gamma.asOf)/1000)+" · Exchange freshness unknown.")}</small>
  <details><summary>How to read these estimates</summary>
   <p>Stock prices only. Walls mark the highest call and put open interest. Negative γ marks the most negative strike. Calls count positive and puts negative. Net exposure is relative to total absolute exposure. Dealer positions are unknown.</p>
   <p>Zero γ uses a Black–Scholes scenario with fixed volatility, zero carry and constant open interest. The nearest sign change within ±20% of spot appears only with at least 95% exposure coverage. Missing levels stay blank. Scopes refresh every minute while open and use separate receipts.</p>
  </details></section>;
 return {gamma,controls,label};
}
