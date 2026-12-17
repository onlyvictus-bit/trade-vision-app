// The right-hand inset has its own strike scale. Never project today's
// underlying chain onto an older candle or an option premium price axis.
function drawCurrentStrikeProfile(c){
  const g=flags.gex&&activeIndex===session.bars.length-1&&!timer?currentChain:null;
  const status=$('gexStatus');
  if(!g?.profile?.length){
    if(flags.gex)status.textContent=currentChain?'GEX hidden during replay':'No current GEX';
    return;
  }
  const x=lo.profileLeft, w=lo.profileRight-x, y=lo.top, h=lo.bottom-y;
  const mid=x+w/2;
  const rows=g.profile.filter(r=>r.price>=g.spot*.8&&r.price<=g.spot*1.2);
  if(!rows.length)return;
  const peak=Math.max(.00001,...rows.map(r=>Math.abs(r.netExposure)));
  const gap=(h-42)/rows.length;
  const center=i=>y+h-21-(i+.5)*gap;
  const amplitude=v=>mid+v*(w*.46)/peak;
  box(c,x,y,w,h,'#0b1825','#264052');
  text(c,'GEX ≈',mid,y-10,'#57d5f4','10px system-ui','center');
  text(c,'STRIKE',mid,y+8,'#a5c2d8','9px system-ui','center');
  line(c,mid,y+17,mid,y+h-16,'#396279',1);
  for(const [i,row] of rows.entries()){
    const end=amplitude(row.netExposure),cy=center(i);
    box(c,Math.min(mid,end),cy-gap*.39,Math.max(.1,Math.abs(end-mid)),Math.max(1,gap*.78),row.netExposure>0?'#208577':'#99445c');
    if(settings.gexCurve&&i){
      line(c,amplitude(rows[i-1].netExposure),center(i-1),end,cy,'#44daf0',1);
      renderStats.gexCurvePoints++;
    }
    renderStats.gexProfile++;
  }
  const spotIndex=rows.reduce((best,r,i)=>Math.abs(r.price-g.spot)<Math.abs(rows[best].price-g.spot)?i:best,0);
  const sy=center(spotIndex);
  line(c,x,sy,x+w,sy,'#e5c375',1,[3,2]);
  for(const [v,ty] of [[rows.at(-1).price,y+19],[rows[0].price,y+h-9]]){
    text(c,fmt(v,0),mid,ty,'#b8cfda','10px monospace','center');
  }
  status.textContent='Current stock GEX · separate scale';
  $('gexSummaryTitle').textContent='Stock GEX ≈';
  $('gexNet').textContent=g.net.toFixed(2)+'%';
  $('gexUnit').textContent='Relative to gross · ±20% range';
  $('dataAsOf').textContent='Receipt '+marketTime(Date.parse(g.asOf))+' IST';
}


// Make a zero count explicit instead of implying that an enabled layer has failed.
function labelPatterns(){
  for(const [key,count] of [['imbalance',renderStats.imbalanceRows],['stacked',renderStats.stacked],['absorption',renderStats.absorption]]){
    const control=document.querySelector('[data-layer="'+key+'"]');
    if(!control)continue;
    control.dataset.hits=flags[key]?String(count):'';
    control.title=flags[key]?count+' estimated candidates in view':'Layer hidden';
  }
}

function edgeSlots(spot){
  const slots=[];
  for(let x=lo.dataRight-spot.w-3;x>=lo.left;x-=spot.w+6){
    slots.push({...spot,x,y:lo.top+6},{...spot,x,y:lo.bottom-spot.h-6});
  }
  return slots;
}
