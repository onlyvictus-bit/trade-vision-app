const {chromium}=require('playwright'), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log("pageError",e.message));
const errors=[],inputs=[],out="../../outputs/indicators/";
p.on("pageerror",e=>errors.push(e.message));
p.on("request",r=>{if(r.url().endsWith("/orb/calculate"))inputs.push(r.postDataJSON());if(r.url().includes("/api/stock/"))errors.push("independent stock read")});
await p.goto(url+"#orb");await p.getByLabel("Saved history").selectOption("800");
const input=p.waitForResponse(r=>r.url().includes("/local/reliance-1m/preview"));
const go=p.locator(".od-go");await go.click();
const src=(await(await input).json()).data.series.bars.slice(-375);
const frame=async(n=375)=>{await p.locator("#D03 iframe").waitFor({timeout:30000});const f=await p.locator("#D03 iframe").elementHandle().then(e=>e.contentFrame());await f.waitForFunction(n=>window._chartData?.length===n,n);return f};
const f=await frame();
const ma=async n=>f.waitForFunction(n=>window._lastIndicatorArrays?.ma5?.length===n,n);
const candles=async()=>f.evaluate(()=>window._lastIndicatorArrays.candles.map((b,i)=>[b.time,b.open,b.high,b.low,b.close,window._chartData[i].volume]));
assert.deepEqual(await candles(),src.map(b=>[b.timestamp_ns/1e9+19800,b.open,b.high,b.low,b.close,b.volume]));
await ma(375);
const save=async name=>p.locator("#D03 iframe").screenshot({path:out+name+".png"});
const info=async()=>f.evaluate(()=>[window._chartData.length,window._lastIndicatorArrays.ma5.at(-1),document.querySelector("#orbWindow").dataset.lines,candleSeries.markers().map(m=>m.text).slice(-3),document.querySelector("#orbFeedback").textContent]);
console.log("prices",await info());
const keys=await f.evaluate(()=>Object.keys(INDICATORS));
const catalog=(await(await p.request.get("http://127.0.0.1:8766/orb/menu")).json()).items;
assert.deepEqual([...keys].sort(),catalog.flatMap(r=>r.original_chart_menu?r.original_chart_menu_ids:[r.id]).sort());
assert.equal(keys.length,126);
await p.getByText("Prior levels",{exact:true}).waitFor();assert.equal((await info())[2],"ORH,ORL,Mid");assert((await info())[3].includes("BREAKOUT_LONG"));
const select=async k=>{await f.evaluate(key=>toggleIndicator(key),k);await f.waitForFunction(()=>!document.querySelector("#orbFeedback").textContent.startsWith("Checking "),null,{timeout:49000});await f.waitForTimeout(180)};
const proof={};
for(const key of ["hp","trendlines","curves","horizontalsr","elliottwave"]){
 await select(key);
 proof[key]=await f.evaluate(k=>{const c={hp:_hpCanvas,trendlines:_trendlinesCanvas,curves:_curvesCanvas,horizontalsr:_hsrCanvas,elliottwave:_ewCanvas}[k];
 const pixels=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
 return {count:JSON.parse(document.getElementById("orbWindow").dataset.patterns)[k],painted:pixels.some((v,i)=>i%4===3&&v>0),notice:document.querySelector("#orbFeedback").textContent}},key);
 console.log(key,proof[key]);await save(key);await select(key)
}
await select("si_cpr");await select("si_chandelier");await select("si_fib");await select("si_hybrid_ml");
const detail=async()=>f.evaluate(()=>({cpr:_lastBasePayload.indicators.si_cpr?.p,lines:_siCprSeries.p?.data().length,markers:candleSeries.markers().map(p=>p.text),noLeak:Object.entries(_lastBasePayload.indicators).filter(([k,v])=>k.startsWith("si_")&&Array.isArray(v)).every(([k,v])=>v.every(pt=>window._chartData[pt.index]?.date===pt.time))}));
proof.current=await detail();console.log(proof.current);await save("restored");
await f.evaluate(()=>_snapshotAndEnterReplay(149));await ma(150);proof.replay=await detail();assert.equal(inputs.at(-1).bars.length,150);assert.equal(inputs.at(-1).previous.length,375);assert(inputs.at(-1).previous.at(-1).date<inputs.at(-1).bars[0].date);console.log(proof.replay);
fs.writeFileSync("../integration-runtime/repair-render.json",JSON.stringify(proof,null,2));assert(proof.current.noLeak&&proof.replay.noLeak);assert.equal(proof.replay.cpr,1394.6);assert.deepEqual(errors,[]);assert(Object.values(proof).every(obs=>obs.painted!==false));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
