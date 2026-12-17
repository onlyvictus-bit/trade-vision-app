// Read the active RELIANCE subscription only. No test market data or subscription changes.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const page=await browser.newPage({viewport:{width:1700,height:1100}});
 page.setDefaultTimeout(23000);
 const errors=[],seen=new Map(),books=new Set();
 page.on("pageerror",e=>errors.push(e.message));
 try{
 await page.route("http://127.0.0.1:8771/**",r=>["status","snapshot","history","options","expiries"].includes(r.request().url().split("/").pop())?r.continue():r.abort());
 page.on("response",async r=>{
  if(!r.url().endsWith("/market/snapshot")||!r.ok())return;
  try{
   const {feed:f,status:s}=await r.json();
   if(s.trading_enabled!==false||!f||!s.instrument)return;
   if(f.book)books.add(JSON.stringify([f.book.bids,f.book.asks]));
   const t=f.ticks.at(-1);
   if(t)seen.set(f.cursor,{id:f.security_id,time:t.time,price:Number(t.price.toFixed(2)),bids:f.book?.bids?.length,asks:f.book?.asks?.length,live:s.live,skew:t.time-s.now});
  }catch{}
 });
 await page.goto("http://127.0.0.1:5197/#orb");
 await page.getByLabel("Timeframe",{exact:true}).selectOption(process.argv.includes('--5m')?'5m':'1m');
 await page.getByRole('button',{name:'Order Flow',exact:true}).click();
 await page.locator('.dh-order').getByText(/Recording RELIANCE/).waitFor();
 const f=page.frameLocator(".dhan-terminal");
 await f.locator(".source-tag").filter({hasText:/DHAN (LIVE|RECORDED)/}).waitFor();
 await page.locator(".dh-gamma .dh-mark").first().waitFor({timeout:16000}).catch(()=>{});
 await page.locator(".dhan-terminal").evaluate(e=>e.scrollIntoView({block:"center"}));
 const frame=await (await page.locator('.dhan-terminal').elementHandle()).contentFrame();
 const layers=await f.locator('[data-layer]').evaluateAll(nodes=>nodes.map(x=>x.dataset.layer));
 assert.equal(layers.length,13);
 const out=process.argv[2]||"stock";
 const rows=[],captures=[];
 const record=process.argv.includes('--capture');
 const prior=await page.locator(".dh-session-strip svg g").count();
 console.log("session candles",prior);
 const gamma=await page.locator('.dh-gamma .dh-mark').allInnerTexts();
 const clip=await page.locator('.dhan-terminal').boundingBox();
 for(let i=0;i<32;i++){
  const row=await frame.evaluate(()=>{
    const q=s=>document.querySelector(s)?.textContent;
    const {nativePocs,...stats}=JSON.parse(document.querySelector('[data-render-summary]').dataset.renderSummary);
    return {source:q('.source-tag'),name:q('.instrument-label strong'),price:Number(q('#lastPrice').replace(/,/g,'')),cvd:q('#cvdValue'),dom:document.querySelectorAll('#domRows .dom-row').length,book:q('#domRows'),stats};
  });
  rows.push(row);
  if(i===1||i===31)await page.locator('.dhan-terminal').screenshot({path:'../../outputs/orb-live-'+out+(i===1?'-before':'')+'.png',timeout:6000});
  if(record){
   const ms=Date.now(),jpeg=await page.screenshot({clip,type:'jpeg',quality:88});
   captures.push([ms,jpeg.toString('base64')]);
   await page.waitForTimeout(Math.max(0,500-Date.now()+ms));
  }else await page.waitForTimeout(420);
 }
 await page.locator('.dhan-flow').screenshot({path:'../../outputs/orb-live-'+out+'-session.png'});
 const actions=[];
 for(const name of layers){
  const b=f.locator('[data-layer="'+name+'"]');
  const pressed=await b.getAttribute('aria-pressed');
  await b.click();const off=await b.getAttribute('aria-pressed');await b.click();
  if(off!==pressed&&await b.getAttribute('aria-pressed')===pressed)actions.push(name);
 }
 const distinct=key=>new Set(rows.map(r=>r[key])).size;
 const s=Array.from(seen.values()),sample=rows.at(-1);
 const report={prior,interval:process.argv.includes('--5m')?'5m':'1m',time:new Date().toISOString(),name:sample.name,source:[...new Set(rows.map(r=>r.source))],price:sample.price,changes:{prices:distinct('price'),books:distinct('book'),cvd:distinct('cvd')},dom:sample.dom,
  stats:Object.fromEntries(Object.keys(sample.stats).map(k=>[k,Math.max(...rows.map(r=>r.stats[k]))])),
  actions,gamma,feed:s.at(-1),depthChanges:books.size,updates:s.length,matchingPrice:rows.filter(r=>s.some(t=>t.price===r.price)).length,samples:rows.length,errors};
 console.log(JSON.stringify(report));
 fs.writeFileSync('../../outputs/orb-live-'+out+'.json',JSON.stringify(report,null,2));
 if(record){
  // Encode only the terminal screenshots, preserving the real time between observations.
  const encoder=await browser.newPage();
  const result=await encoder.evaluate(async frames=>{
   const imgs=await Promise.all(frames.map(async ([,b64])=>{const im=new Image();im.src="data:image/jpeg;base64,"+b64;await im.decode();return im}));
   const canvas=document.createElement("canvas");
   canvas.width=imgs[0].width;canvas.height=imgs[0].height;
   const ctx=canvas.getContext('2d'),stream=canvas.captureStream(8),rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:5500000}),chunks=[];
   rec.ondataavailable=e=>chunks.push(e.data);
   const done=new Promise(resolve=>rec.onstop=resolve);
   rec.start();
   const start=performance.now();
   for(const [i,im] of imgs.entries()){
    await new Promise(r=>setTimeout(r,Math.max(0,frames[i][0]-frames[0][0]-performance.now()+start)));
    ctx.drawImage(im,0,0);
   }
   await new Promise(r=>setTimeout(r,450));rec.stop();await done;
   return new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks))});
  },captures);
  fs.writeFileSync('../../outputs/orb-live-'+out+'.webm',Buffer.from(result,'base64'));
 }
 assert.deepEqual(errors,[]);assert.equal(actions.length,13);
 assert(report.updates>0&&report.matchingPrice>0&&report.changes.books>1);
 assert(rows.every(r=>r.source.includes('LIVE')));
 assert(prior>5&&report.stats.gexProfile>0&&report.stats.candles>report.stats.footprints);
 assert(report.stats.vwapPoints>0&&report.stats.heatSnapshots>0);
 await page.locator('.dh-session-strip svg').click({position:{x:5,y:15}});
 await f.locator("#panLeftButton:disabled").waitFor({timeout:3500});
 await page.getByRole('button',{name:'Follow latest'}).click();
 await f.locator("#panRightButton:disabled").waitFor({timeout:3500});
 console.log('PASS movement, session history, navigation, heatmap, profile and all controls');
 }catch(e){console.error((await page.locator(".dh-order").innerText().catch(()=>"")).slice(-370));throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
