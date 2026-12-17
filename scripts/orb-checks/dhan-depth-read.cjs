// Read-only ORB smoke test. Data subscription and existing session required.
const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 const page=await browser.newPage({viewport:{width:1500,height:950}});
 const errors=[]; page.on("pageerror",e=>errors.push(e.message));
 page.setDefaultTimeout(35000);
 try{
  await page.route("http://127.0.0.1:8771/**",r=>{
    const action=r.request().url().split("/").pop();
    if(!["status","snapshot","history","expiries","options"].includes(action)){errors.push("unexpected write");return r.abort()}
    return r.continue();
  });
  await page.goto("http://127.0.0.1:5197/#orb");
  const btn=name=>page.getByRole("button",{name,exact:true}),panel=page.locator(".dh-order");
  await page.locator("#D03 p").filter({hasText:"× "}).first().waitFor();
  await btn("Order Flow").click();
  await panel.getByText(/Recording RELIANCE/).waitFor();
  assert.equal(await page.locator('iframe[title*="demo"]').count(),0);
  const chart=page.frameLocator('.dhan-terminal');
  await chart.locator(".source-tag").filter({hasText:"DHAN HISTORY"}).waitFor();
  await page.locator(".dh-mark.m0").waitFor();
  await page.locator(".dhan-flow").evaluate(e=>e.scrollIntoView({block:"center"}));await page.waitForTimeout(1100);
  await page.screenshot({path:"../../outputs/dhan-real-stock.png"});
  await page.getByLabel("GEX expiry scope").selectOption("all");
  await page.getByText(/All expiries · .*gross/).waitFor({timeout:55000});
  console.log("All expiries",await page.locator(".dh-gamma").innerText());
  await page.getByLabel("GEX expiry scope").selectOption("today");
  await page.getByText("No expiry today.",{exact:true}).waitFor();


  await page.getByLabel("GEX expiry scope").selectOption("selected");
  await page.locator(".dh-mark.m0").waitFor();
  await page.getByLabel("Flow market").selectOption("option");
  await btn("Get contracts").click();
  await page.locator('[aria-label="Option strike"] option:nth-child(2)').waitFor({state:"attached"});
  // Selection alone should load the matching premium candles.
  await chart.locator(".instrument-label strong").filter({hasText:"CALL"}).waitFor();
  await chart.locator(".source-tag").filter({hasText:"DHAN HISTORY"}).waitFor();
  await page.locator(".dhan-flow").evaluate(e=>e.scrollIntoView({block:"center"}));await page.waitForTimeout(1000);
  await page.screenshot({path:"../../outputs/dhan-real-option.png"});
  console.log("Option",await panel.getByText(/Historical option premium/).innerText());
  assert.equal(await chart.locator("[data-layer]").count(),13);
  await page.getByLabel("Option side").selectOption("PUT");
  assert.equal(await page.locator(".dhan-terminal").count(),0);
  await page.getByLabel("Depth levels").selectOption("200");
  assert(await panel.getByRole("button",{name:/Switch to RELIANCE .* PUT · 200/}).isEnabled());
  await page.setViewportSize({width:390,height:840});
  assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert.deepEqual(errors,[]);
  console.log("PASS stock identity, option data, side reset, depth selection and mobile");
 }catch(e){ console.log(errors.slice(0,2),(await page.locator("#D03").innerText()).slice(-900));throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
