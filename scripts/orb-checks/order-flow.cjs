// From the checkout root with the local ORB preview running.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {pathToFileURL}=require("node:url");
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try{
  const p=await b.newPage({viewport:{width:1440,height:960}});
  p.setDefaultTimeout(12500);
  const errors=[];
  p.on("pageerror",err=>errors.push(err.message));
  await p.goto(pathToFileURL("tools/project-overview-v3/site/index.html").href);
  await p.locator("#dhan-data-audit > summary").click();
  assert.equal(await p.locator("#dhan-features li").count(),24);
  await p.locator("#order-flow-audit > summary").click();
  assert.equal(await p.locator("#flow-features li").count(),73);
  assert.equal(await p.locator("#flow-code li").count(),307);
  await p.locator("#flow-search").fill("absorption");
  assert.equal(await p.locator("#flow-features li:visible").count(),1);
  await p.goto("http://127.0.0.1:5197/#orb");
  await p.getByLabel("Find topic").selectOption("D03");
  assert.equal(await p.locator(".od-flow-index").count(),0);
  await p.getByRole("button",{name:"Order Flow",exact:true}).click();
  assert.equal(await p.locator('iframe[title="Quantum Order Flow demo"]').count(),0);
  await p.getByRole("button",{name:"ES demo",exact:true}).click();
  const frame=p.frameLocator('iframe[title="Quantum Order Flow demo"]');
  await frame.locator("#playButton").waitFor();
  const layers=frame.locator("[data-layer]");
  assert.equal(await layers.count(),13);
  for(const layer of await layers.all()){
   const old=await layer.getAttribute("aria-pressed");
   await layer.click();
   assert.notEqual(await layer.getAttribute("aria-pressed"),old);
   await layer.click();
   assert.equal(await layer.getAttribute("aria-pressed"),old);
  }
  await frame.locator("#resetButton").click();
  const start=await frame.locator("#replayRange").inputValue();
  await frame.locator("#stepButton").click();
  assert.notEqual(await frame.locator("#replayRange").inputValue(),start);
  for(const view of ["Candles","Order Flow","Split"])
    await p.getByRole("group",{name:"Chart view"}).getByRole("button",{name:view,exact:true}).click();
  await p.getByLabel("Desk view").selectOption("audit");
  await p.locator(".dh-tray>summary").click();
  await p.locator(".dh-audit>summary").click();
  assert.equal(await p.locator(".dh-audit button").count(),34);
  await p.locator(".dh-audit button").first().click();
  await p.locator(".od-audit").getByText("D01.DH01 · Account and market health",{exact:true}).waitFor();
  await p.locator(".od-flow-index summary").click();
  assert.equal(await p.locator(".od-flow-index button").count(),73);
  await p.locator(".od-flow-index button").filter({hasText:"Heatmap"}).click();
  await p.locator(".od-audit").getByText("D03.OF06 · Heatmap",{exact:true}).waitFor();
  await p.getByRole("button",{name:"All panels"}).click();
  await p.getByLabel("Search ORB audit").fill("D03.OF06");
  await p.locator(".od-audit article").first().waitFor();
  assert.equal(await p.locator(".od-audit article").count(),1);
  await p.getByLabel("Search ORB audit").fill("");
  const pending=p.waitForEvent("download");
  await p.getByText("Export JSON",{exact:true}).click();
  const copy=JSON.parse(fs.readFileSync(await (await pending).path()));
  const saved=JSON.parse(fs.readFileSync("docs/fable/orb-integration/ORB_FEATURE_REGISTRY.json"));
  assert.equal(copy.features.filter(x=>!x.feature_id.includes(".DH")).length,361);
  assert.equal(copy.features.filter(x=>x.feature_id.includes(".DH")).length,34);
  assert.deepEqual(copy.features.filter(x=>x.feature_id.includes(".DH")),saved.features.filter(x=>x.feature_id.includes(".DH")));
  assert.deepEqual(copy.features.filter(x=>x.feature_id.startsWith("D03.OF")),saved.features.filter(x=>x.feature_id.startsWith("D03.OF")));
  await p.setViewportSize({width:390,height:850});
  assert.equal(await p.locator(".od-chart-pair").evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(" ").length),1);
  assert.deepEqual(errors,[]);
  console.log("PASS: overview, 13 layers, step/reset, views, audit navigation, search, export and mobile stack");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
