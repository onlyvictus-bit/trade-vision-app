import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {incrementalVolume, isNseRegularSession, minuteBars, quantumSession, sessionTicks, signedQuantity, summarizeTicks, validTick} from "../../apps/web/src/components/orb-integration/dhanFlowModel.ts";

const start = Date.parse("2026-12-16T09:15:00+05:30") / 1000;
const tick = (time, price, quantity, volume, bid = price - .5, ask = price + .5) => ({
  time, price, quantity, volume, bids:[{price:bid,quantity:9,orders:1}], asks:[{price:ask,quantity:8,orders:1}],
});
const ticks = [
  tick(start,100,4,4),
  tick(start + 1,101,6,10),
  tick(start + 60,100,3,13),
  tick(start + 61,100,7,20,99.5,100.5),
  tick(start - 60,99,99,99),
  tick(start + 6 * 60 * 60 + 16 * 60,105,99,119),
];

assert(ticks.slice(0,4).every(validTick));
assert.equal(validTick({...ticks[0],price:0}),false);
assert.equal(isNseRegularSession(start),true);
assert.equal(isNseRegularSession(start - 1),false);
assert.equal(isNseRegularSession(start + 6 * 60 * 60 + 16 * 60),false);
assert.equal(sessionTicks(ticks).length,4);
assert.equal(sessionTicks(ticks,"2026-12-15").length,0);
assert.equal(signedQuantity(ticks[1],ticks[0]),6);
assert.equal(signedQuantity(ticks[2],ticks[1]),-3);
assert.equal(signedQuantity(ticks[3],ticks[2]),0);
assert.equal(incrementalVolume(ticks[1],ticks[0]),6);
assert.equal(incrementalVolume({...ticks[1],volume:2},ticks[0]),6);

assert.equal(incrementalVolume(tick(start+120,100,500,125510),ticks[1]),500);
assert.equal(incrementalVolume(tick(start+120,100,500,10),ticks[1]),0);
assert.equal(incrementalVolume(tick(start+32,100,500,520),ticks[1]),510);
const one = minuteBars(ticks,"1m");
assert.deepEqual(one.map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume]),[
  [start,100,101,100,101,10], [start+60,100,100,100,100,10],
]);
const five = minuteBars(ticks,"5m");
assert.equal(five.length,1);assert.equal(five[0].volume,20);
const summary=summarizeTicks(ticks);
assert.deepEqual({delta:summary.delta,captured:summary.capturedQuantity,buy:summary.buyQuantity,sell:summary.sellQuantity,unknown:summary.unclassifiedQuantity},
  {delta:3,captured:20,buy:6,sell:3,unknown:11});
assert.equal(summary.classifiedShare,.45);

assert.equal(quantumSession([], {symbol:"INFY",securityId:"1594"}),null);
const sample=quantumSession(ticks,{symbol:"RELIANCE",securityId:"2885",tickSize:.5,timeframe:"1m"});
assert.equal(sample.provenance.sessionDate,"2026-12-16");
assert.equal(sample.bars.length,2);assert.equal(sample.bars[0].delta,6);assert.equal(sample.bars[1].delta,-3);
assert.equal(sample.bars[1].totalVolume,10);assert.equal(sample.depth.length,4);
const fifteen=quantumSession(ticks,{symbol:"RELIANCE",securityId:"2885",tickSize:.5,timeframe:"15m"});
assert.equal(fifteen.barIntervalMs,900000);assert.equal(fifteen.bars.length,1);assert.equal(fifteen.bars[0].totalVolume,20);

// Source assertions cover the iframe adapter without a broker, browser, or credentials.
const terminal = readFileSync("apps/web/src/components/orb-integration/DhanFlow.tsx", "utf8");
assert.match(terminal, /key=\{identity\}/);
assert.match(terminal, /trade-vision:dhan-session-v1/);
assert.match(terminal, /if\(event\.source!==parent\)return/);
assert.match(terminal, /message\.mode!==['"]live['"]/);
assert.match(terminal, /DHAN LIVE · OBSERVED/);
assert.match(terminal, />MARKET DATA ONLY</);
assert.match(terminal, /Restart the Dhan replay/);
assert(!terminal.includes("NSE cash-session"));
console.log("PASS Dhan flow: session filtering, regular-hours boundary, cumulative volume, estimates, 1m/5m/15m aggregation and token-free live-frame adapter");

const {depthDecision,withPriorCandles}=await import("../../apps/web/src/components/orb-integration/dhanFlowModel.ts");
const top={time:100, bids:[{price:19.8999996,quantity:20}],asks:[{price:20,quantity:10}]};
const deep={...top,observed_at:100};
assert.equal(depthDecision(top,deep,100,.05),"Matched");
assert.equal(depthDecision(top,{...deep,bids:[{price:18.65,quantity:500}]},100,.05),"Quotes differ");
assert.equal(depthDecision(top,deep,116,.05),"Depth delayed");
assert.equal(depthDecision(top,{...deep,observed_at:116},116,.05),"Trade delayed");
const old={time:sample.bars[0].time/1000,open:100,high:102,low:99,close:101,volume:12345};
const later={...sample,bars:sample.bars.slice(1)};
const joined=withPriorCandles(later,[old,old,{...old,time:old.time+60}]);
assert.equal(joined.bars.length,2);
assert.equal(joined.bars[0].delta,null);
assert.deepEqual(joined.bars[0].levels,[]);
// Closed provider OHLC replaces observed OHLC while compatible flow stays separate.
assert.equal(joined.bars[1].close,old.close);
assert.equal(joined.bars[1].volume,old.volume);
for(const key of ["levels","totalVolume","delta"])assert.deepEqual(joined.bars[1][key],later.bars[0][key]);
const gap=withPriorCandles(later,[{...old,time:old.time+60,volume:1},{...old,time:old.time+120}]);
assert.equal(gap.bars.length,2);
assert.equal(gap.bars[0].delta,null);
assert.equal(gap.bars[1].time,(old.time+120)*1000);
assert.equal(gap.bars[1].totalVolume,0);
assert.deepEqual(gap.bars[1].levels,[]);
assert.equal(later.bars[0].totalVolume,10);
console.log("PASS quote disagreement, stale depth, delayed trade, deduplicated history and live volume isolation");
