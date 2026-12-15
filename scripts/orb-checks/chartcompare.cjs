const {chromium}=require('playwright'), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log("pageError",e.message));
const errors=[],inputs=[],out="../../outputs/chart/";
p.on("pageerror",e=>errors.push(e.message));
p.on("request",r=>{if(r.url().endsWith("/orb/calculate"))inputs.push(r.postDataJSON());if(r.url().includes("/api/stock/"))errors.push("independent stock read")});
await p.goto(url+"#orb");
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
const op=await b.newPage({viewport:{width:645,height:608}});
const base="http://127.0.0.1:8766/?embed=chart&symbol=";
op.on('pageerror',e=>console.log("original error",e.message));
await op.goto(base+"INFY&interval=5m");
await op.waitForFunction(()=>window._chartData?.length>100&&currentSymbol==="INFY",null,{timeout:90000});console.log("native chart",await op.evaluate(()=>[window._chartData.length,window._chartData.at(-1).date]));
const orig=await op.evaluate(()=>Object.keys(INDICATORS));assert.equal(orig.length,110);assert.deepEqual(orig,keys.slice(0,110));
const payload=await f.evaluate(()=>_lastBasePayload);
await op.route("**/api/stock/RELIANCE/base?*",route=>route.fulfill({json:payload}));
await op.goto(base+"RELIANCE&interval=1m");await op.waitForFunction(()=>window._chartData?.length===375);
assert.deepEqual(await op.evaluate(()=>window._lastIndicatorArrays.candles),await f.evaluate(()=>window._lastIndicatorArrays.candles));
await op.screenshot({path:out+"original.png"});await save("ORB");console.log("native and matching chart OK");
const compare=await b.newPage({viewport:{width:1330,height:675}});
await compare.setContent('<body style="background:#0a0c12;color:#e2e8f0;display:flex;gap:14px;font:16px system-ui;padding:5px">'+['original','ORB'].map((name,i)=>'<section><div style="margin:5px 0 10px">'+(i?'ORB desk · 375 matching candles and ORB levels':'Stock App · same RELIANCE input for comparison')+'</div><img width="645" src="data:image/png;base64,'+fs.readFileSync(out+name+'.png','base64')+'"></section>').join("")+'</body>');await compare.screenshot({path:out+"comparison.png"});
for(const width of [390,320]){
await p.setViewportSize({width,height:830});await p.waitForTimeout(350);console.log("mobile",width,await f.evaluate(()=>[innerWidth,document.body.scrollWidth,document.documentElement.scrollWidth]));assert(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await save("chart-"+width);
await f.locator("#indPanelToggleBar").click();await f.locator("#indPanel.open").waitFor();await f.locator("#indSearch").fill("Bollinger");assert.equal(await f.locator(".ind-card").count(),1);await save("search-"+width);await f.locator("#indPanelToggleBar").click();
}
await p.route("**/orb/calculate",route=>route.fulfill({status:503}),{times:1});
const reload=()=>p.getByText('Reload Chart',{exact:true}).click();await reload();await p.frameLocator("#D03 iframe").getByText(/Indicator data unavailable/).waitFor();
await p.route("**/orb?embed=chart*",route=>route.abort(),{times:1});await reload();await p.getByText(/Chart unavailable. Check/).waitFor({timeout:21000});await reload();const recovered=await frame();await recovered.waitForFunction(()=>window._lastIndicatorArrays.ma5.length===375);
console.log("errors and recovery OK");assert.deepEqual(errors,[])
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
