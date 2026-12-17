// Run against the local desk with an already connected data plan. No credential, feed or trade actions.
const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const p=await browser.newPage({viewport:{width:1470,height:960}});
 const errors=[],calls=[],results=[];
 p.setDefaultTimeout(20000);
 p.on("pageerror",e=>errors.push(e.message));
 p.on("request",r=>{if(r.url().includes("/market/")||r.url().endsWith("paper-guidance/run"))calls.push(r.url().split("/").at(-1))});
 p.on("response",async r=>{if(r.url().endsWith("/market/history")&&r.ok())results.push(await r.json())});
 try{
  await p.goto("http://127.0.0.1:5197/#orb");
  const tf=p.getByLabel("Timeframe",{exact:true}),stock=p.locator("input[aria-label=Instrument]");
  await stock.waitFor();
  const chart=p.frameLocator('#D03 iframe[title^="Stock App"]');
  async function verify(symbol,iv){
   await p.locator(".dh-desk-status strong").filter({hasText:symbol+" · "+iv}).waitFor();
   await p.locator("#D03 p").filter({hasText:symbol}).filter({hasText:"× "+iv}).first().waitFor({timeout:45000});
   const e=await p.locator('#D03 iframe[title^="Stock App"]').elementHandle(),f=await e.contentFrame();
   await f.waitForFunction(([s,i])=>window._chartData?.length>0&&document.querySelector("#orbTF")?.value===i&&document.querySelector("#dispSymbol")?.textContent.includes(s),[symbol,iv]);
   const data=await f.evaluate(()=>window._chartData.map(v=>[v.open,v.high,v.low,v.close,v.volume]));
   const b=results.at(-1);assert.equal(b.instrument.symbol,symbol);
   const session=t=>Math.floor((t+19800)/86400);
   const bars=b.bars.filter(x=>session(x.time)===session(b.bars.at(-1).time));
   const width=parseInt(iv);
   assert.equal(data.length,Math.floor(bars.length/width));
   for(let i=0;i<data.length;i++){
    const part=bars.slice(i*width,i*width+width);
    assert.deepEqual(data[i],[part[0].open,Math.max(...part.map(x=>x.high)),Math.min(...part.map(x=>x.low)),part.at(-1).close,part.reduce((a,x)=>a+x.volume,0)]);
   }
   await f.waitForFunction(n=>window._lastIndicatorArrays?.ma5?.length===n,data.length);
   console.log("PASS",symbol,iv,data.length,"OHLCV and MA5");
   return f;
  }
  const first=await verify("RELIANCE","5m");
  assert.equal(await first.evaluate(()=>Object.keys(INDICATORS).length),126);
  await first.locator("#indPanelToggleBar").click();
  await first.locator(".ind-card[data-key=bb]").click();
  if(await first.locator("#indPanel.open").count())await first.locator("#indPanelToggleBar").click();
  await first.waitForFunction(()=>window._lastIndicatorArrays?.bb_upper?.length===75);
  await p.locator("#D03 .stock-frame").screenshot({path:"../../outputs/orb-dhan-auto/RELIANCE-5m.png"});
  console.log("PASS 126 menu items, Bollinger overlay");

  await first.locator("#orbTF").selectOption("15m");await verify("RELIANCE","15m");
  await stock.fill("INFY");await verify("INFY","15m");
  await tf.selectOption("1m");const f=await verify("INFY","1m");
  await chart.locator("#replayBtn").click();await chart.locator("#mainChart").click({position:{x:240,y:145}});
  await chart.locator("#orbSeek").evaluate(el=>{el.value=99;el.dispatchEvent(new Event("input"))});
  await f.waitForFunction(()=>window._lastIndicatorArrays?.ma5?.length===100);
  assert(await p.locator(".od-go").isDisabled());
  await p.getByRole("button",{name:"Split",exact:true}).click();
  assert.equal(await p.locator('iframe[title*="demo"]').count(),0);
  await p.locator("#D03").getByText(/Depth is hidden during candle replay/).waitFor();
  await p.getByRole("button",{name:"Reload Chart",exact:true}).click();
  await p.locator("#D03").getByText("No matching depth for INFY.").waitFor();
  assert(await p.locator("#D03 .dh-volume i").count()>0);
  await p.setViewportSize({width:390,height:844});
  assert(await p.locator("#D03").evaluate(el=>el.getBoundingClientRect().width<=innerWidth));
  assert.deepEqual(errors,[]);assert(!calls.some(c=>!["status","history","snapshot","options","expiries"].includes(c)));
  console.log("PASS preview replay, no automatic paper action, absence of demo on missing depth, mobile width");
 }catch(e){console.error("desk",await p.locator(".dh-desk-status").allTextContents(),await p.locator("#D03 p").allTextContents(),errors);throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
