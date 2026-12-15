const {chromium}=require('playwright'), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log("pageError",e.message));
const result={};await p.goto(url+"#orb");const go=p.locator('.od-go');await go.waitFor();const preview="**/local/reliance-1m/preview?**";
for(const test of ["Empty","Wrong instrument","Unverified","Timeout"]){
 await p.route(preview,async r=>{if(test==="Timeout"){await new Promise(resolve=>setTimeout(resolve,16500));return r.abort().catch(()=>{})}const res=await r.fetch(),json=await res.json();if(test==="Empty")json.data.series.bars=[];if(test==="Wrong instrument")json.data.series.symbol="SOMEOTHER";if(test==="Unverified")json.data.safe_for_research=false;await r.fulfill({json})},{times:1});
 await go.click();await p.waitForFunction(()=>document.querySelector('.od-alert')&&document.querySelector('.od-go').textContent==='Run paper guidance',null,{timeout:23000});assert.equal(await p.locator("#D03 iframe").count(),0);assert(await p.locator("#V01 .orb-panel-pad>button").isDisabled());result[test]=true;
}
await go.click();await p.waitForFunction(()=>document.querySelector(".od-signals strong")?.textContent==="WATCH",null,{timeout:20000});result.recovery=true;assert.equal(await p.locator(".od-alert").count(),0);
await p.route("**/paper-guidance/run",async r=>{const json=await (await r.fetch()).json();json.data.orb_ticket.source_snapshot_hash="0".repeat(64);await r.fulfill({json})},{times:1});await go.click();await p.locator(".od-alert").filter({hasText:/mismatch/}).waitFor();assert(await p.locator("#V01 .orb-panel-pad>button").isDisabled());result.changedTicket=true;
console.log(result);fs.writeFileSync("../integration-runtime/negative.json",JSON.stringify(result,null,2))
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
