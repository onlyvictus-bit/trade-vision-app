// Runs only inside the original Stock App document's /orb variant.
// The parent owns input bars and the decision. No independent price fetch.
(() => {
  "use strict";
  const origin = new URLSearchParams(location.search).get("parent");
  const token = location.hash.slice(1);
  if (!/^http:\/\/(localhost|127\.0\.0\.1):(5173|5197)$/.test(origin) ||
      !/^[\da-f-]{36}$/.test(token) || window.parent === window) return;

  const emit = (type, fields={}) => window.parent.postMessage({token,type,...fields},origin);
  const el = id => document.getElementById(id);
  const notice = text => { el("orbFeedback").textContent = text; };
  // The API also resolves this alias. The oscillator reads the canonical key.
  INDICATOR_BACKEND_KEYS.si_rsidiv="si_rsi_div";
  const markerIds=["si_curve","si_har_zz","si_harmonic","si_kc_pyti","si_macd_ta","si_mk_inside","si_mp_va","si_rsi_ss","si_sar_tapy","si_st_talipp","si_twin_range","si_zz_swing"];
  window.orbMarkerPairs=markerIds.map(id=>[id,id]);
  const excluded=new Map([["si_pta_cdl","Engulfing requires TA-Lib · use CDL Patterns for separate research"]]);
  const contextKeys=new Set(["si_cpr","si_cpr_v4","si_mp_va","si_zz_swing","si_har_zz","si_harmonic","si_chandelier","si_fib","si_three_inside_filtered","si_hybrid_ml","pta_entropy","pta_drawdown"]);
  const chartSeries=new Map();
  const explain=s=>({NEEDS_PREVIOUS_SESSION:"Needs a full prior day · select 800 rows or supply two sessions",NEEDS_30_BARS:"Needs 30 closed bars",EMPTY_OUTPUT:"No visible signal in this window",INSUFFICIENT_HISTORY:"More closed bars needed"}[s]||s);
  excluded.set("si_flowscope","Blocked by Trade Vision · constant placeholder");
  let snapshot, bars=[], index=0, seq=0, controller, lines=[], indicators={}, statuses={};
  let maxed=false;
  const overlay=document.createElement("canvas");
  overlay.id="orbWindow";
  const timeAt = ms => Math.floor(ms/1000)+19800; // original chart uses wall-clock seconds
  const dateOf = ms => new Date((ms+19800000)).toISOString().slice(0,16).replace("T"," ");
  const interval=()=>parseInt(currentInterval,10)*60000;
  const inReplay=()=>_replayMode==="replaying";
  const visible=()=>bars.slice(0,index+1);
  const selected=()=>Object.keys(INDICATORS).filter(k=>INDICATORS[k].active&&!excluded.has(k));
  const params=()=>({sfb_trend_fast_len:INDICATOR_SETTINGS.si_sfb_hybrid.trend_fast_len,
                     sfb_trend_slow_len:INDICATOR_SETTINGS.si_sfb_hybrid.trend_slow_len});
  const originalGrid=renderIndGrid;
  renderIndGrid=()=>{
    originalGrid();
    const query=el("indSearch").value.toLowerCase();
    const keys=Object.keys(INDICATORS).filter(k=>{
      const v=INDICATORS[k];
      return (_indCat==="all"||v.category===_indCat)&&(k.includes(query)||v.label.toLowerCase().includes(query));
    });
    Array.from(el("indGrid").children).forEach((card,i)=>{
      const k=keys[i];
      card.dataset.key=k;
      card.setAttribute("role","button");
      card.setAttribute("aria-pressed",String(INDICATORS[k].active));
      card.tabIndex=0;
      card.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();card.click()}};
      const problem=excluded.get(k);
      const result=statuses[backendIndicatorKey(k)];
      if(result&&result!=="AVAILABLE")card.querySelector(".ind-card-badge").textContent="No output";
      if(problem){
        card.setAttribute("aria-disabled","true");
        card.querySelector(".ind-card-badge").textContent="Unavailable";
      }
      card.title=backendIndicatorKey(k)+" · "+(problem||result||"Display only");
      if(result)card.title=backendIndicatorKey(k)+" · "+explain(result);
      if(result==="EMPTY_OUTPUT")card.querySelector(".ind-card-badge").textContent="No event";
    });
  };
  handleHomeBtn=()=>{
    if(maxed)toggleChartMaximize();
    if(mainChart)scale().fitContent();
  };
  const originalMax=toggleChartMaximize;
  toggleChartMaximize=()=>{
    originalMax();
    maxed=_chartMaximized;
    el("chartMaxBtn").title=maxed?"Restore chart":"Maximize chart";
    el("chartMaxBtn").lastChild.textContent=maxed?"Restore":"Expand";
    emit("size",{maxed});
  };
  const scale=()=>mainChart.timeScale();
  function paintWindow(){
    if(!snapshot||!bars.length||!mainChart)return;
    const w=overlay.width=overlay.clientWidth,h=overlay.height=overlay.clientHeight;
    const ctx=overlay.getContext("2d");
    function x(ms){return scale().logicalToCoordinate(bars.findIndex(b=>b.ms+interval()>ms))}
    if(!inReplay()&&snapshot.range){
      const {start,end}=snapshot.range;
      const a=x(start),b=x(end);
      if(a!=null&&b!=null&&end<=snapshot.cutoff&&b>a){
        ctx.fillStyle="#fbbf2416";ctx.fillRect(a,0,b-a,h);
        ctx.fillStyle="#f9bc52";ctx.font="10px sans-serif";ctx.fillText("OR",a+3,16);
      }
    }
    const px=scale().timeToCoordinate(timeAt(bars[index].ms));
    if(px!==null){
      ctx.strokeStyle="#94a3b8";ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,h);ctx.stroke();
      ctx.fillStyle="#ced9ea";ctx.font="10px sans-serif";
      ctx.fillText((inReplay()?"Replay ":"Decision ")+dateOf(bars[index].ms+interval()).slice(11),Math.max(2,px-85),h-32);
    }
  }
  function draw(values,keepZoom=false){
    const view=keepZoom?scale().getVisibleLogicalRange():null;
    const data=visible().map(({ms,...b})=>b);
    const payload={data,intraday:true,indicators:values,info:{symbol:snapshot.symbol,name:currentInterval+" · IST"}};
    _lastStockPayload=_lastBasePayload=payload;
    // Stock App retains its last MA and TRF when those keys are absent.
    for(const series of [ma5Series,ma20Series,ma60Series,trf1Series,trf2Series])series?.setData([]);
    for(const line of lines)candleSeries.removePriceLine(line);
    lines=[];
    updateStockBar(payload);
    el("dispPrice").textContent="₹"+data.at(-1).close.toFixed(2);
    el("dispVolume").textContent=data.at(-1).volume==null?"Vol unavailable":"Vol "+data.at(-1).volume;
    updateMainChart(payload);
    window.applyOrbExternalPatterns(values);
    overlay.dataset.patterns=JSON.stringify({hp:_hpData?.patterns?.length||0,curves:_curvesData?.patterns?.length||0,
      trendlines:_trendlinesData?.lines?.length||0,horizontalsr:_hsrData?.levels?.length||0,elliottwave:_ewData?.patterns?.length||0});
    const confluence=values.si_vwap_conf;
    for(const [name,series] of chartSeries)series.setData([]);
    const dates=new Map(visible().map(b=>[b.date,timeAt(b.ms)]));
    if(confluence)for(const [name,points] of Object.entries(confluence)){
      const curve=points.filter(p=>dates.has(p.time)&&Number.isFinite(p.value)).map(p=>({time:dates.get(p.time),value:p.value}));
      if(!curve.length)continue;
      if(!chartSeries.has(name))chartSeries.set(name,mainChart.addLineSeries({
        color:name==="vwap"?"#facc15":name.includes("upper")?"#e879f9":"#2dd4bf",
        title:name.replaceAll("_"," "),lineWidth:1,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false}));
      chartSeries.get(name).setData(curve);
    }
    overlay.dataset.curves=[...chartSeries.values()].filter(s=>s.data().length).length;
    const cpr4=values.si_cpr_v4;
    if(cpr4&&!values.si_cpr)for(const [name,price] of Object.entries(cpr4)){
      if(Number.isFinite(price))lines.push(candleSeries.createPriceLine({title:"V4 "+name.toUpperCase(),price,color:"#c4b5fd",lineWidth:1,lineStyle:2,axisLabelVisible:true}));
    }
    if(view&&view.from<data.length-1)scale().setVisibleLogicalRange(view);
    if(!inReplay()){
      for(const [title,price,color] of snapshot.lines){
        if((values.si_cpr||cpr4)&&["CPR","TC","BC"].includes(title))continue;
        if(Number.isFinite(price)&&!(title==="VWAP ref"&&showIndicators.vwap&&values.vwap)){
          lines.push(candleSeries.createPriceLine({title,price,color,lineWidth:1,lineStyle:2,axisLabelVisible:true}));
        }
      }
      const event=snapshot.event;
      if(event){
        const bar=bars.find(b=>b.ms<=event.ms&&event.ms<b.ms+interval());
        if(bar){
          const points=[...candleSeries.markers(),{time:timeAt(bar.ms),position:"aboveBar",shape:"circle",text:event.label,color:"#fbbf24"}];
          candleSeries.setMarkers(points.sort((a,b)=>a.time-b.time));
        }
      }
    }
    overlay.dataset.lines=lines.map(line=>line.options().title).join(",");
    requestAnimationFrame(paintWindow);
  }
  async function refresh(keepZoom=false){
    if(!bars.length)return;
    const request=++seq;
    controller?.abort();
    controller=new AbortController();
    const keys=selected().map(backendIndicatorKey);
    const data=visible().map(({ms,...b})=>b);
    const previous=keys.some(k=>contextKeys.has(k))?(snapshot.previous?.[currentInterval]??[]).map(({ms,...b})=>({...b,date:dateOf(ms)})):[];
    // Never draw old indicators while waiting for a new cursor.
    indicators={};statuses={};
    draw({},keepZoom);
    if(!keys.length){notice("");renderIndGrid();return}
    if(data.some(b=>b.volume==null)){notice("Volume missing · indicator inputs unavailable");return}
    notice("Checking "+keys.length+" indicators…");
    const timer=setTimeout(()=>{if(seq===request)controller.abort()},keys.some(k=>EXTERNAL_LAZY_INDICATORS.has(k))?45000:20000);
    try{
      const response=await fetch("/orb/calculate",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({request,keys,params:params(),bars:data,previous,interval:currentInterval}),signal:controller.signal});
      if(!response.ok)throw Error("Chart calculator unavailable");
      const result=await response.json();
      if(request!==seq)return;
      if(result.request!==request||result.last!==data.at(-1).date||result.length!==data.length||
         !result.indicators||!result.statuses)throw Error("Unmatched indicator response");
      indicators=result.indicators;
      statuses=result.statuses;
      draw(indicators,true);
      const warnings=Object.entries(statuses).filter(([,s])=>!/^(ok|computed|available)$/i.test(s));
      notice(warnings.map(([k,s])=>k+" · "+explain(s)).join(" | "));
      renderIndGrid();
    }catch(error){
      if(request!==seq)return;
      indicators={};draw({},keepZoom);
      notice("Indicator data unavailable · retry with Reload Chart");
      console.warn("ORB indicator request",error.message);
    }finally{clearTimeout(timer)}
  }
  toggleIndicator=key=>{
    if(!Object.hasOwn(INDICATORS,key))return;
    if(excluded.has(key)){notice(key+" · "+excluded.get(key));return}
    INDICATORS[key].active=!INDICATORS[key].active;
    renderIndChips();renderIndGrid();
    void refresh(true);
  };
  ensureIndicatorLoaded=async key=>{
    await refresh(true);
    return indicators[backendIndicatorKey(key)];
  };
  applyIndicatorToChart=()=>{};
  const closePane=closeOscillatorPanel;
  closeOscillatorPanel=k=>{closePane(k);void refresh(true)};
  function publishCursor(){
    emit("cursor",{ms:bars[index].ms+interval(),tf:currentInterval,active:inReplay(),playing:_replayIsPlaying});
  }
  function seek(i){
    if(!Number.isInteger(i)||i<0||i>=bars.length)return;
    index=_replayCurrentIndex=i;
    window._replayBarLimit=i;
    el("orbSeek").value=String(i);
    el("replayCurrentDate").textContent=bars[i].date;
    _disablePlayButton(i>=bars.length-1);
    publishCursor();
    void refresh();
  }
  _snapshotAndEnterReplay=i=>{
    pausePlaying();
    _replayMode="replaying";
    _replayFullData={candles:bars};
    _showControlBar(true);_setReplayBtnState("active");highlightSpeedButton(_replaySpeed);
    seek(Math.min(i,bars.length-1));
  };
  _applyReplayFrame=()=>seek(_replayCurrentIndex);
  const pause=pausePlaying;
  pausePlaying=()=>{pause();if(bars.length&&inReplay())publishCursor()};
  startPlaying=()=>{
    if(!inReplay()||index>=bars.length-1)return;
    clearInterval(_replayTimer);
    _replayIsPlaying=true;_setPlayBtnLabel(true);publishCursor();
    _replayTimer=setInterval(()=>{
      if(index<bars.length-1)seek(index+1);
      if(index>=bars.length-1)pausePlaying();
    },1000/_replaySpeed);
  };
  startReplayFromDate=d=>{
    const i=bars.findIndex(b=>b.date.startsWith(d));
    if(!d||i<0)return notice("Date unavailable in this ORB session");
    _snapshotAndEnterReplay(i);
  };
  stopReplay=()=>{
    pausePlaying();
    _replayMode="normal";_replayFullData=null;window._replayBarLimit=null;
    el("mainChart").style.cursor="";
    el("mainChart").removeEventListener("click",_onChartClickForReplay);
    _showControlBar(false);_setReplayBtnState("normal");
    index=bars.length-1;publishCursor();void refresh();
  };
  function selectTF(tf){
    if(!snapshot?.series[tf]?.length)return notice("No complete candle in this interval");
    if(snapshot.series[tf].at(-1).ms+parseInt(tf)*60000!==snapshot.cutoff)return notice("Choose an interval that closes at the decision time");
    if(inReplay())return notice("Stop replay before changing chart interval");
    currentInterval=tf;
    bars=snapshot.series[tf].map(({ms,...b})=>({...b,ms,date:dateOf(ms)}));
    index=bars.length-1;
    el("orbSeek").max=String(index);el("orbSeek").value=String(index);
    el("orbTF").value=tf;
    el("replayDatePicker").min=el("replayDatePicker").max=bars[index].date.slice(0,10);
    _syncInitialTimeButtons();
    if(maxed)_syncMaxToolbarActive();
    emit("interval",{tf});
    void refresh();
  }
  changeInterval=selectTF;
  changeRange=()=>notice("Date range is controlled by ORB");
  loadStock=async()=>notice("Change stock in the ORB desk");
  function validate(s){
    if(!s||!Number.isSafeInteger(s.cutoff)||!/^[A-Z0-9&._^-]{1,40}$/.test(s.symbol)||
       !s.series?.["1m"]?.length||!Array.isArray(s.lines)||s.lines.length>12||
       !s.lines.every(l=>Array.isArray(l)&&typeof l[0]==="string"&&l[0].length<24&&Number.isFinite(l[1])&&/^#[0-9a-f]{6}$/i.test(l[2])))return false;
    if(s.event&&(!Number.isFinite(s.event.ms)||typeof s.event.label!=="string"||s.event.label.length>80))return false;
    if(s.range&&(!Number.isFinite(s.range.start)||!Number.isFinite(s.range.end)))return false;
    if(s.previous!=null){
      if(!s.previous["1m"]?.length||s.previous["1m"].at(-1).ms>=s.series["1m"][0].ms)return false;
      if(!validate({...s,series:s.previous,previous:null}))return false;
    }
    if(s.initialInterval!==undefined&&!['1m','5m','15m'].includes(s.initialInterval))return false;
    return Object.entries(s.series).every(([tf,list])=>["1m","5m","15m"].includes(tf)&&
      Array.isArray(list)&&list.length<=375&&list.every((b,i)=>
        Number.isSafeInteger(b.ms)&&b.ms+parseInt(tf)*60000<=s.cutoff&&(!i||b.ms>list[i-1].ms)&&
        [b.open,b.high,b.low,b.close].every(Number.isFinite)&&(b.volume===null||Number.isFinite(b.volume))));
  }
  async function boot(){
    document.body.classList.add("chart-embed");
    initCharts();initDates();initIndPanel();
    const feedback=document.createElement("div");
    feedback.id="orbFeedback";feedback.setAttribute("role","status");
    el("indBar").before(feedback);
    el("mainChart").after(overlay);
    el("dispSymbol").textContent="ORB";
    el("stockBar").append(el("replayBtn"));
    el("replayBtn").insertAdjacentHTML("beforebegin",'<select id="orbTF" aria-label="Chart interval" style="color:#ddd;background:#232338;font-size:12px"></select>');
    const topButton=el("indPanelToggle").cloneNode(true);
    topButton.id="indPanelToggleBar";
    el("replayBtn").before(topButton);
    topButton.onclick=e=>{e.stopPropagation();toggleIndPanel()};
    el("orbTF").onchange=e=>{selectTF(e.target.value);e.target.value=currentInterval};
    el("replayControlBar").insertAdjacentHTML("beforeend",'<input type="range" min="0" id="orbSeek" aria-label="Replay position">');
    el("orbSeek").oninput=e=>{pausePlaying();seek(Number(e.target.value))};
    el("symbolInputMax").readOnly=true;
    el("symbolInputMax").title="Select a stock on the ORB desk";
    document.querySelectorAll("[data-range-max],[data-interval-max]").forEach(b=>{
      if(!["1m","5m","15m"].includes(b.dataset.intervalMax)){b.disabled=true;b.title="Outside the loaded ORB session"}
    });
    scale().subscribeVisibleLogicalRangeChange(paintWindow);
    new ResizeObserver(()=>{
      const node=el("mainChart");
      if(node.clientWidth&&node.clientHeight){mainChart.resize(node.clientWidth,node.clientHeight);paintWindow()}
    }).observe(el("mainChart"));
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&maxed)toggleChartMaximize()});
    const response=await fetch("/orb/menu");
    if(!response.ok)throw Error("Menu unavailable");
    const catalog=await response.json();
    for(const item of catalog.items??catalog){
      if(item.original_chart_menu??item.original)continue;
      const k=item.id;
      if(!/^\w+$/.test(k)||Object.hasOwn(INDICATORS,k))continue;
      INDICATORS[k]={label:item.display_name||item.label,category:"registered",active:false,color:"#9ba8bd"};
      if(!excluded.has(k)&&!markerIds.includes(k)&&!["si_vwap_conf","si_cpr_v4"].includes(k))excluded.set(k,"No compatible renderer");
    }
    IND_CATEGORIES.push("registered");
    addEventListener("message",e=>{
      if(e.source!==parent||e.origin!==origin||e.data?.token!==token)return;
      if(e.data.type==="resize"){if(maxed!==e.data.maxed&&typeof e.data.maxed==="boolean")toggleChartMaximize();return}
      if(e.data.type!=="snapshot"||!validate(e.data.payload))return;
      const next=e.data.payload;
      const first=!snapshot;
      if(!first&&(snapshot.cutoff!==next.cutoff||snapshot.symbol!==next.symbol||snapshot.identity!==next.identity))return;
      const updatedHistory=!first&&!snapshot.previous&&!!next.previous;
      // Replay invalidates the decision receipt. The prior session was already
      // verified for this immutable import and is wholly before every cursor.
      snapshot=inReplay()&&snapshot?.previous?{...next,previous:snapshot.previous}:next;
      if(first){
        currentSymbol=next.symbol;
        el("orbTF").replaceChildren(...Object.entries(next.series).filter(([k,v])=>v.length&&v.at(-1).ms+parseInt(k)*60000===next.cutoff).map(([k])=>new Option(k,k)));
        document.querySelectorAll("[data-interval-max]").forEach(button=>{
          const iv=button.dataset.intervalMax;
          if(!next.series[iv]?.length||next.series[iv].at(-1).ms+parseInt(iv)*60000!==next.cutoff){
            button.disabled=true;
            button.title="No matching close at this decision time";
          }
        });
        const requested=next.initialInterval||"1m";
        const selected=next.series[requested];
        if(!selected?.length||selected.at(-1).ms+parseInt(requested,10)*60000!==next.cutoff){
          notice("Requested "+requested+" chart needs a complete candle at the decision time");
          emit("failed");
          return;
        }
        selectTF(requested);
      }else if(updatedHistory&&selected().some(k=>contextKeys.has(backendIndicatorKey(k))))void refresh(true);
      else if(!inReplay())draw(indicators,true);
      emit("painted",{count:bars.length});
    });
    emit("ready");
  }
  window.addEventListener("load",()=>boot().catch(e=>{console.error(e);emit("failed")}));
})();

