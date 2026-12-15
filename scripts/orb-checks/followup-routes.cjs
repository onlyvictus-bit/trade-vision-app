const {chromium}=require(process.env.ORB_PLAYWRIGHT_MODULE||'playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});const p=await b.newPage({viewport:{width:1440,height:950}}),checks={},errors=[];
const save=()=>fs.writeFileSync('../integration-runtime/routes-observed.json',JSON.stringify(checks,null,2));
try{
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(35000);
 const root='http://127.0.0.1:5197/', isolated='http://127.0.0.1:8029';
 let post=0,job,proof,run,lastJob;
 await p.route(root+'api/**',async route=>{
 const url=new URL(route.request().url());if(url.pathname.includes('/promote'))throw Error("Unexpected promotion");
 if(url.pathname.includes('timing-research/runs'))return route.continue();
 const res=await route.fetch({url:isolated+url.pathname+url.search,timeout:90000});
 if(url.pathname.endsWith('/orb/discover')){post++;job=(await res.json()).data}
 if(url.pathname.includes('/orb/discover/'))lastJob=(await res.json()).data;
 if(url.pathname.endsWith('/orb/prove'))proof=(await res.json()).data;
 await route.fulfill({response:res})});
 const go=async()=>{await p.goto(root+'#orb');await p.getByLabel('Saved history').selectOption('800');
 await p.locator('.od-go').click();await p.waitForFunction(()=>document.querySelector('.od-prices')?.textContent.includes('1413.80'),null,{timeout:65000});
 await p.getByLabel("Find topic").selectOption('R06')};
 await go();
 const r=p.locator('#R06'),button=(name)=>r.getByRole('button',{name,exact:true});
 await button('Discover strategies').click({timeout:8000});await r.getByText('Ranked combinations and trades',{exact:true}).waitFor();
 assert.equal(post,1);assert(job.job_id);assert(lastJob?.job_id===job.job_id||job.status==='completed');const outcome=lastJob?.result||job.result;
 assert(outcome.ranked_combinations.length>0&&outcome.request_hash===job.request_hash&&outcome.trade_allowed===false);
 checks.discovery={id:job.job_id,status:'completed',ranked:outcome.ranked_combinations.length,trades:outcome.trades.length};save();
 await button('Refresh discovery status').click();await r.getByText(/completed · 100%/).first().waitFor();
 await button('Verify proof').click();await r.getByText('Proof gates and walk-forward folds',{exact:true}).waitFor();
 assert(proof.proof_hash&&proof.combo_proofs.length>0&&proof.trade_allowed===false&&proof.no_future_leakage);
 checks.proof={id:proof.proof_id,combinations:proof.combo_proofs.length,folds:proof.combo_proofs.flatMap(c=>c.walk_forward_folds).length,blocked:proof.combo_proofs.filter(c=>!c.promotion_eligible).length};save();
 await p.reload();await go();await r.getByText(/Recovered completed discovery job/).waitFor();assert.equal(post,1);checks.recovered=true;save();
 await p.getByLabel("Find topic").selectOption("R01");const select=p.getByLabel("Saved Timing Lab run");await select.locator("option").nth(1).waitFor({state:"attached"});
 const id=await select.locator("option").nth(1).getAttribute('value');
 const result=p.waitForResponse(r=>r.url().endsWith('/runs/'+id));await select.selectOption(id);run=(await (await result).json()).data;
 await p.getByText('Saved result '+id,{exact:false}).first().waitFor();assert(run.run_id===id&&run.rows.length&&run.research_only&&run.trade_allowed===false);
 checks.timing={id,rows:run.rows.length};save();
 await select.selectOption('');await p.route('**/timing-research/runs/'+id,route=>route.fulfill({status:404,json:{detail:'Missing run'}}),{times:1});
 await select.selectOption(id);await p.getByText(/Saved run unavailable/).waitFor();checks.missingRun=true;
 await select.selectOption('');await select.selectOption(id);await p.getByText('Saved result '+id,{exact:false}).first().waitFor();checks.retry=true;
 await p.setViewportSize({width:320,height:820});await p.waitForTimeout(250);checks.mobileOverflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(checks.mobileOverflow,0);
 checks.errors=errors;assert.deepEqual(errors,[]);save();console.log(checks);
 }catch(e){console.error(e.message,await p.locator('#R06').innerText().catch(()=>''));throw e}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})