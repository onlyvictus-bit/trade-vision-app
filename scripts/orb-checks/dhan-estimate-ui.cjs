// Existing Dhan service, market data reads only. Prefer real closed candles and explicitly check what the frame drew.
const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const p=await browser.newPage({viewport:{width:1660,height:1050}});
 p.setDefaultTimeout(22000);
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 try{
 // Test-only responses stay in this browser context. Never overwrite real-data screenshots.
 const fixture=process.argv.includes("--fixture");
 const now=Date.parse("2026-12-16T17:00:00+05:30")/1000;
 if(fixture)await p.clock.setFixedTime(now*1000);
 await p.route("http://127.0.0.1:8771/**",r=>{
  if(fixture){
   const action=r.request().url().split("/").pop(),req=r.request().postDataJSON();
   const respond=json=>r.fulfill({json,headers:{"access-control-allow-origin":"http://127.0.0.1:5197"}});
   if(action==="status")return respond({saved:true,connected:true,plan:true,now,live:false,expires_at:now+36000,generation:1,trading_enabled:false,feed_state:"DISCONNECTED"});
   const stock={symbol:"RELIANCE",exchange_segment:"NSE_EQ",security_id:"2885",tick_size:.1};
   const data={instrument:stock,received_at:now,generation:1};
   const expiry="2026-12-29";
   if(action==="expiries")return respond({...data,expiries:[expiry]});
   if(action==="options")return respond({...data,options:{expiry,spot:1240,assumptions:[],net_gex_estimate:0,
    contracts:Array.from({length:21},(_,i)=>["CALL","PUT"].map((side,j)=>({side,strike:1140+10*i,security_id:String(144233+2*i+j),contract_verified:true,
      lot_size:500,open_interest:100+(j?20-i:i)*200,implied_volatility:18,gamma:.02,gex_estimate:0}))).flat()}});
   if(action==="history"){
    const option=!!req.expected_id, scale=option ? .05 : .1;
    const bars=Array.from({length:375},(_,i)=>{
     const y=(option?20:1240)+scale*(Math.floor(i/5)%6),up=Math.floor(i/5)%2;
     // Option only: heavy activity at the upper edge followed by a lower close.
     if(option&&i===370)return {time:now-27900+60*i,open:20.55,high:20.6,low:20.55,close:20.6,volume:70000};
     return {time:now-27900+60*i,open:y,high:y+8*scale,low:y-8*scale,close:y+(up?7:-7)*scale,volume:5000+i};
    });
    const instrument=option?{...stock,exchange_segment:"NSE_FNO",underlying_security_id:"2885",security_id:req.expected_id,expiry,strike:req.strike,side:req.side,tick_size:scale}:stock;
    return respond({...data,instrument,bars,total:bars.length});
   }
   errors.push("unexpected fixture request");return r.abort();
  }
  if(["status","history","snapshot","options","expiries"].includes(r.request().url().split("/").pop()))return r.continue();
  errors.push("unexpected action");return r.abort();
 });
 const btn=name=>p.getByRole("button",{name,exact:true});
 await p.goto("http://127.0.0.1:5197/#orb");
 await p.locator("#D03 p").filter({hasText:"× "}).first().waitFor();
 await btn("Order Flow").click();
 await btn("Estimated from candles").waitFor({timeout:4500});
 const chart=p.frameLocator(".dhan-terminal");
 async function inspect(file){
  await chart.locator(".source-tag").filter({hasText:"ESTIMATED"}).waitFor();
  await p.locator(".dh-gamma .dh-mark").first().waitFor();
  await p.locator(".dhan-flow").evaluate(el=>el.scrollIntoView({block:"center"}));await p.waitForTimeout(750);
  const metrics=await chart.locator("body").evaluate(b=>({count:JSON.parse(b.querySelector("[data-render-summary]").dataset.renderSummary).heatSnapshots,stats:b.querySelector("[data-render-summary]").dataset.renderSummary,rows:b.querySelectorAll("#domRows .dom-row").length,cvd:b.querySelector("#cvdValue").innerText}));
  const {nativePocs,...rendered}=JSON.parse(metrics.stats);
  console.log(fixture?"fixture":"Dhan",file,rendered,metrics.rows,metrics.cvd);
  if(fixture)assert.equal(rendered.absorption>0,file.includes("option"));
  assert(rendered.gexProfile>0);
  assert.equal(rendered.gexLevels,0);
  assert.equal(await chart.locator('[data-layer="absorption"]').getAttribute('data-hits'),String(rendered.absorption));
  assert(rendered.gexCurvePoints>0);
  if(fixture)assert(rendered.stacked>0&&rendered.imbalanceRows>0);
  for(const [key,count] of [["stacked",rendered.stacked],["imbalance",rendered.imbalanceRows]]){
   assert.equal(await chart.locator('[data-layer="'+key+'"]').getAttribute("data-hits"),String(count));
  }
  await chart.locator('[data-layer="gex"]').click();
  assert.equal(JSON.parse(await chart.locator("[data-render-summary]").getAttribute("data-render-summary")).gexProfile,0);
  await chart.locator('[data-layer="gex"]').click();
  assert(Number(metrics.count)>0&&metrics.rows>0&&metrics.cvd!=="—");
  assert(JSON.parse(metrics.stats).footprints>0);
  assert.equal(await chart.locator("[data-layer]").count(),13);
  assert.equal(await chart.locator(".dom-title").getByText(/PULL|STACK/).count(),0);
  await p.screenshot({path:"../../outputs/"+(fixture?"fixture-":"")+file+".png"});
  await chart.locator('[data-layer="heatmap"]').click();
  assert.equal(JSON.parse(await chart.locator("[data-render-summary]").getAttribute("data-render-summary")).heatSnapshots,0);
  await chart.locator('[data-layer="heatmap"]').click();
  await chart.locator("#resetButton").click();
  assert.match(await chart.locator("#replayPosition").innerText(),/^1\s*\//);
  assert.equal(JSON.parse(await chart.locator("[data-render-summary]").getAttribute("data-render-summary")).gexProfile,0);
  await chart.locator("#stepButton").click();
  assert.match(await chart.locator("#replayPosition").innerText(),/^2\s*\//);
  await chart.locator("#latestButton").click();
 }
 await inspect("orb-stock-estimated");
 await btn("Candles only").click();
 await chart.locator(".source-tag").filter({hasText:"CANDLES ONLY"}).waitFor();
 await btn("Estimated from candles").click();
 await p.getByLabel("Flow market").selectOption("option");
 await btn("Get contracts").click();
 await chart.locator(".instrument-label strong").filter({hasText:"CALL"}).waitFor();
 await inspect("orb-option-estimated");
 await p.setViewportSize({width:390,height:850});
 assert(await p.locator(".dhan-flow").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 assert.deepEqual(errors,[]);
 console.log("PASS historical estimate, candle-only switch, both stocks and options, heat toggle, replay and mobile");
 }catch(e){console.error(errors.slice(0,3));throw e}finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
