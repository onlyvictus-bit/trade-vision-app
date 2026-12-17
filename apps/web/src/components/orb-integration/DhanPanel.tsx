import {useGamma} from "./useGamma";
import {useEffect,useMemo,useRef,useState} from "react";
import {DeskChart,type ReplayPoint} from "./DeskChart";
import {DhanFlow} from "./DhanFlow";
import {sessionTicks} from "./dhanFlowModel";
import {DhanBook,activeRows,DepthHistory} from "./DhanBook";
import {instrumentName,type Instrument,dateIST,dayIST,useDhan,whenIST,type DhanState} from "./useDhan";
import type {OrbDeskTimeframe} from "./contracts";
import {buildOrbSeriesMap} from "../../orbShared";
import "./dhanPanel.css";

type Props={d:DhanState};
export function DhanSettings({d}:Props){
 const dialog=useRef<HTMLDialogElement>(null),id=useRef<HTMLInputElement>(null),token=useRef<HTMLInputElement>(null);
 const {status:s,remaining:t}=d;
 const left=t===null?"Unknown":t<=0?"Expired":Math.floor(t/3600)+"h "+Math.floor(t%3600/60)+"m left";
 const warning=t!==null&&t<=7200;
 const lastBook=d.stream?.rawDepth?.at(-1)?.observed_at;
 const bookFresh=d.stream?.depth_state==="RECEIVED"&&lastBook&&d.now-lastBook<=15&&d.now>=lastBook-2;
 const label=!s?"Service offline":!d.connected?s.saved?"Disconnected":"Set up":d.live?"Live · "+s.instrument?.symbol:s.instrument?bookFresh?"Depth received · trade delayed":s.feed_state==="CONNECTED"?"Waiting for trade":s.feed_state==="STALE"?"Connected · trade delayed":s.feed_state:"Connected";
 function clear(){if(token.current)token.current.value="";if(id.current)id.current.value=""}
 function save(){
  const body={client_id:id.current?.value.trim()??"",token:token.current?.value.trim()??"",auto_renew:false};
  clear();
  void d.act("save",body);
 }
 return <>
 <button className="dh-badge" type="button" aria-label="Dhan API Settings" data-state={warning?"warn":d.live?"live":"idle"} onClick={()=>dialog.current?.showModal()}>⚙ Dhan · {label}{warning?" · "+left:""}</button>
 <dialog className="dh-panel dh-settings" aria-label="Dhan API Settings" ref={dialog} onClose={clear}>
  <div className="dh-line"><h2>Dhan API Settings</h2><button aria-label="Close Dhan settings" onClick={()=>dialog.current?.close()}>×</button></div>
  <p>Market data only · Windows Credential Manager</p>
  <div className="dh-stats"><span>Account<b>{s?.masked_id||"Not saved"}</b></span><span>Connection<b>{label}</b></span>
  <span>Token expiry<b className={warning?"dh-warning":""}>{left}</b></span><span>Data plan<b>{s?.plan==null?"Unchecked":s.plan?"Active":"Inactive"}</b></span></div>
  <p>Expires {whenIST(s?.expires_at)} · Last test {whenIST(s?.last_test)}</p>
  {!s&&<p className="dh-warning">Local service unavailable. Start scripts/orb-local/Start-Dhan.ps1 and retry.</p>}
  <label>Client ID<input ref={id} type="password" autoComplete="off" inputMode="numeric" maxLength={20} placeholder={s?.saved?"Leave blank to reuse "+s.masked_id:"Enter once"}/></label>
  <label>Access token<input ref={token} type="password" autoComplete="new-password" spellCheck={false} maxLength={2048} placeholder="Paste new token here"/></label>
  <div className="dh-line"><button className="dh-primary" disabled={!!d.busy} onClick={save}>Save &amp; Connect</button>
  <button disabled={!!d.busy||!s?.saved} onClick={()=>void d.act("test")}>Test Connection</button>
  <button disabled={!!d.busy||!d.connected} onClick={()=>void d.act("renew")}>Renew Token</button></div>
  <p>Only renew an active Dhan Web token. Renewing replaces the current token. Other apps using it may disconnect.</p>
  <label className="dh-line"><input type="checkbox" checked={!!s?.auto_renew} disabled={!!d.busy||!d.connected} onChange={e=>void d.act("auto",{enabled:e.target.checked})}/>Auto-renew in the last hour while connected</label>
  <p>Newly pasted tokens start with auto-renew off. Check eligibility with Dhan.</p>
  <div className="dh-line"><button disabled={!!d.busy||!s?.connected} onClick={()=>void d.act("disconnect")}>Disconnect</button>
   <button disabled={!!d.busy||!s?.saved} onClick={()=>{if(window.confirm("Remove the saved Dhan credential from this computer?")){clear();void d.act("remove")}}}>Remove Credentials</button>
   <button disabled>🔒 Real trading disabled</button></div>
  <p role="status" className="dh-warning">{d.busy?"Working…":d.error||s?.notice}</p>
 </dialog></>;
}

export function DhanControls({d,pin,locked,linked}:Props&{pin?:()=>void;locked?:boolean;linked?:boolean}){
 const off=!d.ready||!!d.busy;
 return <section className="dh-panel" aria-label="Dhan market data">
  <div className="dh-line"><b>NSE equity · 1 min</b>{linked?<b>{d.symbol}</b>:<label>Symbol<input aria-label="Dhan symbol" value={d.symbol} disabled={!!d.busy} maxLength={40} onChange={e=>d.changeSymbol(e.target.value)}/></label>}
   <label>From<input type="date" max={d.end} value={d.start} disabled={locked||!!d.busy} onChange={e=>d.from(e.target.value)}/></label>
   <label>Through<input type="date" min={d.start} max={dayIST()} value={d.end} disabled={locked||!!d.busy} onChange={e=>d.to(e.target.value)}/></label>
   <button disabled={off||locked||!d.start||!d.end||!d.symbol} onClick={()=>void d.act("history",{start:d.start,end:d.end})}>Load history</button>
   <button disabled={off||!d.symbol||!!d.status?.instrument} onClick={()=>void d.act("start",{symbol:d.symbol})}>Start live &amp; record</button>
   <button disabled={!!d.busy||!d.status?.instrument} onClick={()=>void d.act("stop")}>Stop feed</button>
   {pin&&<button className="dh-primary" disabled={off||locked||!d.closed.length||!d.fullStart} onClick={pin}>Use closed bars in ORB</button>}
  </div>
  {!d.ready&&<p>Open ⚙ Dhan in the header to connect an active Data API plan.</p>}
  {d.status?.instrument&&<p>Shared stream · {instrumentName(d.status.instrument)} · {d.live?"Live":d.status.feed_state==="CONNECTED"?"Waiting for fresh tick":d.status.feed_state} · Last trade {whenIST(d.status.last_tick)} · Local recording keeps the last 2,000 updates per instrument.</p>}
  {d.matched?.forming&&<p>Forming · ₹{d.matched.forming.close.toFixed(2)} · Volume {d.matched.forming.volume} · Excluded from paper guidance</p>}
  {!!d.closed.length&&<p>{d.symbol} · ID {d.instrument?.security_id} · {d.closed.length} closed bars through {whenIST(d.closed.at(-1)!.time+60)} · {d.observed} built from observed ticks (may be incomplete). {d.history&&d.history.total>5000?"Latest 5,000 only.":""}</p>}
  <div className="dh-line"><button disabled={off||!d.symbol} onClick={()=>void d.act("recordings")}>Load recorded depth</button>
   <button disabled={off||!d.symbol} onClick={()=>void d.act("expiries")}>Find expiries</button>
   <select aria-label="Dhan expiry" disabled={off||!d.dates.length} value={d.expiry} onChange={e=>d.choose(e.target.value)}>{!d.dates.length&&<option value="">Select expiry</option>}{d.dates.map(x=><option key={x}>{x}</option>)}</select>
   <button disabled={off||!d.expiry} onClick={()=>void d.act("options",{expiry:d.expiry})}>Load option chain</button>
  </div>
  {d.record&&<p>{d.record.ticks.length} recorded updates · Select Dhan depth in Order Flow.</p>}
  {d.chain&&<p>{d.chain.options.contracts.length} contracts · See options below.</p>}
  <span role="status" className="dh-warning">{d.busy?"Working…":d.error||d.status?.notice}</span>
 </section>;
}
const fmt=(x:number|null)=>x==null?"—":x.toLocaleString("en-IN",{maximumFractionDigits:4});
export function DhanOptionsTable({d}:Props){
 if(!d.chain)return <p>Load a Dhan option chain to inspect OI, IV and estimated GEX.</p>;
 const {options:o,instrument,received_at}=d.chain;
 return <section className="dh-panel"><b>{instrument.symbol} · {o.expiry} · Spot ₹{fmt(o.spot)} · Net GEX estimate {fmt(o.net_gex_estimate)}</b>
 <p>Received {whenIST(received_at)} · Exchange freshness unknown. Research only, separate from paper decisions.</p>
 <p>{o.gex_unit} · Calls positive, puts negative. {o.assumptions.join(" ")}</p>
 <div className="dh-table"><table><thead><tr>{["Strike","Side","Lot","OI","IV %","Gamma","Est. GEX"].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{o.contracts.map(r=><tr key={r.strike+r.side}><td>{r.strike}</td><td>{r.side}</td><td>{r.lot_size}</td><td>{fmt(r.open_interest)}</td><td>{fmt(r.implied_volatility)}</td><td>{fmt(r.gamma)}</td><td>{fmt(r.gex_estimate)}</td></tr>)}</tbody></table></div></section>;
}
function sessionSeries(d:DhanState,tf:OrbDeskTimeframe){
 const source={symbol:d.symbol,timeframe:"1m",bars:d.closed.map((b,i)=>({...b,timestamp_ns:b.time*1e9,sequence_number:i+1}))};
 const start=Date.parse(d.session+"T09:15:00+05:30")*1e6;
 const priorRows=source.bars.filter(b=>b.timestamp_ns<start).slice(-375);
 const prev=priorRows[0]&&dateIST(priorRows[0].time);
 const prior=priorRows.length===375&&priorRows.every((b,i)=>b.time===Date.parse(prev+"T09:15:00+05:30")/1000+i*60)
  ?{session_id:prev,high:Math.max(...priorRows.map(b=>b.high)),low:Math.min(...priorRows.map(b=>b.low)),close:priorRows[374].close}:undefined;
 const duration=parseInt(tf)*60e9;
 const rows=buildOrbSeriesMap(source)[tf].bars.filter((b:{timestamp_ns:number})=>b.timestamp_ns>=start);
 return {source,prior,rows,cutoff:rows.length?rows.at(-1).timestamp_ns+duration:0};
}

export function DhanDepth({d,tf="1m",sessionDate,visible=true}:Props&{tf?:OrbDeskTimeframe;sessionDate?:string;visible?:boolean}){
 const [recorded,setRecorded]=useState(false);
 const {gamma,controls,label:gammaLabel}=useGamma(d,visible&&!recorded&&!sessionDate&&!d.sessionDate);
 const current=d.status?.instrument;
 const initial=current?.symbol===d.symbol&&current.exchange_segment==="NSE_FNO"?current:null;
 const [option,setOption]=useState(!!initial);
 const [level,setLevel]=useState(current?.depth_level??5);
 const [side,setSide]=useState(initial?.side??"CALL"),[strike,setStrike]=useState(String(initial?.strike??""));
 const chain=d.chain?.options;
 const legs=chain?.contracts.filter(c=>c.side===side&&c.contract_verified&&c.security_id)??[];
 const nearest=legs.reduce<typeof legs[number]|undefined>((best,r)=>!best||Math.abs(r.strike-chain!.spot)<Math.abs(best.strike-chain!.spot)?r:best,undefined);
 const leg=legs.find(r=>String(r.strike)===strike)??nearest;
 const fromFeed=initial&&initial.side===side&&(!d.expiry||d.expiry===initial.expiry)&&!chain?initial:null;
 const pick=leg?{expiry:chain!.expiry,strike:leg.strike,side,expected_id:leg.security_id}:fromFeed?{expiry:initial!.expiry,strike:initial!.strike,side,expected_id:initial!.security_id}:undefined;
 const req={symbol:d.symbol,...(option?pick:{})};
 const label=option&&pick?[d.symbol,pick.expiry,pick.strike,side].join(" "):d.symbol+(option?" option":"");
 const matches=(i?:Instrument|null)=>!!i&&i.symbol===d.symbol&&(option?
   !!pick&&i.exchange_segment==="NSE_FNO"&&i.security_id===pick.expected_id&&i.expiry===pick.expiry&&i.strike===pick.strike&&i.side===side&&
    (!d.instrument||i.underlying_security_id===d.instrument.security_id):
    i.exchange_segment!=="NSE_FNO"&&(!d.instrument||i.security_id===d.instrument.security_id));
 const selected=matches(current);
 const stream=selected?d.stream:null;
 const item=recorded?d.record?.instrument:current;
 const input=recorded?d.record?.ticks:stream?.ticks;
 const date=sessionDate||d.sessionDate||(!recorded&&d.live&&stream?dayIST():d.session||dayIST());
 const correct=matches(item);
 const ticks=useMemo(()=>correct&&input?sessionTicks(input.map(t=>({...t,bids:activeRows(t.bids),asks:activeRows(t.asks)})),date)
  .filter(t=>t.bids.length&&t.asks.length&&t.bids[0].price<=t.asks[0].price):[],[correct,input,date]);
 const following=d.live&&!!stream&&!recorded&&!!ticks.length&&ticks.at(-1)?.time===d.status?.last_tick;
 const other=!!current&&!selected;
 const latest=d.closed.at(-1);
 const candles=useMemo(()=>sessionSeries(d,tf).rows,[d.symbol,d.session,tf,d.history,latest?.time]);
 const tail=candles.slice(-24) as {timestamp_ns:number;open:number;close:number;volume:number}[];
 const max=Math.max(1,...tail.map(b=>b.volume));
 const off=!!d.busy||!d.ready||!d.symbol, disabled=off||option&&!pick;
 const lockedDate=!!d.sessionDate&&date!==dayIST();
 const premium=option&&d.premium&&matches(d.premium.instrument)?d.premium:null;
 const history=useMemo(()=>{
  if(recorded)return [];
  if(!option)return date===d.session?candles.map((b:{timestamp_ns:number;open:number;high:number;low:number;close:number;volume:number})=>({...b,time:b.timestamp_ns/1e9})):[];
  if(!premium&&!stream?.bars.length)return [];
  const minuteMap=new Map((stream?.bars??[]).filter(b=>dateIST(b.time)===date&&b.time+60<=d.now).map(b=>[b.time,b]));
  for(const b of premium?.bars??[])if(dateIST(b.time)===date)minuteMap.set(b.time,b);
  for(const b of stream?.provider_bars??[])if(dateIST(b.time)===date&&b.time+60<=d.now)minuteMap.set(b.time,b);
  const rows=Array.from(minuteMap.values()).sort((a,b)=>a.time-b.time);
  const step=parseInt(tf),bucket=step*60;
  return rows.flatMap((b,i)=>{
   if(b.time%bucket||rows[i+step-1]?.time!==b.time+bucket-60)return [];
   const part=rows.slice(i,i+step);
   return [{time:b.time,open:b.open,high:Math.max(...part.map(x=>x.high)),low:Math.min(...part.map(x=>x.low)),close:part.at(-1)!.close,volume:part.reduce((v,x)=>v+x.volume,0)}];
  });
 },[option,premium,tf,date,d.session,candles,recorded,stream?.stream_id,stream?.history_revision,stream?.bars.at(-1)?.time]);
 const minuteSource=option?premium?.bars:d.history?.bars;
 const minutes=useMemo(()=>minuteSource?.filter(b=>dateIST(b.time)===date),[minuteSource,date]);
 const chartItem=ticks.length?item:option?premium?.instrument:d.instrument;
 const deep=!recorded&&stream&&Number(stream.depth_level)>5?stream:undefined;
 const autoPremium=useRef("");
 const premiumKey=JSON.stringify([d.status?.generation,pick?.expected_id,d.end,date]);
 useEffect(()=>{
  if(!visible||!option||!pick||recorded||disabled||premium||autoPremium.current===premiumKey)return;
  const timer=window.setTimeout(()=>{autoPremium.current=premiumKey;void d.act("premium",req)},650);
  return()=>clearTimeout(timer);
 },[visible,option,recorded,!!ticks.length,disabled,!!premium,premiumKey]);
 // Older companions have no maintenance sampler. Refresh completed prices independently of ticks.
 const closedMinute=Math.floor((d.now-6)/60);
 const fallbackMinute=useRef(0);
 useEffect(()=>{
   if(!visible||!stream||stream.history_revision||!premium||!pick||disabled||recorded||lockedDate||
      fallbackMinute.current===closedMinute||date!==dayIST()||!option||sessionDate)return;
   const ist=(d.now+19800)%86400;
   if(ist<33360||ist>55920)return;
   fallbackMinute.current=closedMinute;
   if((premium.bars.at(-1)?.time??0)+60<closedMinute*60)void d.act("premium",req);
 },[closedMinute,visible,stream?.history_revision,stream?.stream_id,premium,disabled,recorded,lockedDate,date,option,sessionDate]);
 const exactLevel=selected&&(current?.depth_level??5)===level;
 const last=correct?input?.at(-1):null;
 const outside=(d.now+19800)%86400<33300||(d.now+19800)%86400>=55800;
 return <><section className="dh-panel dh-order" aria-label="Order flow selection">
 <div className="dh-line"><b>{label}</b><span className={following?"dh-fresh":"dh-warning"}>{recorded?"Recorded replay":following?"● Live":other?"Different feed selected":selected?(outside?"Outside regular hours":d.status?.feed_state==="STALE"?"Trade delayed":"Waiting for current depth"):"Feed off"}</span>
 <small>{date} · {tf} · {ticks.length} usable updates</small></div>
 <div className="dh-line">
 <label>Market<select aria-label="Flow market" value={option?"option":"stock"} onChange={e=>{const opt=e.target.value==="option";setOption(opt);setRecorded(false);if(opt&&!d.dates.length&&!off)void d.act("expiries")}} disabled={off}>
 <option value="stock">NSE stock</option><option value="option">Stock option</option></select></label>
 <label>Book<select aria-label="Depth levels" value={level} onChange={e=>setLevel(Number(e.target.value))}>{[5,20,200].map(n=><option key={n} value={n}>{n} levels</option>)}</select></label>
 <button aria-pressed={!recorded} onClick={()=>setRecorded(false)}>Follow feed</button>
 <button aria-pressed={recorded} onClick={()=>setRecorded(true)}>Recorded replay</button></div>
 {option&&<><div className="dh-line">
 <button disabled={off} onClick={()=>void d.act("expiries")}>Refresh expiries</button>
 <label>Expiry<select aria-label="Flow expiry" value={d.expiry} disabled={off||!d.dates.length} onChange={e=>{d.choose(e.target.value);setStrike("")}}>
 {!d.dates.length&&<option value="">Select expiry</option>}{d.dates.map(v=><option key={v}>{v}</option>)}</select></label>
 <button disabled={off||!d.expiry} onClick={()=>void d.act("options",{expiry:d.expiry})}>Get contracts</button>
 <label>Side<select aria-label="Option side" disabled={off} value={side} onChange={e=>setSide(e.target.value)}><option value="CALL">Call</option><option value="PUT">Put</option></select></label>
 <label>Strike ₹<select aria-label="Option strike" value={leg?.strike??""} disabled={!legs.length||off} onChange={e=>setStrike(e.target.value)}>
 {!legs.length&&<option value="">Get contracts</option>}{legs.map(x=><option key={x.strike}>{x.strike}</option>)}</select></label>
 <button disabled={disabled} onClick={()=>void d.act("premium",req)}>Option candles</button>
 </div><p>{pick?"NSE F&O · ID "+pick.expected_id+" · "+label:chain?"No verified ID for this selection.":"Get contracts to choose a strike."} · ORB candles and guidance stay on {d.symbol} equity.</p></>}
 <div className="dh-line">
 {(!exactLevel||!current)&&<button className="dh-primary" disabled={disabled||lockedDate} onClick={()=>{setRecorded(false);void d.act("start",{...req,depth_level:level})}}>{current?"Switch to ":"Start "}{label} · {level} levels &amp; record</button>}
 {current&&<button disabled={!!d.busy} onClick={()=>void d.act("stop")}>Stop {instrumentName(current)} feed</button>}
 <button disabled={disabled} onClick={()=>{setRecorded(true);void d.act("recordings",req)}}>Read saved depth</button></div>
 {current&&<p>Recording {instrumentName(current)} · {current.depth_level??5} levels requested · ID {current.security_id} · Last trade {whenIST(d.status?.last_tick)}</p>}
 {lockedDate&&<p>Choose the latest session to follow live data.</p>}
 {d.error&&<p role="alert" className="dh-warning">{d.error}</p>}
 {d.busy&&<p role="status">Loading {d.busy}…</p>}
 {stream?.archive_written!=null&&<small>Local research archive · {stream.archive_written.toLocaleString()} records written since restart · {stream.archive_dropped??0} dropped. {d.status?.archive_notice}</small>}
 {stream?.archive_error&&<p role="alert" className="dh-warning">Research archive unavailable. Check local storage.</p>}
 {deep?.rawDepth?.length&&!lockedDate&&deep.depth_state==="RECEIVED"&&d.now-deep.rawDepth.at(-1)!.observed_at<=15&&d.now>=deep.rawDepth.at(-1)!.observed_at-2?<div className="dh-line" aria-label="Latest received quotes"><b className="dh-fresh">Raw depth received · {whenIST(deep.rawDepth.at(-1)!.observed_at)}</b><span>Bid ₹{deep.rawDepth.at(-1)!.bids[0].price.toFixed(2)} · Ask ₹{deep.rawDepth.at(-1)!.asks[0].price.toFixed(2)}</span><span>Unverified · excluded unless best quotes match</span></div>:null}
 {deep?.rawDepth?.length&&!lockedDate?<DepthHistory watching books={deep.rawDepth} end={Math.floor(d.now)+1}/>:null}
 {deep&&<p className={deep.depthCheck==="Matched"?"dh-fresh":"dh-warning"}>{deep.depthCheck==="Matched"?
   "Best quotes matched · "+deep.depth_level+" levels":deep.depthCheck+" · "+(following?"Conflicting quotes excluded from chart.":"Quotes can change before the next reported trade.")}</p>}
 {stream&&!recorded&&!lockedDate&&<details><summary>Inspect raw book · {stream.depth_level??5} levels · {stream.depth_state==="RECEIVED"?"snapshot received":"last update "+whenIST(d.status?.last_tick)}</summary><DhanBook feed={stream} now={d.now} live={following}/></details>}
 {!recorded&&!sessionDate&&!d.sessionDate&&!ticks.length&&!history.length&&controls}
 {premium&&!ticks.length&&<p>{history.length?"Historical option premium · "+history.length+" × "+tf:"No complete option candles for this session."}</p>}
 <small>One stream at a time. The heatmap and DOM follow the active feed. Raw depth is labelled separately. Delta and footprint are estimates.</small>
 </section>
 {!ticks.length&&<section className="dh-panel"><b>No matching depth for {label}.</b>
 <p>{recorded?"Read saved depth for this instrument and date. ":other?"Switch the feed above to record this selection. ":last?"Waiting for a two-sided book during regular hours. ":"Start recording during the NSE session, 09:15–15:30 IST. "}Historical candles can only estimate pressure. DOM requires recorded depth.</p>
 {!option&&tail.length>0&&date===d.session&&<details><summary>Candle volume · {tf} · last {tail.length} bars</summary>
 <div className="dh-volume">{tail.map(b=><i key={b.timestamp_ns} style={{height:Math.max(1,100*b.volume/max)+"%",background:b.close>=b.open?"#28bfa3":"#ed7586"}} title={whenIST(b.timestamp_ns/1e9)+" · "+b.volume.toLocaleString("en-IN")+" shares"}/>)}</div>
 <small>{whenIST(tail[0].timestamp_ns/1e9)} – {whenIST(tail.at(-1)!.timestamp_ns/1e9)} · Green or red shows candle direction only.</small></details>}</section>}
 {(!!ticks.length||!!history.length)&&chartItem&&<DhanFlow chainContext={gamma} controls={!recorded&&!sessionDate&&!d.sessionDate?controls:null} history={history} minutes={minutes} deep={deep} timeframe={tf} sessionDate={date} symbol={label} securityId={chartItem.security_id} live={following} monitoring={!recorded&&!!stream} ticks={ticks} options={{tick_size:chartItem.tick_size}} gamma={!option&&following?gamma:undefined} gammaLabel={gammaLabel}/>}</>;
}
export function DhanChart({d,tf="1m",onInterval,onReplay}:Props&{tf?:OrbDeskTimeframe;onInterval?:(iv:string)=>void;onReplay?:(active:boolean)=>void}){
 const [cursor,setCursor]=useState<ReplayPoint|null>(null);
 const identity=[d.symbol,d.instrument?.security_id,d.closed.length,d.closed.at(-1)?.time,d.history?.received_at,d.status?.generation,tf].join("/");
 const current=useMemo(()=>sessionSeries(d,tf),[identity,d.history]);
 const [paused,freeze]=useState<typeof current>();
 const {source,prior,rows,cutoff}=paused??current;
 if(!cutoff)return <p role="status">{d.historyIssue||"Waiting for a complete "+tf+" candle in this session."}</p>;
 return <><p>{source.symbol} · {d.session} · {rows.length} × {tf} · Dhan · {cursor?.active?"Replay — exit to resume updates":"Closed candles only"}</p>
 <DeskChart source={source} cutoff={cutoff} tf={tf} initialInterval={tf} identity={identity} prior={prior}
 replay={cursor?.active?cursor:null} onCursor={p=>{if(p.active&&!paused)freeze(current);if(!p.active)freeze(undefined);setCursor(p);onReplay?.(p.active)}} onInterval={iv=>onInterval?.(iv)} locked={false}/></>;
}
function Workspace(){
 const d=useDhan();
 return <div className="od"><DhanSettings d={d}/><DhanControls d={d}/><DhanChart d={d}/><DhanOptionsTable d={d}/><DhanDepth d={d}/></div>;
}
export function DhanChartWorkspace(){
 const [open,toggle]=useState(false);
 return <details onToggle={e=>toggle(e.currentTarget.open)}><summary>Dhan market data · chart &amp; options</summary>{open&&<Workspace/>}</details>;
}
