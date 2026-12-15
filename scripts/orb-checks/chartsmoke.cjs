const {chromium}=require('playwright'), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log("pageError",e.message));
const errors=[],inputs=[],out="../../outputs/chart/";
p.on("pageerror",e=>errors.push(e.message));
p.on("request",r=>{if(r.url().endsWith("/orb/calculate"))inputs.push(r.postDataJSON());if(r.url().includes("/api/stock/"))errors.push("independent stock read")});
await p.goto(url+"#orb");
await p.getByLabel("Saved history").selectOption("800");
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

await p.locator("#D03").getByText("Prior levels",{exact:true}).waitFor();const report={};
for(const row of catalog.filter(r=>!["si_pta_cdl","si_flowscope"].includes(r.id))){
 const k=row.original_chart_menu_ids[0]||row.id;const start=errors.length;
 const select=async()=>{await f.evaluate(key=>toggleIndicator(key),k);await f.waitForFunction(()=>!document.querySelector("#orbFeedback").textContent.startsWith("Checking "),null,{timeout:50000})};
 if(k!=="ma")await select();
 report[row.id]=await f.evaluate(k=>({active:INDICATORS[k].active,notice:document.querySelector("#orbFeedback").textContent,panes:[...document.querySelectorAll("[id^=osc-panel-]")].map(e=>e.id),patterns:JSON.parse(document.getElementById("orbWindow").dataset.patterns),cpr:Object.values(_siCprSeries).filter(s=>s.data().length>0).length,markers:candleSeries.markers().length,lines:document.getElementById("orbWindow").dataset.lines,curves:document.getElementById("orbWindow").dataset.curves,returned:Object.keys(_lastBasePayload.indicators)}),k);
 if(k!=="ma")await select();
 if(["hp","curves","horizontalsr","trendlines","elliottwave"].includes(k)){
   assert(report[row.id].patterns[k]>0,k);
   assert.equal(await f.evaluate(k=>JSON.parse(document.getElementById("orbWindow").dataset.patterns)[k],k),0);
 }
 report[row.id].errors=errors.slice(start);
 if(report[row.id].notice||report[row.id].errors.length)console.log(k,report[row.id].notice,errors.slice(start));
 fs.writeFileSync("../integration-runtime/chart-smoke.json",JSON.stringify(report,null,2));
}
console.log("items",Object.keys(report).length,"errors",errors.length);assert.equal(Object.keys(report).length,124);assert.deepEqual(errors,[])
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
