// Verifies the parent-to-Stock-App initial interval message. No market data or broker calls.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");

async function observedInterval(page,initialInterval,complete=true){
 return page.evaluate(async ({initialInterval,complete})=>{
  const token=crypto.randomUUID();
  const start=Date.parse("2026-12-16T09:15:00+05:30");
  const one=Array.from({length:375},(_,index)=>({
   ms:start+index*60000,open:100+index,high:101+index,low:99+index,close:100.5+index,volume:1000+index,
  }));
  const aggregate=(width)=>Array.from({length:375/width},(_,index)=>{
   const group=one.slice(index*width,(index+1)*width);
   return {ms:group[0].ms,open:group[0].open,high:Math.max(...group.map(bar=>bar.high)),
    low:Math.min(...group.map(bar=>bar.low)),close:group.at(-1).close,volume:group.reduce((sum,bar)=>sum+bar.volume,0)};
  });
  const series={"1m":one,"5m":aggregate(5),"15m":aggregate(15)};
  if(!complete)series[initialInterval]=series[initialInterval].slice(0,-1);
  const payload={symbol:"RELIANCE",identity:"initial-interval-test-"+token,cutoff:start+375*60000,
    series,previous:null,lines:[],initialInterval};
  const frame=document.createElement("iframe");
  frame.src="http://127.0.0.1:8766/orb?embed=chart&parent="+encodeURIComponent(location.origin)+"#"+token;
  document.body.append(frame);
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>finish(new Error("Timed out waiting for chart interval")),20000);
   function finish(value){clearTimeout(timeout);removeEventListener("message",listen);frame.remove();value instanceof Error?reject(value):resolve(value)}
   function listen(event){
    if(event.origin!=="http://127.0.0.1:8766"||event.data?.token!==token)return;
    if(event.data.type==="ready")frame.contentWindow.postMessage({type:"snapshot",token,payload},event.origin);
    if(event.data.type==="interval")finish({type:"interval",value:event.data.tf});
    if(event.data.type==="failed")finish({type:"failed"});
   }
   addEventListener("message",listen);
  });
 },{initialInterval,complete});
}

(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const page=await browser.newPage();
 try{
  await page.goto("http://127.0.0.1:5197/");
  for(const initialInterval of ["1m","5m","15m"]){
   assert.deepEqual(await observedInterval(page,initialInterval),{type:"interval",value:initialInterval});
  }
  assert.deepEqual(await observedInterval(page,"5m",false),{type:"failed"});
  console.log("PASS initial chart intervals and incomplete-candle rejection");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
