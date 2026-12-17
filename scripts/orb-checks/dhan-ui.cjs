// Dhan requests are intercepted before using fixture credentials. MOCK guidance and Stock App are real local services.
const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 const p=await b.newPage({viewport:{width:1450,height:960}});
 const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.log("page error",e.message.slice(0,160))});
 p.setDefaultTimeout(12000);
 try{
 const url="http://127.0.0.1:5197/";

 const btn=name=>p.getByRole("button",{name,exact:true});


 const response=await p.request.get(url+"api/v1/behavior/data/local/reliance-1m/preview?rows=800&position=tail&persist_snapshot=false");
 const source=(await response.json()).data.series.bars.slice(-750);
 const bars=source.map(r=>({...r,time:r.timestamp_ns/1e9}));
 const stock={symbol:"RELIANCE",security_id:"2885",tick_size:.1};
 const now=Math.floor(Date.now()/1000);
 let status={saved:false,connected:false,live:false,generation:1,now,trading_enabled:false};
 const ticks=Array.from({length:40},(_,i)=>({time:bars.at(-1).time-390+i*10,price:100+i%5,quantity:3,volume:500+i*3,
  bids:[{price:99.9+i%5,quantity:15,orders:2}],asks:[{price:100.1+i%5,quantity:6,orders:1}]}));
 const result={instrument:stock,generation:1,received_at:now};
 const actions=[];
 await p.route("http://127.0.0.1:8771/**",async route=>{
  const r=route.request(),action=r.url().split("/").at(-1);
  const x=r.postDataJSON();actions.push(action);
  assert.equal(r.headers()["x-trade-vision"],"market-data");
  if(action==="save"){
   assert.equal(x.token,"fixture-only-credential");
   status={...status,saved:true,masked_id:"••••5678",connected:true,plan:true,expires_at:now+3500};
  }
  if(action==="start")status={...status,live:true,feed_state:"CONNECTED",last_tick:now,instrument:stock};
  if(action==="stop")status={...status,live:false,instrument:null};
  if(action==="disconnect")status={...status,connected:false,plan:null};
  if(action==="remove")status={saved:false,connected:false,live:false,generation:2,now,trading_enabled:false};
  if(action==="history"&&x.symbol==="LATE"){
   await new Promise(resolve=>setTimeout(resolve,850));
  }
  const bodies={history:{...result,bars,total:750},expiries:{...result,expiries:["2027-01-01"]},
   options:{...result,options:{expiry:x.expiry,net_gex_estimate:50000,assumptions:["Fixture"],spot:100,contracts:[{strike:100,side:"CALL",lot_size:500,open_interest:50,gamma:.02,implied_volatility:19,gex_estimate:50000}]}},
   snapshot:{status,feed:{...stock,ticks,bars:[],forming:{close:123.45,volume:7}}},recordings:{...result,ticks}};
  if(action==="history"&&x.symbol==="GAP")bodies.history={...result,instrument:{...stock,symbol:"GAP"},bars:bars.filter((_,i)=>i!==375).map(v=>({...v,symbol:"GAP"})),total:749};
  if(action==="history"&&x.symbol==="FAIL")return route.fulfill({status:400,json:{error:"No session available."},headers:{"access-control-allow-origin":url.slice(0,-1)}});
  await route.fulfill({json:bodies[action]||status,headers:{"access-control-allow-origin":url.slice(0,-1)}});
 });
 await p.goto(url+"#orb");
 await btn("Dhan API Settings").waitFor();
 await p.waitForFunction(()=>!document.querySelector(".dh-badge").textContent.includes("Service offline"));
 await btn("Dhan API Settings").click();
 await p.getByPlaceholder("Enter once").fill("12345678");
 const token=p.getByPlaceholder("Paste new token here");
 await token.fill("fixture-only-credential");
 assert(await btn("🔒 Real trading disabled").isDisabled());
 await btn("Save & Connect").click();
 assert.equal(await token.inputValue(),"");
 await p.getByText("••••5678",{exact:true}).waitFor();
 assert(!(await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.body.innerText]))).includes("fixture-only-credential"));
 await btn("Test Connection").click();
 await btn("Close Dhan settings").click();
 await p.locator(".dh-tray>summary").click();
 await p.getByLabel("Dhan session",{exact:true}).fill(new Date((bars.at(-1).time+19800)*1000).toISOString().slice(0,10));
 await p.getByLabel("Timeframe",{exact:true}).selectOption("1m");
 await p.getByText(/750 closed bars/).first().waitFor();
 assert(await btn("Use closed bars in ORB").isEnabled());
 await p.locator("#D03 iframe[title^='Stock App']").waitFor();
 const run=p.waitForResponse(r=>r.url().endsWith("/paper-guidance/run"),{timeout:65000});
 await p.locator(".od-go").click();
 assert((await run).ok());
 const frame=await p.locator('#D03 iframe[title^="Stock App"]').elementHandle().then(e=>e.contentFrame());
 await frame.waitForFunction(()=>window._chartData?.length===375);
 assert.deepEqual(await frame.evaluate(()=>window._chartData.map(x=>[x.open,x.high,x.low,x.close,x.volume])),bars.slice(-375).map(x=>[x.open,x.high,x.low,x.close,x.volume]));
 await frame.locator("#replayBtn").click();await frame.locator("#mainChart").click({position:{x:260,y:180}});
 await frame.locator("#orbSeek").evaluate(el=>{el.value=149;el.dispatchEvent(new Event("input"))});
 await frame.waitForFunction(()=>window._lastIndicatorArrays?.ma5?.length===150);
 console.log("PASS closed bars, paper guidance, chart and replay indicator");
 await btn("Reload Chart").click();
 await p.locator("#D03 iframe[title^='Stock App']").waitFor();
 await btn("Find expiries").click();await btn("Load option chain").click();
 await p.locator(".dh-tray .dh-table").getByText("CALL").waitFor();
 await btn("Start live & record").click();
 await p.getByText(/Forming · ₹123/).waitFor({timeout:22000});
 await btn("Load recorded depth").click();
 await btn("Order Flow").click();await btn("Dhan depth").click();await btn("Recorded replay").click();
 const flow=p.frameLocator('iframe[title="Dhan recorded Order Flow terminal"]');
 await flow.locator(".instrument-label strong").getByText("RELIANCE").or(flow.locator(".instrument-label strong").filter({hasText:"RELIANCE"})).first().waitFor();
 assert.equal(await flow.locator("[data-layer]").count(),13);
 await flow.locator("#playButton").click();
 await btn("Stop feed").click();
 await btn("Candles").click();
 const stockInput=p.locator("input[aria-label=Instrument]");
 const late=p.waitForRequest(r=>r.url().endsWith("/market/history")&&r.postDataJSON().symbol==="LATE");
 await stockInput.fill("LATE");await late;
 await stockInput.fill("GAP");
 await p.locator(".dh-desk-status").getByText(/Incomplete session/).waitFor();
 assert(await p.locator(".od-go").isDisabled());
 await stockInput.fill("FAIL");
 await p.locator(".dh-desk-status").getByText(/No session available/).waitFor();
 assert.equal(await p.locator("#D03 iframe").count(),0);
 await stockInput.fill("MISMATCH");
 await p.locator(".dh-desk-status").getByText(/Session changed/).waitFor();
 assert.equal(await p.locator("#D03 iframe").count(),0);
 await stockInput.fill("RELIANCE");
 await p.locator("#D03 iframe[title^='Stock App']").waitFor();
 console.log("PASS late result, opening gap, failed request, wrong symbol and recovery");
 await p.setViewportSize({width:390,height:844});
 await btn("Dhan API Settings").click();
 assert(await p.locator("dialog.dh-settings").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await btn("Disconnect").click();
 p.once("dialog",di=>di.accept());
 await btn("Remove Credentials").click();await p.getByText("Not saved",{exact:true}).waitFor();
 assert(actions.includes("remove"));assert.deepEqual(errors,[]);
 console.log("PASS desktop, mobile, token clearing, local service, options, depth, 13 layers and disconnect");
 }catch(e){console.log((await p.locator("body").innerText()).slice(0,1100));throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
