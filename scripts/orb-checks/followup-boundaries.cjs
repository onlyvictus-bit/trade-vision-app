const {chromium}=require(process.env.ORB_PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage(),out={},errors=[];
const save=()=>fs.writeFileSync('../integration-runtime/boundaries.json',JSON.stringify(out,null,2));
try{
 const url='http://127.0.0.1:5197/',iso='http://127.0.0.1:8029';p.setDefaultTimeout(35000);p.on('pageerror',e=>errors.push(e.message));
 let mode='',posts=0,payload,job;
 await p.route(url+'api/**',async route=>{
 const req=route.request(),u=new URL(req.url()),path=u.pathname;
 if(path.includes('/promote'))throw Error("Unexpected promotion");
 if(path.endsWith('/orb/discover')){posts++;payload=req.postDataJSON()}
 const res=await route.fetch({url:iso+path+u.search,timeout:80000});
 if(path.endsWith('/orb/discover'))job=(await res.json()).data;
 if(path.includes('/orb/discover/')&&mode==='wrong'){const j=await res.json();j.data.job_id='mismatched';return route.fulfill({json:j})}
 if(path.endsWith('/orb/prove')&&mode==='wrong'){const j=await res.json();j.data.symbol='MISMATCH';return route.fulfill({json:j})}
 if(path.endsWith('/orb/prove')&&mode==='late')await new Promise(r=>setTimeout(r,1500));
 if(path.includes('/timing-research/runs/')&&mode==='wrong'){const j=await res.json();j.data.run_id='mismatch';return route.fulfill({json:j})}
 return route.fulfill({response:res})});
 await p.goto(url+'#orb');
 const r=p.locator('#R06'),select=async id=>p.getByLabel('Find topic').selectOption(id);
 await select('R06');assert(await r.getByText('Discover strategies').isDisabled());out.noSource=true;
 await p.locator('.od-go').click();await p.waitForFunction(()=>document.querySelector('.od-prices')?.textContent.includes('1413.80'),null,{timeout:60000});await select('R06');
 await r.getByText('Discover strategies').click();await r.getByText('Ranked combinations and trades',{exact:true}).waitFor();
 const dup=await p.request.post(iso+'/api/v1/orb/discover',{data:payload});const j=(await dup.json()).data;
 assert.equal(j.job_id,job.job_id);assert.equal(j.status,'completed');out.duplicateSameCompletedJob=true;
 for(const [key,path,body] of [['invalidDiscovery','discover',{...payload,maximum_combinations:0}],['invalidProof','prove',{discovery_request:payload,top_k:0}],['badTimeframe','discover',{...payload,series:{...payload.series,timeframe:'xyz'}}]]){
 const response=await p.request.post(iso+'/api/v1/orb/'+path,{data:body});assert.equal(response.status(),422);out[key]=422}
 const missing=await p.request.get(iso+'/api/v1/orb/discover/missing');assert.equal(missing.status(),404);out.unknownJob=404;save();
 mode='wrong';await r.getByText('Refresh discovery status').click();await r.getByText(/Discovery status failed/).waitFor();out.jobMismatchBlocked=true;
 await r.getByText('Verify proof').click();await r.getByText(/Proof request failed/).waitFor();assert.equal(await r.getByText('Proof gates and walk-forward folds').count(),0);out.proofMismatchBlocked=true;save();
 mode='late';await r.getByText('Verify proof').click();await p.getByLabel('Timeframe',{exact:true}).selectOption('1m');await p.waitForTimeout(2400);assert.equal(await r.getByText('Proof gates and walk-forward folds').count(),0);out.lateProofDiscarded=true;save();
 mode='';await select('R01');await p.getByLabel('Research from').fill('2026-03-16');await p.getByLabel('Research through').fill('2026-03-20');await p.getByRole('button',{name:'Run Timing Research'}).click();
 const saved=p.getByLabel('Saved Timing Lab run');await saved.locator('option').nth(1).waitFor({state:'attached',timeout:90000});
 const id=await saved.locator('option').nth(1).getAttribute('value');mode='wrong';await saved.selectOption(id);await p.getByText(/Saved run unavailable/).waitFor();out.runMismatchBlocked=true;
 mode='';await p.getByText('Retry saved run').click();await p.getByText('Saved result '+id,{exact:false}).first().waitFor();out.retried=true;
 const csv=await p.request.get(iso+'/api/v1/orb/timing-research/runs/'+id+'/export.csv');assert((await csv.text()).includes('RELIANCE'));out.exported=true;out.errors=errors;assert.deepEqual(errors,[]);save();console.log(out)
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})