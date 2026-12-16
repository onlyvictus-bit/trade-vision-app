import {useMemo,useRef,useState} from "react";
import {DeskChart,type ReplayPoint} from "./DeskChart";
import {DhanFlow} from "./DhanFlow";
import {dayIST,useDhan,whenIST,type DhanState} from "./useDhan";
import "./dhanPanel.css";

type Props={d:DhanState};
export function DhanSettings({d}:Props){
 const dialog=useRef<HTMLDialogElement>(null),id=useRef<HTMLInputElement>(null),token=useRef<HTMLInputElement>(null);
 const {status:s,remaining:t}=d;
 const left=t===null?"Unknown":t<=0?"Expired":Math.floor(t/3600)+"h "+Math.floor(t%3600/60)+"m left";
 const warning=t!==null&&t<=7200;
 const label=!s?"Service offline":!d.connected?s.saved?"Disconnected":"Set up":d.live?"Live · "+s.instrument?.symbol:s.instrument?s.feed_state==="CONNECTED"?"Waiting":s.feed_state:"Connected";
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

export function DhanControls({d,pin,locked}:Props&{pin?:()=>void;locked?:boolean}){
 const off=!d.ready||!!d.busy;
 return <section className="dh-panel" aria-label="Dhan market data">
  <div className="dh-line"><b>NSE equity · 1 min</b><label>Symbol<input aria-label="Dhan symbol" value={d.symbol} disabled={!!d.busy} maxLength={40} onChange={e=>d.changeSymbol(e.target.value)}/></label>
   <label>From<input type="date" max={d.end} value={d.start} disabled={!!d.busy} onChange={e=>d.from(e.target.value)}/></label>
   <label>Through<input type="date" min={d.start} max={dayIST()} value={d.end} disabled={!!d.busy} onChange={e=>d.to(e.target.value)}/></label>
   <button disabled={off||!d.start||!d.end||!d.symbol} onClick={()=>void d.act("history",{start:d.start,end:d.end})}>Load history</button>
   <button disabled={off||!d.symbol||!!d.status?.instrument} onClick={()=>void d.act("start",{symbol:d.symbol})}>Start live &amp; record</button>
   <button disabled={!!d.busy||!d.status?.instrument} onClick={()=>void d.act("stop")}>Stop feed</button>
   {pin&&<button className="dh-primary" disabled={off||locked||!d.closed.length} onClick={pin}>Use closed bars in ORB</button>}
  </div>
  {!d.ready&&<p>Open ⚙ Dhan in the header to connect an active Data API plan.</p>}
  {d.status?.instrument&&<p>Shared stream · {d.status.instrument.symbol} · {d.live?"Live":d.status.feed_state==="CONNECTED"?"Waiting for fresh tick":d.status.feed_state} · Last trade {whenIST(d.status.last_tick)} · Local recording keeps the last 2,000 updates per stock.</p>}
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
export function DhanDepth({d}:Props){
 const [recorded,setRecorded]=useState(false);
 const item=recorded?d.record?.instrument:d.matched?d.status?.instrument:null;
 const ticks=recorded?d.record?.ticks:d.matched?.ticks;
 return <><div className="dh-line"><button aria-pressed={!recorded} onClick={()=>setRecorded(false)}>Follow feed</button>
 <button aria-pressed={recorded} onClick={()=>setRecorded(true)}>Recorded replay</button></div>
 <DhanFlow symbol={d.symbol} securityId={item?.security_id??""} live={!recorded&&d.live&&!!d.matched} ticks={ticks??[]} options={{tick_size:item?.tick_size,...(d.chain&&item?.security_id===d.chain.instrument.security_id?{...d.chain.options,as_of:d.chain.received_at}:{})}}/></>;
}
export function DhanChart({d}:Props){
 const [cursor,setCursor]=useState<ReplayPoint|null>(null);
 const identity=[d.symbol,d.instrument?.security_id,d.closed.length,d.closed.at(-1)?.time,d.history?.received_at,d.status?.generation].join("/");
 const source=useMemo(()=>({symbol:d.symbol,timeframe:"1m",bars:d.closed.map((b,i)=>({...b,timestamp_ns:b.time*1e9,sequence_number:i+1}))}),[identity]);
 if(!source.bars.length)return <p>Load Dhan history or wait for a closed live candle.</p>;
 return <><p>{source.symbol} · Closed candles · New bars refresh this preview. Pin a snapshot in ORB for uninterrupted replay.</p>
 <DeskChart key={identity} source={source} cutoff={source.bars.at(-1)!.timestamp_ns+60e9} tf="1m" identity={identity}
 replay={cursor?.active?cursor:null} onCursor={setCursor} onInterval={()=>{}} locked={false}/></>;
}
function Workspace(){
 const d=useDhan();
 return <div className="od"><DhanSettings d={d}/><DhanControls d={d}/><DhanChart d={d}/><DhanOptionsTable d={d}/><DhanDepth d={d}/></div>;
}
export function DhanChartWorkspace(){
 const [open,toggle]=useState(false);
 return <details onToggle={e=>toggle(e.currentTarget.open)}><summary>Dhan market data · chart &amp; options</summary>{open&&<Workspace/>}</details>;
}
