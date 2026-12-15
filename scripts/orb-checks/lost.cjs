const {chromium}=require('playwright'), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log("pageError",e.message));
const checks={scope:"Synthetic eligible ticket from v193 using an isolated server. Real ledger, expiry, lifecycle and browser. No broker."};let writes=0,recordId;
await p.route(url+"api/**",async route=>{const req=route.request(),alt=req.url().replace(":5197",":8020"); if(alt.endsWith("/record-simulated"))writes++;const res=await route.fetch({url:alt});if(!res.ok())console.log(res.status(),(await res.text()).slice(0,200));if(alt.endsWith("/record-simulated")&&res.ok()){await route.abort("failed");return}await route.fulfill({response:res})});
await p.goto(url+"#orb");await p.locator("#D01>summary").click();await p.getByLabel("Reserved bars").selectOption("3");
async function analyze(){await p.locator(".od-go").click();await p.waitForFunction(()=>document.querySelector(".od-signals strong")?.textContent==="ENTER_PAPER",null,{timeout:20000});await p.getByLabel("Find topic").selectOption("V01");await p.waitForFunction(()=>!document.querySelector("#V01 .orb-panel-pad>button")?.disabled)}
async function approve(){
await p.getByRole("button",{name:"Review proposal"}).click();assert.equal(writes,checks.expired?1:0);
const dialog=p.getByRole("dialog");assert((await dialog.innerText()).includes('101'));await p.keyboard.press("Escape");assert(!(await dialog.isVisible()));await p.getByRole("button",{name:"Review proposal"}).click();await p.getByLabel("Approved by").fill("local-test");await p.getByLabel("Quantity").fill("2");
await p.getByRole("button",{name:"Confirm simulated record"}).click();}

await analyze();await approve();
await p.getByText(/matching server record was found/).waitFor();
assert.equal(await p.getByText(/RECORDED · LONG/).count(),1);
assert(await p.getByRole("button",{name:"Review proposal"}).isDisabled());
await p.reload();await p.getByText(/RECORDED · LONG/).first().waitFor();
assert.equal(await p.getByText(/RECORDED · LONG/).count(),1);assert.equal(writes,1);
console.log("Lost response reconciled once");
fs.writeFileSync("../integration-runtime/lost.json",JSON.stringify({forcedClientLossAfterServerSaved:true,writes,reopened:1,noResubmit:true}));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
