// Loaded inside the sandboxed Quantum frame only for the OHLCV estimate.
// Session rows are reconstructed pressure, never book or execution messages.
function drawVolumeHeat(c) {
  if (!flags.heatmap) return;
  const tick = session.instrument.tickSize;
  const band = Math.max(1,Math.ceil(4/(lo.priceY(0)-lo.priceY(tick))));
  const step = tick*band;
  const key = p=>Math.floor(p/step+1e-6);
  const cumulative = new Map();
  const columns=[];
  let peak=1;
  // A column contains only that bar and its predecessors. No later price
  // distribution is copied backwards when replaying an earlier candle.
  for(let i=0;i<=lo.end;i++){
    const current=new Map();
    for(const l of session.bars[i].levels){
      const k=key(l.price),v=l.bidVolume+l.askVolume+(l.unclassified||0);
      cumulative.set(k,(cumulative.get(k)||0)+v);
      current.set(k,(current.get(k)||0)+v);
    }
    if(i<lo.start)continue;
    const cells=[];
    for(const [k,v] of cumulative){
      const price=(k+.5)*step;
      if(price>lo.priceMax||price<lo.priceMin||!v)continue;
      peak=Math.max(peak,v);
      cells.push({price,v,active:current.get(k)||0});
    }
    columns.push({i,cells});
  }
  c.save();
  c.beginPath();c.rect(lo.left,lo.top,lo.dataRight-lo.left,lo.bottom-lo.top);c.clip();
  const h=Math.abs(lo.priceY(0)-lo.priceY(step));
  const table=[[5,27,48],[7,59,91],[10,103,147],[24,161,167],[235,176,59],[255,231,111]];
  for(const {i,cells} of columns){
    const x=lo.timeX(i)-lo.barWidth/2;
    for(const {price,v,active} of cells){
      const q=Math.min(4.999,5*Math.pow(v/peak,.46));
      const j=Math.floor(q);
      const rgb=table[j].map((a,m)=>Math.round(a+(table[j+1][m]-a)*(q-j)));
      const y=lo.priceY(price)-h/2;
      box(c,x,y,lo.barWidth+.2,h-.25,'rgba('+rgb.join(',')+','+settings.heatOpacity+')');
      if(active)box(c,x,y,lo.barWidth,Math.max(1,h*.22),'#83edff45');
      renderStats.heatSnapshots++;
    }
  }
  c.restore();
}

function renderVolumeLadder(){
  if(!lo||!flags.dom)return;
  const host=$('domRows');
  host.replaceChildren();
  $('domCurrentPrice').hidden=true;
  const profile=marketContext().profile;
  const height=$('domPanel').getBoundingClientRect().height;
  const axis=Math.abs(height-lo.height)<2?lo:makeChartLayout({width:lo.width,height,headerHeight:68,footerHeight:54,barCount:session.bars.length,activeIndex,priceMin:lo.priceMin,priceMax:lo.priceMax,tickSize:session.instrument.tickSize});
  const tick=session.instrument.tickSize;
  const size=Math.max(1,Math.ceil(23/Math.abs(axis.priceY(tick)-axis.priceY(0))));
  const step=size*tick;
  const grouped=new Map();
  let buy=0,sell=0,peak=1;
  for(const r of profile.profile||[]){
    const k=Math.round(r.price/step);
    const g=grouped.get(k)||[0,0];
    g[0]+=r.bidVolume;g[1]+=r.askVolume;
    sell+=r.bidVolume;buy+=r.askVolume;
    grouped.set(k,g);
    peak=Math.max(peak,...g);
  }
  const last=Math.round(session.bars[activeIndex].close/step);
  document.querySelector('.dom-gear').textContent=size+'T';
  document.querySelector('.dom-gear').title='Volume grouped by '+size+' ticks';
  for(let k=Math.floor(axis.priceMax/step);k>=Math.ceil(axis.priceMin/step);k--){
    const price=Number((k*step).toFixed(8));
    const [s,b]=grouped.get(k)||[0,0];
    const row=document.createElement('div');
    row.className='dom-row';
    row.setAttribute('role','row');
    row.style.top=(axis.priceY(price)-10)+'px';
    row.style.height='20px';
    if(k===last)row.style.background='#17506a';
    const delta=b-s;
    const amounts=[s?compact(s):'—',fmt(price,2),b?compact(b):'—',s+b?(delta>0?'+':'')+compact(delta):'—'];
    for(let j=0;j<4;j++){
      const cell=document.createElement('span');
      cell.className=['bid-size','dom-price','ask-size','dom-net'][j];
      cell.setAttribute('role','cell');
      cell.textContent=amounts[j];
      if(j===0||j===2){
        const value=j===0?s:b;
        const color=j===0?'#8b354c':'#10604f';
        cell.style.background='linear-gradient('+(j===0?'to left':'to right')+','+color+' '+value/peak*100+'%,transparent 0)';
        cell.title=fmt(value)+' estimated '+(j===0?'sell':'buy')+' volume';
      }
      if(j===3)cell.style.color=colorFor(delta);
      row.append(cell);
    }
    host.append(row);
  }
  $('domLag').textContent='EST.';
  $('depthStatus').textContent='No historical DOM';
  $('bidChange').textContent=compact(sell);
  $('askChange').textContent=compact(buy);
}
