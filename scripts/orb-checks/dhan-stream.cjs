// Intercept all companion calls. Verify the Dhan chart and side book in ORB using deterministic market-hour observations.
const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const p=await browser.newPage({viewport:{width:1512,height:970}});
 const errors=[], starts=[];p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(16000);
 try{
  const now=Date.parse("2026-12-16T10:20:00+05:30")/1000;
  await p.clock.setFixedTime(now*1000);
  const stock={symbol:"RELIANCE",exchange_segment:"NSE_EQ",security_id:"2885",depth_level:20,tick_size:0.1};
  let i=stock,last=now,cursor=0,stale=false;
  const chain={expiry:"2026-12-29",spot:1241,assumptions:[],net_gex_estimate:0,
   contracts:["CALL","PUT"].map((side,n)=>({side,strike:1240,security_id:String(144253+n),contract_verified:true,lot_size:500,open_interest:20,implied_volatility:18,gamma:0.1,gex_estimate:0}))};
  await p.route("http://127.0.0.1:8771/**",async route=>{
   const r=route.request(),action=r.url().split("/").pop(),x=r.postDataJSON();
   const respond=json=>route.fulfill({json,headers:{"access-control-allow-origin":"http://127.0.0.1:5197"}});
   if(action==="start"){
    starts.push(x);
    i={...stock,...x,security_id:x.expected_id,exchange_segment:"NSE_FNO",underlying_security_id:"2885",tick_size:.05};
    cursor=0;
   }
   const status={saved:true,connected:true,live:!stale,plan:true,now,expires_at:now+19000,generation:1,trading_enabled:false,feed_state:stale?"STALE":"CONNECTED",last_tick:last,instrument:i};
   if(["status","start"].includes(action))return respond(status);
   const data={instrument:stock,received_at:now,generation:1};
   if(action==="history")return respond({...data,total:65,bars:Array.from({length:65},(_,k)=>({time:now-3900+k*60,open:1198,high:1210,low:1197,close:1201,volume:1000}))});
   if(action==="expiries")return respond({...data,expiries:[chain.expiry]});
   if(action==="options")return respond({...data,options:chain});
   assert.equal(action,"snapshot");
   const stream_id=i.security_id,incremental=x.stream_id===stream_id&&x.cursor===cursor;
   const bookRows=(dir,n)=>Array.from({length:n},(_,k)=>({price:(i===stock?1200:40)+dir*(k+1)*.1,orders:3,quantity:500-k}));
   const ticks=Array.from({length:incremental?1:3},(_,k)=>({time:incremental?last:last-(2-k)*300,price:(i===stock?1200:40)+((cursor+k)%12)/10,
     volume:100+cursor+k,quantity:1,bids:bookRows(-1,5),asks:bookRows(1,5)}));
   cursor+=ticks.length;
   return respond({status,feed:{...i,stream_id,cursor,incremental,ticks,bars:[],forming:null,depth_state:"RECEIVED",
    book:{level:i.depth_level,security_id:i.security_id,exchange_segment:i===stock?1:2,observed_at:now,bids:bookRows(-1,i.depth_level),asks:bookRows(1,i.depth_level)}}});
  });
  await p.goto("http://127.0.0.1:5197/#orb");
  const btn=name=>p.getByRole("button",{name,exact:true});
  await p.getByLabel("Instrument",{exact:true}).waitFor();
  await btn("Order Flow").click();
  const f=p.frameLocator('iframe[title="Dhan live Order Flow terminal"]');
  await f.locator(".source-tag").filter({hasText:"DHAN LIVE"}).waitFor();
  const body=await f.locator("body").innerText();
  assert.equal((await f.locator(".symbol-circle").innerText()).trim(),"NSE");
  assert(!/ES1!|SIMULATED DATA|DEMO SESSION|Imported replay/i.test(body));
  assert.equal(await p.locator(".dh-book tbody tr").count(),20);
  await f.locator("#gexStatus").filter({hasText:/estimated GEX/}).waitFor();
  await p.locator(".dhan-terminal").evaluate(e=>e.scrollIntoView({block:"center"}));await p.waitForTimeout(1300);
  await p.screenshot({path:"../../outputs/dhan-injected-stream.png"});
  assert.equal(await f.locator("#importFile").isDisabled(),true);
  assert((await f.locator("#domRows").innerText()).length>10);
  const fr=await p.locator(".dhan-terminal").elementHandle().then(e=>e.contentFrame());
  await fr.evaluate(()=>window.__before=document.getElementById("lastPrice").textContent);
  await fr.waitForFunction(()=>window.__before&&document.getElementById("lastPrice").textContent!==window.__before,undefined,{timeout:8000,polling:150});
  assert(await f.locator("#playButton").isDisabled());
  stale=true;
  await p.frameLocator('iframe[title="Dhan recorded Order Flow terminal"]').locator(".source-tag").filter({hasText:"RECORDED"}).waitFor();
  stale=false;
  await p.getByLabel("Flow market").selectOption("option");await btn("Get contracts").click();
  await p.getByLabel("Option side").selectOption("PUT");await p.getByLabel("Depth levels").selectOption("200");
  await p.getByRole("button",{name:/Switch to RELIANCE .* PUT · 200/}).click();
  await f.locator(".instrument-label strong").filter({hasText:"1240 PUT"}).waitFor();
  assert.equal(starts[0].expected_id,"144254");assert.equal(starts[0].depth_level,200);
  assert.equal(await p.locator(".dh-book tbody tr").count(),200);
  await p.getByLabel("Instrument",{exact:true}).fill("INFY");
  await p.getByText("No matching depth for INFY.",{exact:true}).waitFor();
  assert.equal(await p.locator(".dhan-terminal").count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS same-second updates in same iframe, stale transition, stock 20 to option 200 and wrong-stock clearing");
 }catch(e){console.log(errors,(await p.locator("#D03").innerText()).slice(0,680));throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
