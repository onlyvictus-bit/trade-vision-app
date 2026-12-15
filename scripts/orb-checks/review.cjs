const {chromium}=require(process.env.ORB_PLAYWRIGHT_MODULE||"playwright"), fs=require("node:fs"), assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({channel:"chrome",headless:true});try{const p=await b.newPage({viewport:{width:1440,height:980}});
const url="http://127.0.0.1:5197/";p.setDefaultTimeout(24000);p.on('pageerror',e=>console.log("pageError",e.message));
const checks={scope:"Synthetic eligible ticket from v193 using an isolated server. Real ledger, expiry, lifecycle and browser. No broker."};let writes=0,recordId;
await p.route(url+"api/**",async route=>{const req=route.request(),alt=req.url().replace(":5197",":8032"); if(alt.endsWith("/record-simulated"))writes++;const res=await route.fetch({url:alt});if(!res.ok())console.log(res.status(),(await res.text()).slice(0,200));await route.fulfill({response:res})});
await p.goto(url+"#orb");await p.locator("#D01>summary").click();await p.getByLabel("Reserved bars").selectOption("3");
async function analyze(){await p.locator(".od-go").click();await p.waitForFunction(()=>document.querySelector(".od-signals strong")?.textContent==="ENTER_PAPER",null,{timeout:20000});await p.getByLabel("Find topic").selectOption("V01");await p.waitForFunction(()=>!document.querySelector("#V01 .orb-panel-pad>button")?.disabled)}
for(const [action,confirm,state] of [["Request modification","Confirm modification request","MODIFY_REQUESTED"],["Reject ticket","Confirm rejection","REJECTED"]]){
 await analyze();
 await p.getByRole("button",{name:"Review proposal"}).click();
 await p.getByRole("button",{name:action}).click();
 await p.getByLabel("Reviewed by").fill("QA");
 const button=p.getByRole("button",{name:confirm});
 assert(await button.isDisabled());
 await p.getByLabel("Reason",{exact:true}).fill("Check "+state);
 const res=p.waitForResponse(r=>r.url().endsWith("/orb-tickets/review"));
 await button.click();
 const response=await res;assert(response.ok());const ticket=(await response.json()).data;
 assert.equal(ticket.review.decision,state);assert(!ticket.can_record_paper);
 await p.locator("#V01").getByText("Check "+state,{exact:true}).first().waitFor();
 assert(await p.getByRole("button",{name:"Review proposal"}).isDisabled());
 checks[state]=true;
 await p.reload();await p.getByLabel("Find topic").selectOption("V01");
 await p.locator("#V01 summary").filter({hasText:"Stored tickets"}).click();
 await p.locator("#V01 summary").filter({hasText:state}).first().click();
 await p.locator("#V01").getByText(new RegExp("Check "+state)).first().waitFor();
}
await p.getByLabel("Find topic").selectOption("R05");
await p.locator("#R05").getByText(/Superseded by a new proof-backed playbook/).first().waitFor();
checks.retirement=true;checks.reload=true;checks.recordWrites=writes;assert.equal(writes,0);
fs.writeFileSync("../integration-runtime/ticket-browser.json",JSON.stringify(checks,null,2));console.log(checks);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
