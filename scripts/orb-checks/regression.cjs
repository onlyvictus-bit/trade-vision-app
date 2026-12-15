const {chromium}=require('playwright'), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log("pageError",e.message));
const checks={scope:"Existing workspace rendering and navigation. Non-core background requests suppressed, no external providers."},errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.route(url+"api/**",async r=>{const path=new URL(r.request().url()).pathname;if(["/api/system/mode","/api/system/killswitch","/api/system/features","/api/time","/api/execution/order-path/status"].includes(path)||path.startsWith("/api/v1/paper-guidance/")||path.startsWith("/api/v1/orb/"))return r.continue();await r.fulfill({status:503,json:{error:{message:"Isolated workspace test",code:"test",retryable:false,mode:"MOCK",request_id:"test"}}})});
for(const [key,name] of [["jarvis","ORB Paper Guidance"],["research","ORB Timing Lab"]]){await p.goto(url+"#"+key);await p.getByText(name,{exact:false}).first().waitFor({state:"attached"});checks[key]=true;await p.locator("a.orb-link").click();await p.locator(".od-go").waitFor();checks[key+"Return"]=true}
checks.errors=errors;assert.deepEqual(errors,[]);console.log(checks);fs.writeFileSync("../integration-runtime/regression.json",JSON.stringify(checks,null,2))
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
