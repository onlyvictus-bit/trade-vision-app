// Read-only observation of the active, already approved RELIANCE call. No subscription writes.
const assert=require("node:assert/strict"),{chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const p=await browser.newPage({viewport:{width:1620,height:980}});
 const errors=[],seen=new Set(),revisions=new Set(),states=new Set(),quotes=new Set();
 p.on("pageerror",e=>errors.push(e.message));
 try{
  p.setDefaultTimeout(30000);
  await p.route("http://127.0.0.1:8771/**",r=>["status","snapshot","history","options","expiries","archive-read"].includes(r.request().url().split("/").pop())?r.continue():r.abort());
  p.on("response",async r=>{
   if(!r.url().endsWith("market/snapshot")||!r.ok())return;
   try{
    const {status:s,feed:f}=await r.json();
    if(s.trading_enabled!==false||f.security_id!=="144253")errors.push("Wrong instrument or mode");
    if(f.history_revision)revisions.add(f.history_revision);
    if(f.book)seen.add(f.book.observed_at);
   }catch{}
  });
  await p.goto("http://127.0.0.1:5197/?flow=live#orb");
  await p.getByLabel("Timeframe",{exact:true}).selectOption("1m");
  const f=p.frameLocator(".dhan-terminal");
  await f.locator(".instrument-label strong").filter({hasText:"1240 CALL"}).waitFor();
  const expand=p.getByRole("button",{name:"Expand chart",exact:true});
  await expand.click();
  const shell=p.locator(".dh-terminal-wide");
  assert((await shell.boundingBox()).width>1500);
  const bars=new Set(),dom=new Set(),px=new Set();
  for(let i=0;i<135;i++){
   const data=await f.locator("[data-render-summary]").evaluate(el=>({
    price:document.querySelector("#lastPrice").textContent,
    dom:document.querySelector("#domRows").textContent,stats:JSON.parse(el.dataset.renderSummary)}));
   states.add(await p.getByRole("button",{name:"Dhan API Settings"}).innerText());
   const q=p.getByLabel("Latest received quotes");
   if(await q.count())quotes.add(await q.innerText());
   dom.add(data.dom);px.add(data.price);
   bars.add(await p.locator(".dh-session-strip svg g").count());
   if(i===12)await shell.screenshot({path:"../../outputs/ORB-option-live.png"});
   if(bars.size>=2&&revisions.size>=2&&dom.size>5&&i>=14)break;
   await p.waitForTimeout(1000);
  }
  console.log(JSON.stringify({bars:[...bars],states:[...states],prices:px.size,books:dom.size,quoteUpdates:quotes.size,depthSeconds:seen.size,historyRevisions:revisions.size,errors}));
  assert.equal(errors.length,0);assert(bars.size>1&&revisions.size>1&&dom.size>5&&quotes.size>5);
  await p.getByRole("button",{name:"Restore chart"}).click();
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
