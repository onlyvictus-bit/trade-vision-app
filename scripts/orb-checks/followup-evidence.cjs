const {chromium}=require(process.env.ORB_PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage(),checks={},errors=[];
const save=()=>fs.writeFileSync('../integration-runtime/extra-observed.json',JSON.stringify(checks,null,2));
try{
 const root='http://127.0.0.1:5197/';p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(25000);
 await p.route(root+'api/**',async route=>{const url=new URL(route.request().url());const res=await route.fetch({url:'http://127.0.0.1:8029'+url.pathname+url.search,timeout:60000});if(url.pathname.endsWith("/kronos/forecast")){const d=(await res.json()).data;console.log("forecast",d.input_snapshot_id,d.input_validation?.passed,d.input_validation?.blockers,d.source_mode,d.no_future_leakage,d.sanity_check?.passed)}await route.fulfill({response:res})});
 await p.goto(root+'#orb');await p.getByLabel('Saved history').selectOption('800');await p.locator('.od-go').click();
 await p.waitForFunction(()=>document.querySelector('.od-prices')?.textContent.includes('1413.80'),null,{timeout:60000});
 const topic=async id=>{await p.getByLabel('Find topic').selectOption(id);return p.locator('#'+id)};
 for(const id of ['C03','R07','R09','R10','R11','R12','V04','V08']){
 const el=await topic(id),sub=el.locator('.od-extra-evidence');const button=sub.locator('button');
 if(!await button.count()){checks[id]={unavailable:(await el.innerText()).slice(-160)};save();continue}
 await button.click();await sub.locator('p').first().waitFor();
 checks[id]={fields:await sub.locator('dt').count(),visible:(await sub.innerText()).slice(0,300),failed:!!await sub.locator('[role=alert]').count()};save();
 }
 const rules=await topic('R03');await rules.getByText(/Archived design examples/).click();await rules.getByLabel('Search archived rules').fill('VIX');assert(await rules.getByText('VIX coma',{exact:false}).count());checks.rules=true;
 const stages=await topic('V10');await stages.getByText('Design reference · 15 stages').click();await stages.getByLabel('Inspect stage').selectOption('14');checks.stages=await stages.getByLabel('Inspect stage').inputValue();
 const R=await topic('R01');await R.getByLabel('Evaluation candles').selectOption('15m');await R.getByLabel('10 min',{exact:true}).check();checks.timingControls=await R.getByLabel('Evaluation candles').inputValue();
 await topic("D01");const dates=p.getByLabel("Loaded session date");const options=await dates.locator("option").allTextContents();
 assert(options.includes("2026-03-19")&&options.includes("2026-03-20"));const waiting=p.waitForResponse(r=>r.url().endsWith("/paper-guidance/run"));
 await dates.selectOption("2026-03-19");const response=await waiting;assert(response.ok());const request=response.request().postDataJSON();assert.equal(request.decision_time_ns,Date.parse("2026-03-19T15:30:00+05:30")*1e6);
 assert(request.series.bars.every(b=>b.timestamp_ns<request.decision_time_ns));checks.date={options,cutoff:request.decision_time_ns,closedOnly:true};
 await p.waitForFunction(()=>document.querySelector(".od-go")?.textContent==="Run paper guidance");await p.unrouteAll({behavior:"wait"});checks.errors=errors;save();assert(!Object.values(checks).some(v=>v?.failed||v?.unavailable));assert.deepEqual(errors,[]);console.log(Object.keys(checks));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})