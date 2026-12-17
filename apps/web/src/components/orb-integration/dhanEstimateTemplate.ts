import strikes from "./dhanStrikeRenderer.js?raw";
import renderer from "./dhanEstimateRenderer.js?raw";

// Apply only to the Dhan frame. The user's standalone ES simulation stays byte-identical.
export function estimatedTemplate(html:string) {
 const replaceSection=(source:string,first:string,last:string,body:string)=>{
   const a=source.indexOf(first), b=source.indexOf(last,a+first.length);
   if(a<0||b<=a)throw Error("Unsupported Quantum chart structure");
   return source.slice(0,a)+body+"\n"+source.slice(b);
 };
 let out=replaceSection(html,"function drawHeat(c){","function grid(c){",renderer+"\n"+strikes);
 out=replaceSection(out,"function renderDOM(){","function updateChrome(){","");
 return out
   .replace("drawGex(sceneCtx);","drawCurrentStrikeProfile(sceneCtx);")
   .replace("drawHeat(sceneCtx);","drawVolumeHeat(sceneCtx);")
   .replace("renderDOM();","renderVolumeLadder();labelPatterns();")
   .replace("DOM <span>·</span> PULL / STACK","VOL BY PRICE")
   .replace('data-layer="dom" aria-pressed="true">DOM<','data-layer="dom" aria-pressed="true" title="Estimated volume ladder. DOM requires order book data.">Vol ladder<')
   .replace("Price-aligned depth of market ladder","Estimated volume by price")
   .replace("Grouped order book depth and snapshot changes","Cumulative estimated sell and buy volume by price")
   .replace("<span>Bid size</span><span>Price</span><span>Ask size</span><span>Change</span>","<span>Sell ≈</span><span>Price</span><span>Buy ≈</span><span>Delta ≈</span>")
   .replace("Bid depth Δ","Est. sell").replace("Ask depth Δ","Est. buy")
   .replace("Depth changes are snapshot differences.","Volume by price · no resting orders")
   .replace("function drawLabels(c){const drawn=[];", "function drawLabels(c){const drawn=[];const stacks=pendingLabels.filter(x=>x.kind==='stack');pendingLabels=pendingLabels.filter(x=>x.kind!=='stack'||stacks.slice(-Math.max(1,Math.floor(lo.count/4))).includes(x));")
   // Give clustered absorption and stack labels room along either edge of the chart.
   .replace("const candidates=[spot,", "const candidates=[spot,...edgeSlots(spot),")
   .replace("[...occupied,...drawn].reduce((n,b)=>n+overlap(s,b),0)",
     "occupied.reduce((n,b)=>n+overlap(s,b),0)+drawn.reduce((n,b)=>n+overlap(s,b)*100,0)")
   .replace("STACKED ${h.side.toUpperCase()}","STACKED ${h.side.toUpperCase()} ≈")
   .replace("No options-chain GEX snapshot","No historical chain")
   .replace("5 MIN • SIMULATED CONTRACTS","Candle estimate")
   .replace("DELTA <span>/ CVD</span>","EST. DELTA <span>/ CVD</span>")
   .replace("Bid × ask ·","Est. sell × buy ·")
   .replace("native footprint","estimated footprint")
   .replace("native prices","modelled prices")
   .replace("['Price','Bid','Ask','Marker']","['Price','Est. sell','Est. buy','Pattern']")
   .replaceAll("executed-volume profile","estimated volume profile")
   .replaceAll("Executed bid plus ask volume","Estimated pressure volume")
   .replaceAll("Bid × Ask","Est. sell × buy")
   .replaceAll("native executed","estimated")
   .replace("Pull/stack displays changes between depth snapshots; these changes alone do not establish new orders, cancellations or executions.","Heat shows cumulative estimated activity by price. No historical book or order changes are available. The latest three stacked labels are shown on wide screens.")
   .replace("The session volume profile sums executed bid and ask volume at each native price tick.", "The profile estimates activity using close location and volume spread over the price range.")
   .replace("VWAP weights each native price by its executed volume.", "VWAP uses estimated volume at each price.")
   .replace("volumeMultiplier:2.8,wickThreshold:.75","volumeMultiplier:2.8,wickThreshold:session.instrument.tickSize*3")
   .replace("const targetRowPixels=14","const targetRowPixels=16")
   .replace("const w=Math.min(107,lo.barWidth*.77),font=w<76?11:12.5","const w=Math.min(112,lo.barWidth*.84),font=w<79?10:11.5")
   .replace("const compact=v=>Math.abs(v)>=1000?","const compact=v=>Math.abs(v)>=1000000?(v/1000000).toFixed(1)+'M':Math.abs(v)>=10000?Math.round(v/1000)+'k':Math.abs(v)>=1000?")
   .replace("function defaultCount(width){return Math.min(session.bars.length,width<350?1:width<450?2:width<520?3:width<850?6:10);}",
      "function defaultCount(width){return Math.min(14,maxReadableCount(width));}")
   .replace("</head>",`<style>
    .source-tag{color:#ffc261!important;background:#392916!important;border-color:#755323!important}
    .dom-row{font-variant-numeric:tabular-nums}
    .dom-title strong{font-size:11px;color:#b4d8ea}
    .summary-note{color:#e7b77a}
    #domCurrentPrice{display:none!important}
    .dom-row .dom-price{font-size:10px}
    .layer-button.active[data-hits]::after{content:" " attr(data-hits);color:#70d8e8;font-size:10px}
    .layer-button.active{box-shadow:inset 0 -2px #2b8598}
    .scope-control{display:none!important}
    </style></head>`);
}
