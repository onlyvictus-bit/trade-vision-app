import strikeRenderer from "./dhanStrikeRenderer.js?raw";
import {request,type DhanState} from "./useDhan";
import type {estimateGamma} from "./dhanGamma";
import type {DhanBar,QuantumSession} from "./dhanFlowModel";
import {estimatedTemplate} from "./dhanEstimateTemplate";
import {estimateBars} from "./dhanCandleEstimate";
import {useEffect, useMemo, useRef, useState} from "react";
import terminalHtml from "../../../public/quantum-order-flow.html?raw";
import {withPriorCandles, quantumSession, sessionTicks, summarizeTicks, type DhanTick, type DhanTimeframe} from "./dhanFlowModel";
import "./dhanFlow.css";

export type {DhanDepthLevel, DhanTick} from "./dhanFlowModel";

export type DhanOptions = {
  expiry?: string;
  as_of?: number;
  net_gex_estimate?: number;
  contracts?: {strike:number;gex_estimate:number}[];
  assumptions?: string[];
  tick_size?: number;
};

export function DhanFlow({ticks, monitoring=false, chainContext, controls, history, minutes, deep, gamma, gammaLabel, options, symbol, securityId, live, timeframe = "1m", sessionDate}: {
  monitoring?:boolean;chainContext?:ReturnType<typeof estimateGamma>;controls?:React.ReactNode;history?:DhanBar[];minutes?:readonly DhanBar[];deep?:DhanState["stream"];gamma?:ReturnType<typeof estimateGamma>;gammaLabel?:string;
  ticks: readonly DhanTick[]; options?: DhanOptions | null; symbol: string; securityId: string; live: boolean;
  timeframe?: DhanTimeframe; sessionDate?: string;
}) {
  const observed = useMemo(() => sessionTicks(ticks, sessionDate), [ticks, sessionDate]);
  const base = useMemo(() => quantumSession(observed, { symbol, securityId, tickSize: options?.tick_size, timeframe, sessionDate }),
    [observed, symbol, securityId, options?.tick_size, timeframe, sessionDate]);
  const summary = useMemo(() => summarizeTicks(observed, sessionDate), [observed, sessionDate]);
  const [showEstimate,setEstimate]=useState(true);
  const model=useMemo(()=>{
    if(base||!history?.length||!options?.tick_size)return null;
    const rows=estimateBars(history,minutes??[],options.tick_size,parseInt(timeframe));
    return rows.length===history.length&&rows.some(b=>b.totalVolume>0)?rows:null;
  },[history,minutes,base,options?.tick_size,timeframe]);
  const estimated=!!model&&showEstimate;
  // Seed heat from the same instrument, IST day and segment after reload.
  // Keep a short, sampled prefix in memory. The raw archive stays intact.
  const [savedHeat,seed]=useState<{key:string;rows:QuantumSession["depth"]}>();
  const heatKey=[sessionDate,deep?.exchange_segment,securityId,deep?.stream_id,timeframe].join("/");
  const firstBook=deep?.ticks?.[0]?.time;
  useEffect(()=>{
    if(!monitoring||!sessionDate||!deep?.history_revision||!firstBook||deep.security_id!==securityId)return;
    let active=true;
    const segment=deep.exchange_segment;
    const side=(rows:DhanTick["bids"])=>rows.map(r=>({price:r.price,size:r.quantity}));
    type SavedBooks={instrument:{security_id:string;exchange_segment:string};date:string;ticks:{
      time:number;received_at?:number;bids:DhanTick["bids"];asks:DhanTick["asks"]}[]};
    void request<SavedBooks>("archive-read",{date:sessionDate,segment,security_id:securityId}).then(data=>{
      if(!active||data.date!==sessionDate||data.instrument.security_id!==securityId||data.instrument.exchange_segment!==segment)return;
      const stride=Math.max(1,Math.ceil(parseInt(timeframe)/2)),start=firstBook-parseInt(timeframe)*60*16;
      let last=0;
      const rows:QuantumSession["depth"]=[];
      for(const b of data.ticks){
        const t=Math.max(b.time,b.received_at??0);
        if(t<start||t>=firstBook||t-last<stride||!b.bids.length||!b.asks.length||b.bids[0].price>=b.asks[0].price)continue;
        rows.push({time:t*1000,bids:side(b.bids),asks:side(b.asks)});
        last=t;
      }
      seed({key:heatKey,rows});
    }).catch(()=>{if(active)seed(undefined)});
    return ()=>{active=false};
  },[heatKey,monitoring,!!deep?.history_revision,!!firstBook]);
  const session = useMemo<QuantumSession|null>(() => {
    const tickSize=options?.tick_size;
    if(!base){
      if(!history?.length||!sessionDate||!tickSize||tickSize<=0)return null;
      return {instrument:{symbol,description:(estimated?"Estimated pressure · ":"Historical OHLCV · ")+securityId+" · no depth",venue:"DHAN",tickSize,timezone:"Asia/Kolkata"},
        provenance:{kind:"recorded",source:"Dhan history",label:estimated?"Candle estimates":"Historical candles",sessionDate,asOf:new Date(history.at(-1)!.time*1000).toISOString()},
        referenceClose:history[0].open,barIntervalMs:parseInt(timeframe)*60000,depth:[],
        bars:estimated&&model?model:history.map(b=>({...b,time:b.time*1000,levels:[],delta:null,totalVolume:b.volume}))};
    }
    const out=withPriorCandles(base,history??[]);
    if(gamma)out.gex={"0dte":{...gamma,scopeLabel:gammaLabel}};
    if(deep){
     out.instrument={...base.instrument,description:"Dhan "+deep.depth_level+" levels requested · "+securityId+" · "+timeframe};
     const side=(a:DhanTick["bids"])=>a.map(x=>({price:x.price,size:x.quantity}));
     // A timely receipt does not establish that the deep book is current.
     // Keep the Full feed and enrich only with explicitly matched best quotes.
     const aligned=new Map<number,QuantumSession["depth"][number]>();
     if(savedHeat?.key===heatKey)for(const b of savedHeat.rows)aligned.set(b.time,b);
     for(const b of base.depth)aligned.set(b.time,b);
     for(const b of deep.bookHistory??[])aligned.set(b.observed_at*1000,{time:b.observed_at*1000,bids:side(b.bids),asks:side(b.asks)});
     out.depth=Array.from(aligned.values()).sort((a,b)=>a.time-b.time);
    }
    return out;
  },[base,history,estimated,model,savedHeat,heatKey,deep?.bookHistory,deep?.depthCheck,deep?.depth_level,gamma,gammaLabel,sessionDate,symbol,securityId,timeframe,options?.tick_size]);
  const coverage = summary.classifiedShare == null ? "—" : `${Math.round(summary.classifiedShare * 100)}%`;
  const imbalance = summary.imbalance == null ? "—" : `${(summary.imbalance * 100).toFixed(1)}%`;
  return <section className="dhan-flow" aria-label="Dhan order flow">
    <header className="dhan-flow-head"><div><b>Dhan order flow</b><small>{symbol} · Security ID {securityId || "Unavailable"} · {timeframe}</small></div><span data-state={live && observed.length ? "live" : "waiting"}>{live && observed.length ? "● LIVE OBSERVED" : estimated?"ESTIMATED FROM CANDLES":!observed.length?"HISTORICAL CANDLES":"● RECORDED / WAITING"}</span></header>
    {!!observed.length&&<div className="dhan-flow-summary" aria-label="Recorded flow quality">
      <span>Session<b>{summary.sessionDate ?? sessionDate ?? "No matching session"}</b></span>
      <span>Updates<b>{observed.length.toLocaleString()}</b></span>
      <span>Captured<b>{summary.capturedQuantity.toLocaleString()}</b></span>
      <span>Classified<b>{coverage}</b></span>
      <span>Delta<b className={summary.delta > 0 ? "dhan-positive" : summary.delta < 0 ? "dhan-negative" : ""}>{summary.delta.toLocaleString()}</b></span>
      <span>Top 5 imbalance<b>{imbalance}</b></span>
    </div>}
    {!!observed.length&&<p className="dhan-flow-limit">Only regular NSE-session updates for this selected instrument and session appear here. Captured quantity uses cumulative changes within a minute and only the latest trade across minutes. Delta, footprint and CVD classify updates by price and prior top-of-book, so the unclassified remainder is deliberately not guessed. GEX appears only when its option-chain receipt is from the same session. Only matching deep quotes enter the trade series. Raw quotes have a separate label. Earlier candles are price references only. Delta, VWAP and profiles cover the captured window. Absorption and auctions are candidates only.</p>}
    {!base&&!!history?.length&&<div className="dh-estimate">
      <div role="group" aria-label="History view">
        <button type="button" disabled={!model} aria-pressed={estimated} onClick={()=>setEstimate(true)}>Estimated from candles</button>
        <button type="button" aria-pressed={!estimated} onClick={()=>setEstimate(false)}>Candles only</button>
      </div>
      {estimated?<details><summary>≈ Sell × buy · Heat shows cumulative volume by price · No historical DOM</summary>
       <p>Each minute’s volume is spread evenly across its price range. A close near the high assigns more buying pressure. A close near the low assigns more selling pressure. Flat minutes stay unclassified. Missing or inconsistent minutes use the full candle instead.</p>
       <p>Footprints, delta, CVD, imbalances, absorption candidates and auctions are model estimates. Volume colours show where activity may have concentrated. Actual resting orders and trade directions are unknown. Current stock gamma is shown separately from replay.</p></details>:
       <small>{model?"Closed candles, volume and approximate VWAP.":"Insufficient valid volume for estimates."}</small>}
    </div>}
    {controls}
    {!session ? <div className="dhan-flow-empty">No recorded five-level Dhan depth for {sessionDate ?? "the latest regular session"}. Start the live feed during market hours or load a matching recorded session. Historical candles alone cannot create Order Flow.</div> : <DhanTerminal session={session} live={live} monitoring={monitoring&&!!base} chain={estimated||live||monitoring?chainContext:undefined}/>}</section>;
}

/**
 * Keep the supplied terminal in one iframe while a live feed changes. Replacing
 * srcDoc on every snapshot discarded the user’s chart position and replay state.
 * The frame receives only redacted market observations, never Dhan credentials.
 */
export function DhanTerminal({session, live, chain,monitoring,onBar}: {onBar?:(index:number)=>void;monitoring:boolean;chain?:ReturnType<typeof estimateGamma>;session: NonNullable<ReturnType<typeof quantumSession>>; live: boolean}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const mode = live ? "live" : "recorded";
  const identity = `${session.instrument.symbol}|${session.instrument.description}|${session.provenance.sessionDate}|${session.barIntervalMs}`;
  const archive=!!onBar;
  const [wide,setWide]=useState(false);
  useEffect(()=>{
    if(!wide)return;
    const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setWide(false)};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[wide]);
  const source = useMemo(() => terminalSource(session, mode,monitoring,archive), [identity,monitoring,archive]);
  useEffect(()=>{
    if(!onBar)return;
    function receive(e:MessageEvent){
      if(e.source===frame.current?.contentWindow&&e.data?.type==="dhan-archive-bar"&&
        Number.isInteger(e.data.index)&&e.data.index>=0&&e.data.index<session.bars.length)onBar?.(e.data.index);
    }
    window.addEventListener("message",receive);
    return ()=>window.removeEventListener("message",receive);
  },[onBar,session]);
  const send = () => frame.current?.contentWindow?.postMessage({
    type: "trade-vision:dhan-session-v1", session:archive?undefined:session, mode, chain,
  }, "*");
  useEffect(() => { send(); }, [session, mode, chain]);
  return <>{monitoring&&<SessionStrip key={identity} session={session} jump={time=>frame.current?.contentWindow?.postMessage({type:"trade-vision:inspect-time",time},"*")}/>}
    <div className={"dh-terminal-shell"+(wide?" dh-terminal-wide":"")}>
    <div className="dh-terminal-key">
      <b>{archive?"Saved replay":monitoring?"Market data":"History"}</b>
      {!!(session.depth.length)&&<><span>Dense heat · top 20% of visible quotes</span>
      <span style={{color:"#4ae4c2"}}>■ Bid</span><span style={{color:"#ffc16e"}}>■ Ask</span></>}
      {chain&&<><span>Stock GEX ≈ {chain.net.toFixed(2)}%</span>
        {chain.levels.map(m=><span key={m.kind}>{({call:"Call wall",put:"Put wall",zero:"Zero γ",negative:"Negative γ"})[m.kind]} ₹{m.price.toFixed(2)}</span>)}</>}
      <button type="button" aria-pressed={wide} onClick={()=>setWide(v=>!v)}>{wide?"Restore chart":"Expand chart"}</button>
    </div>
    <iframe key={identity} ref={frame} onLoad={send} className="dhan-terminal"
    title={`Dhan ${mode === "live" ? "live" : "recorded"} Order Flow terminal`}
    sandbox="allow-scripts" srcDoc={source}/></div></>;
}

function terminalSource(session: NonNullable<ReturnType<typeof quantumSession>>, mode: "live" | "recorded",monitoring:boolean,archive:boolean): string {
  const estimated=session.instrument.description.startsWith("Estimated pressure");
  const candlesOnly=session.instrument.description.startsWith("Historical");
  const original = "let session=buildDemoSession(42),imported=false,scope='0dte',activeIndex=session.bars.length-1;";
  const serialized = JSON.stringify(session).replace(/</g, "\\u003c");
  const replacement = `let session=${serialized},imported=true,scope='0dte',activeIndex=session.bars.length-1;const watchingFeed=${monitoring},archiveView=${archive};let dhanMode=${JSON.stringify(mode)},currentChain=null;`;
  if (!terminalHtml.includes(original)) throw new Error("Quantum terminal bootstrap changed. Refuse to render unverified session.");
  // The demo infers interval from adjacent bars. Observed data may have a gap.
  const receive = `
$('importButton').hidden=true;
$('importFile').disabled=true;
$('exportButton').hidden=true;
window.addEventListener('message',event=>{
  if(event.source!==parent)return;
  const message=event.data;
  if(watchingFeed&&event.origin===${JSON.stringify(window.location.origin)}&&message?.type==='trade-vision:inspect-time'){
    const index=session.bars.findIndex(b=>b.time===message.time);
    if(index>=0){viewEnd=index+1>=session.bars.length?null:Math.min(session.bars.length-1,index+Math.floor((lo?.count||10)/2));resetRange();queueRender();}
    return;
  }
  if(!message||message.type!=='trade-vision:dhan-session-v1'||(message.mode!=='live'&&message.mode!=='recorded'))return;
  if(event.origin!==${JSON.stringify(window.location.origin)})return;
  if(archiveView){currentChain=message.chain;queueRender();return;}
  const next=message.session;
  // The upload validator requires uniform bars and strictly increasing depth times.
  // Dhan can skip minutes and deliver multiple updates in one second.
  if(!next||next.instrument?.symbol!==session.instrument.symbol||
    next.instrument.description!==session.instrument.description||
    next.provenance?.sessionDate!==session.provenance.sessionDate||
    next.barIntervalMs!==session.barIntervalMs||!next.bars?.length||!Array.isArray(next.depth))return;
  const changedChain=currentChain?.asOf!==message.chain?.asOf || currentChain?.net!==message.chain?.net;
  currentChain=message.chain;
  if(changedChain&&lo&&(activeIndex===session.bars.length-1||archiveView))queueRender();

  const previousAsOf=session.provenance?.asOf;
  const nextAsOf=message.session.provenance?.asOf;
  if(!watchingFeed&&message.mode==='recorded'&&dhanMode===message.mode&&previousAsOf===nextAsOf&&
     session.depth.length===next.depth.length&&session.bars.at(-1).close===next.bars.at(-1).close&&session.gex?.['0dte']?.asOf===next.gex?.['0dte']?.asOf)return;
  if(timer!==null)stop();
  const windowChanged=session.bars[0].time!==next.bars[0].time||session.bars.at(-1).time!==next.bars.at(-1).time;
  const anchor=viewEnd==null?null:session.bars[viewEnd]?.time;
  if(anchor!=null){const pos=next.bars.findIndex(b=>b.time===anchor);viewEnd=pos<0?null:pos;}
  session=next;imported=true;dhanMode=message.mode;activeIndex=session.bars.length-1;
  contextCache=null;hover=null;
  const last=session.bars[activeIndex];
  if(windowChanged||!priceRange||viewEnd===null&&(last.low<priceRange.min||last.high>priceRange.max))resetRange();
  queueRender();
});`;
  const template=candlesOnly?terminalHtml
    .replace("const data = mcReadBar(bar, previousTime);",
      "const data={valid:Number.isFinite(bar.volume),totalVolume:bar.volume,notional:(bar.high+bar.low+bar.close)*bar.volume/3};")
    .replace("VWAP ${fmt(mc.vwap","VWAP ≈ ${fmt(mc.vwap")
    .replace("5 MIN • SIMULATED CONTRACTS","Candle volume")
    .replace("DELTA <span>/ CVD</span>", "VOLUME <span>· Delta unavailable</span>")
    .replace("Bid × ask · ${lo.rowTicks} ticks / row · ${lo.count} bars · click for ticks","OHLCV · ${lo.count} bars · approximate VWAP from typical price")
    .replace("function openFootprint(index){","function openFootprint(index){if(!session.bars[index]?.levels?.length)return;")
    .replace(/text\(lowCtx,'No delta input for this window'.*?;\$\('cvdValue'\)/,
      "const peak=Math.max(1,...bars.map(b=>b.volume));for(let j=0;j<bars.length;j++){const b=bars[j],h=b.volume/peak*(bottom-top),w=lo.barWidth*.55;box(lowCtx,lo.timeX(j+lo.start)-w/2,bottom-h,w,h,b.close>=b.open?'#198770':'#b83952')} $('cvdValue')")
    .replace("Delta and CVD unavailable: no delta input for this window.","Historical candle volume. Delta and CVD are unavailable.")
    .replace("GEX unavailable","No historical GEX overlay")
    :estimated?estimatedTemplate(terminalHtml):terminalHtml;
  const adapted=archive?archiveTemplate(liveTemplate(template)):monitoring?liveTemplate(template):template;
  return adapted.replace(original, () => replacement)
    .replace("</head>",`<style>
      @media(max-width:1040px){
       .tools-bar{height:auto;flex-wrap:wrap;flex:none;gap:5px;padding:4px 7px}
       .instrument{gap:5px;min-width:0;flex-wrap:wrap}.instrument-label strong{font-size:13px}.price-summary{font-size:14px}
       .meta-actions{min-width:0}.meta-bar{padding-block:4px;gap:4px}
       .layer-button,.utility-button,.text-action,.play-button,#speedSelect{font-size:12px;height:26px;padding-block:2px}
      }
      @media(max-width:699px){
       .window-bar{height:24px;flex-basis:24px}.window-brand,.source-tag{font-size:10px}
       .meta-actions{gap:3px}.layer-switches{grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}
       .action-buttons{display:flex;gap:4px;justify-content:flex-end}.utility-button{width:auto}
       .chart-tool,.zoom-button,.scope-button{height:26px;font-size:12px}
       .chart-overlay-tools{height:29px}.chart-corner,.chart-helptext{font-size:10px}
       .instrument-meta{display:none}.change-summary{font-size:11px}
       .workstation:not(.dom-off):not(.delta-off){grid-template-rows:390px 125px 390px 145px}
      }
      @media(max-width:470px){.layer-switches{grid-template-columns:repeat(3,minmax(0,1fr))}.change-summary{display:none}}
    </style></head>`)
    .replace("const lastIndex=currentDepthIndex(),snap=session.depth[lastIndex],prior=session.depth[lastIndex-1];",`const edge=watchingFeed&&viewEnd===null?Date.now():Math.min(currentFrameEnd(),session.bars[lo.end].time+barDuration())-1;
const lastIndex=snapshotAtOrBefore(session.depth,edge),snap=session.depth[lastIndex],prior=session.depth[lastIndex-1];
document.querySelector('.dom-title strong').textContent='DOM · ALIGNED';`)
    .replace("const change=computeDomChanges(prior,snap,{maxGapMs:30000})","const change=computeDomChanges(prior,snap,{maxGapMs:15000})")
    .replace("function currentFrameEnd(){return session.bars[activeIndex].time+barDuration();}", "function currentFrameEnd(){const end=session.bars[activeIndex].time+barDuration();return watchingFeed?Math.min(end,Math.max(Date.now(),Date.parse(session.provenance.asOf))+1):end;}")
    .replace("const all=session.bars.flatMap(b=>[b.low,b.high]);", "const all=session.bars.slice(Math.max(0,(viewEnd??activeIndex)-Math.max(10,viewCount??0)),(viewEnd??activeIndex)+1).flatMap(b=>[b.low,b.high]);")
    // Keep the chart readable. This replaces the broad heat layer with only
    // the largest 20% of visible resting quantities, beneath the candles.
    // Raw depth is separate from trades. Its ladder is explicitly labelled.
    .replace("function grid(c){", `let denseHeatSummary='No dense liquidity';
function drawDenseHeat(c){
 if(!flags.heatmap){denseHeatSummary='Heatmap off';return;}
 const firstTime=session.bars[lo.start].time,lastTime=Math.min(currentFrameEnd(),session.bars[lo.end].time+barDuration());
 const raw=session.depth;
 const rows=raw.filter(s=>Number.isFinite(s.time)&&s.time>=firstTime&&s.time<lastTime&&Array.isArray(s.bids)&&Array.isArray(s.asks));
 if(!rows.length){denseHeatSummary='No depth at cursor';return;}
 const sizes=[];for(const s of rows)for(const level of [...s.bids,...s.asks])if(Number.isFinite(level.price)&&Number.isFinite(level.size)&&level.size>0&&level.price>=lo.priceMin&&level.price<=lo.priceMax)sizes.push(level.size);
 if(!sizes.length){denseHeatSummary='No visible depth';return;}
 sizes.sort((a,b)=>a-b);const floor=sizes[Math.max(0,Math.ceil(sizes.length*.80)-1)],peak=sizes.at(-1);
 if(!Number.isFinite(floor)||!Number.isFinite(peak)||peak<=0){denseHeatSummary='No dense liquidity';return;}
 c.save();c.beginPath();c.rect(lo.left,lo.top,lo.dataRight-lo.left,lo.bottom-lo.top);c.clip();
 for(let k=0;k<rows.length;k++){
  const snap=rows[k],next=Math.min(lastTime,rows[k+1]?.time??lastTime,snap.time+15000),barIndex=session.bars.findIndex(b=>snap.time>=b.time&&snap.time<b.time+barDuration());
  if(barIndex<lo.start||barIndex>lo.end||next<=snap.time)continue;
  const bar=session.bars[barIndex],span=snapshotSpan(snap.time,Math.min(next,bar.time+barDuration()),bar.time-(barIndex-lo.start)*barDuration(),barDuration(),lo);
  if(span.width<=0)continue;
  for(const side of ['bids','asks'])for(const level of snap[side]){
   if(level.price<lo.priceMin||level.price>lo.priceMax||level.size<floor)continue;
   const strength=clamp((level.size-floor)/Math.max(1,peak-floor),0,1),alpha=.18+strength*.48;
   const color=strength>.74?'rgba(255,225,97,.88)':side==='bids'?'rgba(27,214,187,'+alpha+')':'rgba(255,170,68,'+alpha+')';
   const y=lo.priceY(level.price),h=Math.max(2,Math.abs(lo.priceY(level.price+session.instrument.tickSize)-y)*1.25);
   box(c,span.x,y-h/2,span.width+.75,h,color);
  }
 }
 c.restore();renderStats.heatSnapshots=renderStats.denseHeatSnapshots=rows.length;denseHeatSummary='Dense liquidity ≥ '+compact(floor)+' · aligned quotes';
}
function grid(c){`)
    .replace("background(sceneCtx,W,H);drawHeat(sceneCtx);grid(sceneCtx);", "background(sceneCtx,W,H);drawDenseHeat(sceneCtx);grid(sceneCtx);")
    .replace("renderDOM();labelPatterns();if(lo){$('chartInfo').textContent=`Bid × ask · ${lo.rowTicks} ticks / row · ${lo.count} bars · click for ticks`;", "renderDOM();labelPatterns();if(lo){$('chartInfo').textContent=denseHeatSummary+' · Bid × ask · '+lo.rowTicks+' ticks / row · '+lo.count+' bars · click for ticks';")
    .replace("for(const s of ['0dte','all'])for(const v of session.gex?.[s]?.levels||[])all.push(v.price);", "")
    .replace("function render(){if(!session.bars.length)return;", "function render(){if(!session.bars.length)return;if((dhanMode!=='live'||viewEnd!==null)&&priceRange)resetRange();")
    .replace("const next=Math.min(lastTime,session.depth[k+1]?.time??lastTime)", "const next=Math.min(lastTime,snap.time+15000,session.depth[k+1]?.time??lastTime)")
    .replace("stale=currentFrameEnd()-snap.time>30000","stale=edge-snap.time>15000")
    .replace("const span=snapshotSpan(snap.time,next,firstTime,barDuration(),lo);", "const i=session.bars.findIndex(b=>snap.time>=b.time&&snap.time<b.time+barDuration());if(i<lo.start||i>lo.end)continue;const span=snapshotSpan(snap.time,Math.min(next,session.bars[i].time+barDuration()),session.bars[i].time-(i-lo.start)*barDuration(),barDuration(),lo);")
    .replace("if(!known)return {time:b.time,value:null,gap:true};","if(!known||!Number.isSafeInteger(total+b.delta)){known=false;return {time:b.time,value:null,gap:true};}")
    .replace("const volume = level.bidVolume + level.askVolume;", "const volume = level.bidVolume + level.askVolume + (level.unclassified??0);")
    .replace("const median=totals[Math.floor(totals.length/2)];","const median=(totals[Math.floor(totals.length/2)]+totals[Math.floor((totals.length-1)/2)])/2;")
    .replace(/if\(!rows.length\)\{text\(c,'NO PRINTS'.*?continue;\}/,"if(!rows.length)continue;")
    .replace("const b=session.bars[i],x=lo.timeX(i)-lo.barWidth*.43","const b=session.bars[i],x=lo.timeX(i)-(b.levels.length?lo.barWidth*.38:0)")
    .replace("scope==='0dte'?'0DTE':'ALL EXP'", "session.gex?.['0dte']?.scopeLabel||'GEX'")
    .replace("const g=gex();$('gexStatus')", "const g=gex();document.querySelector('.scope-control button:first-of-type').textContent=scopeName();$('gexStatus')")
    .replace("return session.bars.length>1?session.bars[1].time-session.bars[0].time:session.barIntervalMs;", "return session.barIntervalMs;")

    .replaceAll(">0DTE<", ">Selected<")
    .replace(">ES<", ">NSE<")
    .replace("SIMULATED RESEARCH PREVIEW","DHAN MARKET DATA")
    .replace("Simulated Research Terminal","Dhan market data")
    .replace(/<p>The GEX profile and blue net-exposure curve.*?<\/p>/,
      "<p>GEX uses the selected expiry from the Dhan option chain. It is a model estimate for the underlying stock, separate from option premiums.</p>")
    .replace('data-scope="all"', 'data-scope="all" hidden disabled style="display:none"')
    .replace('data-scope="0dte"', 'data-scope="0dte" disabled title="Choose expiry in the GEX strip above"')
    .replace("<body>", "<body data-dhan-recorded=\"true\">")
    .replace("function start(){stop();","function start(){if(watchingFeed)return;stop();")
    .replace("function reset(){","function reset(){if(watchingFeed)return;")
    .replace("const g=gex();document.querySelector", "for(const id of ['playButton','resetButton','stepButton','replayRange','speedSelect']){const el=$(id);if(watchingFeed){el.disabled=true;el.title='Choose Recorded replay in ORB';}else if(id!=='resetButton'&&id!=='stepButton'){el.disabled=false;el.title='';}}const g=gex();document.querySelector")
    .replace("Restart the simulated replay", "Restart the Dhan replay")
    .replace(">Simulated replay ready<", ">Dhan session ready<")
    .replace(">SIMULATION ONLY<", ">MARKET DATA ONLY<")
    .replace(/<p>The replay uses explicitly synthetic ES-shaped trades, depth and options exposure\.[\s\S]*?<\/p>/,
      "<p>Dhan market-data view. Recorded replay remains available. Delta, footprint, CVD and GEX are estimates with their data limits shown in the desk.</p>")
    .replace("imported?'Imported, unverified':'Simulated'", "dhanMode==='live'?'Dhan live observed, estimated flow':'Dhan recorded, estimated flow'")
    .replace("imported?'supplied':'synthetic'", "'Dhan observed'")
    .replace("reference close ${fmt(reference,2)}","first captured price ${fmt(reference,2)}")
    .replace("imported?'IMPORTED · UNVERIFIED':'SIMULATED DATA'", "dhanMode==='live'?'DHAN LIVE · OBSERVED':'DHAN RECORDED · OBSERVED'")
    .replace("`${imported?'Imported replay':'Demo session'} · ${new Date(b.time).toISOString().slice(0,10)}`", "`Dhan ${dhanMode==='live'?'live follow':'recorded replay'} · ${new Date(b.time).toISOString().slice(0,10)}`")
    .replace("imported?'Source unverified':'Offline replay'", "dhanMode==='live'?'Live follow':'Recorded replay'")
    .replace("imported?'Imported replay · source unverified':'Synthetic demo · no live market feed'", "dhanMode==='live'?'Dhan live observations · estimated flow':'Dhan recorded observations · estimated flow'")
    .replace("`${scopeName()} · ${imported?'unverified':'simulated'} GEX`", "`${scopeName()} · estimated GEX`")
    .replace("`${barDuration()/60000} min · ${imported?'input':'synthetic'} contracts`", "`${barDuration()/60000} min · ${dhanMode==='live'?'observed updates':'recorded updates'}`")
    .replaceAll("DHAN RECORDED · OBSERVED",candlesOnly?"DHAN HISTORY · CANDLES ONLY":estimated?"DHAN HISTORY · ESTIMATED":monitoring?"DHAN RECORDED · TRADE DELAYED":"DHAN RECORDED · OBSERVED")
    .replaceAll("Dhan recorded observations · estimated flow",candlesOnly?"Historical candles · no recorded flow":estimated?"Candle estimates · no historical orders":"Dhan recorded observations · estimated flow")
    .replaceAll("Dhan recorded, estimated flow",estimated?"Candle-derived estimate":"Dhan recorded, estimated flow")
    .replaceAll("Recorded replay",estimated?"Estimate replay":monitoring?"Waiting for trade":"Recorded replay")
    .replaceAll("recorded updates",estimated?"estimated pressure":"recorded updates")
    .replaceAll("'live follow':'recorded replay'",estimated?"'live follow':'estimate replay'":monitoring?"'live follow':'trade delayed'":"'live follow':'recorded replay'")
    .replace("const observer=new ResizeObserver(queueRender);", `${receive}\nconst observer=new ResizeObserver(queueRender);`);
}

function SessionStrip({session,jump}:{session:QuantumSession;jump:(time:number)=>void}){
  const bars=session.bars, first=bars[0], last=bars[bars.length-1];
  const low=Math.min(...bars.map(b=>b.low)), high=Math.max(...bars.map(b=>b.high));
  const span=Math.max(session.instrument.tickSize,high-low);
  const y=(price:number)=>5+54*(high-price)/span;
  const step=1000/bars.length, width=Math.min(11,step*.72);
  const stamp=(t:number)=>new Date(t+19800000).toISOString().slice(11,16);
  const prior=bars.findIndex(b=>b.levels.length>0);
  const [cursor,select]=useState<number|null>(null);
  const seek=(index:number)=>{select(index===bars.length-1?null:index);jump(bars[index].time)};
  return <div className="dh-session-strip">
    <div><strong>Today · {stamp(first.time)}–{stamp(last.time)} IST</strong>
      <span>{bars.length} candles · {Math.max(0,prior)} earlier price bars · select a candle to inspect</span>
      <button onClick={()=>seek(bars.length-1)}>Follow latest</button></div>
    <svg role="img" viewBox="0 0 1000 64" preserveAspectRatio="none" aria-label="Today’s candles in time order"
      onClick={event=>{
        const rect=event.currentTarget.getBoundingClientRect();
        const i=Math.max(0,Math.min(bars.length-1,Math.floor((event.clientX-rect.left)*bars.length/rect.width)));
        seek(i);
      }}>
      {prior>0&&<rect width={prior*step} height="64" fill="#0e1c2a"/>}
      {bars.map((b,i)=>{
        const x=(i+.5)*step,color=b.close>=b.open?"#2dd4aa":"#fb7185";
        return <g key={b.time} fill={color}>
          <title>{stamp(b.time)} IST · O {b.open.toFixed(2)} H {b.high.toFixed(2)} L {b.low.toFixed(2)} C {b.close.toFixed(2)}</title>
          <line stroke={color} x1={x} x2={x} y1={y(b.high)} y2={y(b.low)}/>
          <rect x={x-width/2} y={Math.min(y(b.open),y(b.close))} width={width} height={Math.max(1.5,Math.abs(y(b.open)-y(b.close)))}/>
        </g>
      })}
    </svg>
    <input type="range" aria-label="Inspect session candle" min="0" max={bars.length-1} value={cursor??bars.length-1}
      onChange={e=>seek(Number(e.target.value))}/>
  </div>;
}

// Keep reference candles out of order-flow calculations and prefix alignment gaps
// so all series share the same time axis. Use the existing chart frame scheduler.
function liveTemplate(html:string){
  return html
    .replace("function drawGex(c){",()=>strikeRenderer+"\nfunction drawGex(c){")
    .replace("const profile=data.profile.filter", "if(currentChain&&viewEnd===null)return;const profile=data.profile.filter")
    .replace("box(c,x-4,Math.min(lo.priceY(b.open),lo.priceY(b.close)),8,", "const bodyWidth=b.levels.length?Math.min(17,lo.barWidth*.2):Math.min(30,lo.barWidth*.48);box(c,x-bodyWidth/2,Math.min(lo.priceY(b.open),lo.priceY(b.close)),bodyWidth,")
    .replace("drawGex(sceneCtx);", "drawGex(sceneCtx);if(flags.gex&&currentChain&&viewEnd===null){renderStats.gexProfile=renderStats.gexCurvePoints=0;drawCurrentStrikeProfile(sceneCtx);}")
    .replace("Current stock GEX · separate scale","Stock estimated GEX · separate scale")
    .replace("const bars=session.bars.slice(0,activeIndex+1);contextCache=",
      "const visible=session.bars.slice(0,activeIndex+1),bars=visible.filter(b=>b.levels.length),offset=visible.length-bars.length;contextCache=")
    .replace("vwap:computeSessionVwap(bars)", "vwap:Array(offset).fill(null).concat(computeSessionVwap(bars))")
    .replace(".filter(a=>!a.resolved)",".filter(a=>!a.resolved).map(a=>({...a,index:a.index+offset}))")
    .replace("if(b.delta===null||!Number.isFinite(b.delta))known=false;",
      "if(!b.levels.length)return {time:b.time,value:null,gap:true};if(b.delta===null||!Number.isFinite(b.delta))known=false;")
    .replace("function pan(direction){viewEnd=", "function pan(direction){priceRange=null;viewEnd=")
    .replace("activeIndex=session.bars.length-1;viewEnd=null;hover=null;", "activeIndex=session.bars.length-1;viewEnd=null;priceRange=null;hover=null;")
    .replace("renderDOM();if(lo)", "renderDOM();labelPatterns();if(lo)")
    .replace("const candidates=[spot,", "const candidates=[spot,...edgeSlots(spot),")
    .replace("function drawLabels(c){const drawn=[];", "function drawLabels(c){const drawn=[];const stacks=pendingLabels.filter(x=>x.kind==='stack');pendingLabels=pendingLabels.filter(x=>x.kind!=='stack'||stacks.slice(-3).includes(x));")
    .replace("const fmt=(v,n=0)=>Number.isFinite(v)?new Intl.NumberFormat('en-US',{minimumFractionDigits:n,maximumFractionDigits:n}).format(v):'—';",
      "const formats=[];const fmt=(v,n=0)=>Number.isFinite(v)?(formats[n]??=new Intl.NumberFormat('en-US',{minimumFractionDigits:n,maximumFractionDigits:n})).format(v):'—';")
    .replace("</head>","<style>.layer-button.active[data-hits]::after{content:' ' attr(data-hits);color:#7dd9ed;font-size:10px}.source-tag{font-weight:700}</style></head>");
}

// Keep native replay controls and attach the archive context to their bar clock.
function archiveTemplate(html:string){
  return html
    .replace("function updateChrome(){", "function updateChrome(){parent.postMessage({type:'dhan-archive-bar',index:activeIndex},'*');")
    .replace("flags.gex&&activeIndex===session.bars.length-1&&!timer?currentChain:null",
       "flags.gex&&currentChain&&Date.parse(currentChain.asOf)<currentFrameEnd()?currentChain:null")
    .replace("Stock estimated GEX · separate scale","Archived stock GEX · separate scale")
    .replace("GEX hidden during replay","No earlier chain")
    .replace("No current GEX","No chain at cursor")
    .replace("Receipt '+marketTime","Archived '+marketTime")
    ;
}
