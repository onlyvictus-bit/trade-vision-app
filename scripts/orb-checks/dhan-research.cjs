// Reads archived market data only, with no access to accounts or subscriptions.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const page=await browser.newPage({viewport:{width:1680,height:1120}});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 try{
  await page.route("http://127.0.0.1:8771/**",r=>{
   const action=r.request().url().split("/").pop();
   if(action==="status")return r.fulfill({json:{saved:false,connected:false,live:false,trading_enabled:false,generation:0,now:Date.now()/1000},headers:{"access-control-allow-origin":"http://127.0.0.1:5197"}});
   if(!["archive-list","archive-read"].includes(action)){errors.push(action);return r.abort()}
   return r.continue();
  });
  page.setDefaultTimeout(16000);
  await page.goto("http://127.0.0.1:5197/?flow=archive&security=144253&day=2026-12-17#orb");
  const pick=page.getByLabel("Archived session");
  await pick.locator("option").first().waitFor({state:"attached"});
  const opts=await pick.locator("option").allTextContents();
  const idx=opts.findIndex(x=>x.includes("1240 CALL")&&x.includes("2026-12-17"));
  console.log("Sessions",opts.length,opts[idx]);assert(idx>=0);
  assert.equal(await pick.inputValue(),String(idx));
  const button=name=>page.getByRole("button",{name,exact:true});

  const f=page.frameLocator(".dhan-terminal");
  const current=page.getByLabel("Archive option analytics");
  await f.locator("#lastPrice").waitFor();
  await current.getByText(/Call wall/).waitFor();
  await f.locator("#gexStatus").filter({hasText:/Archived stock GEX/}).waitFor();
  console.log((await current.innerText()).slice(0,440));
  const pane=page.getByRole("region",{name:"Research replay"});
  const heat=page.locator('summary').filter({hasText:'Raw depth heatmap'});
  await heat.click();
  assert(await page.getByLabel('Raw depth history at replay cursor').evaluate(el=>el.getContext('2d').getImageData(86,0,990,149).data.some(x=>x!==0)));
  await heat.click();
  const stats=()=>f.locator('[data-render-summary]').evaluate(el=>JSON.parse(el.dataset.renderSummary));
  const endStats=await stats();
  console.log("Rendered heat",endStats.denseHeatSnapshots,"candles",endStats.candles,"GEX profile",endStats.gexProfile);
  assert(endStats.denseHeatSnapshots>0&&endStats.candles>0&&endStats.gexProfile>0);
  await pane.screenshot({path:"../../outputs/orb-replay-updated.png"});
  await button("Expand chart").click();
  await page.locator(".dh-terminal-wide").screenshot({path:"../../outputs/orb-replay-heat.png"});
  await button("Restore chart").click();
  const fullDownload=page.waitForEvent("download");
  await button("Download replay JSON").click();
  const full=await fullDownload;
  const saved=JSON.parse(fs.readFileSync(await full.path(),"utf8"));
  assert(saved.books.length&&saved.ticks.length&&saved.chains.length&&saved.bars.length);
  console.log("Export",saved.books.length,saved.ticks.length,saved.chains.length,saved.bars.length);
  await full.saveAs("../../outputs/RELIANCE-1240-CALL-2026-12-17.json");
  const downloaded=page.waitForEvent("download");
  await button("Download backtest CSV").click();
  const dl=await downloaded;const csv=fs.readFileSync(await dl.path(),"utf8").trim().split(/\r?\n/);
  for(const row of csv.slice(1)){
   const c=row.split(",");
   assert(Number(c[7])<=Number(c[6]));
   assert(Math.abs(Number(c[8]))<=Number(c[7]));
   if(c[9])assert(Date.parse(c[9])<Date.parse(c[0])+60000);
  }
  await dl.saveAs("../../outputs/RELIANCE-1240-CALL-2026-12-17.csv");
  assert(csv.length>60);assert.equal(csv[1].split(",")[9],"");assert(csv.at(-1).split(",")[9]);
  await button("Inspect saved chain").click();
  assert(await current.locator("tbody tr").count()>5);
  await button("Hide chain").click();
  await f.locator("#resetButton").click();
  await current.getByText(/No saved option chain/).waitFor();
  await f.locator("#gexStatus").filter({hasNotText:/Archived stock GEX/}).waitFor();
  assert(!(await stats()).denseHeatSnapshots);
  await f.locator("#stepButton").click();
  await f.locator("#replayPosition").filter({hasText:/^2\s*\//}).waitFor();
  await f.locator("#playButton").click();
  await f.locator("#replayPosition").filter({hasText:/^[34]\s*\//}).waitFor();
  await f.locator("#latestButton").click();
  await current.getByText(/Call wall/).waitFor();
  await page.setViewportSize({width:390,height:850});
  assert(await pane.evaluate(e=>e.scrollWidth<=e.clientWidth+2),"mobile overflow");
  await pick.selectOption(String(opts.findIndex(x=>x.includes("2026-12-17")&&x.endsWith("2885"))));
  await button("Load replay").click();
  await f.locator(".instrument-label strong").getByText("RELIANCE",{exact:true}).or(f.locator(".instrument-label strong").filter({hasText:/^RELIANCE$/})).first().waitFor();
  for(let n=0;n<opts.length;n++){
   await pick.selectOption(String(n));
   await button("Load replay").click();
   await f.locator("#lastPrice").filter({hasText:/[0-9]/}).waitFor();
   if(!opts[n].startsWith("2026-12-17"))await current.getByText(/No saved option chain/).waitFor();
  }
  console.log("Rendered",opts.length,"sessions");
  assert.deepEqual(errors,[]);
  console.log("PASS offline archive, stock, option, Greek table, GEX, earlier cutoff, step, play, latest, CSV and mobile");
 }catch(e){console.error(errors,(await page.locator("#D03").innerText().catch(()=>"")).slice(-450));throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
