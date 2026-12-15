const {chromium}=require('playwright'), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log("pageError",e.message));
const checks={};await p.goto(url+"#orb");await p.getByLabel("Find topic").selectOption("V02");let sid;
for(const [label,route] of [["Start Seeded Replay","start"],["Pause","pause"],["Play","play"],["Step 1","step"],["Step 5","step"],["Seek Start","seek"],["Seek End","seek"]]){
 const result=p.waitForResponse(r=>r.url().endsWith("/replay/"+route));await p.locator("#V02").getByRole("button",{name:label,exact:true}).click();const res=await result;assert(res.ok());const d=(await res.json()).data;sid??=d.session_id;assert.equal(d.session_id,sid);await p.waitForFunction(t=>document.querySelector("#V02").innerText.includes(String(t)),d.current_timestamp_ns);checks[label]=d.state}
await p.getByLabel("Find topic").selectOption("R01");
await p.getByLabel("Research from").fill("2026-03-16");await p.getByLabel("Research through").fill("2026-03-20");let last;
p.on("response",async r=>{if(r.url().includes('/timing-research/jobs/'))last=(await r.json()).data});
await p.getByRole("button",{name:"Run Timing Research"}).click();
await p.locator("#R01 a[download],#R01 a[href*=export]").first().waitFor({timeout:80000});await p.waitForTimeout(300);
checks.timing=last?.status;checks.timingSymbols=last?.result?.symbols_completed;checks.rows=last?.result?.rows?.length;console.log(checks);
const download=await p.locator("#R01 a[href*=export]").getAttribute('href');const csv=await p.request.get(url.slice(0,-1)+download);assert(csv.ok());checks.csvHasSymbol=(await csv.text()).includes("RELIANCE");
await p.getByLabel("Find topic").selectOption("R04");await p.getByText("Refresh runs",{exact:true}).click();await p.locator("#R04").getByText(new RegExp(last.result.run_id)).first().waitFor();checks.savedRun=true;console.log(checks);fs.writeFileSync("../integration-runtime/labs.json",JSON.stringify(checks,null,2))
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
