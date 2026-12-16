import assert from "node:assert/strict";
import {quantumSession,incrementalVolume,validTick,signedQuantity} from "../../apps/web/src/components/orb-integration/dhanFlowModel.ts";
const valid=t=>Number.isFinite(t.time)&&t.time>0&&Number.isFinite(t.price)&&t.price>0&&Number.isFinite(t.quantity)&&t.quantity>=0&&Array.isArray(t.bids)&&Array.isArray(t.asks);
const signed=(t,p)=>t.price>p.price?t.quantity:t.price<p.price?-t.quantity:(t.price>=p.asks[0]?.price?t.quantity:t.price<=p.bids[0]?.price?-t.quantity:0);
const ticks=[
 {time:100,price:100,quantity:4,volume:4,bids:[{price:99.5,quantity:9}],asks:[{price:100.5,quantity:8}]},
 {time:101,price:101,quantity:6,volume:10,bids:[{price:100.5,quantity:11}],asks:[{price:101.5,quantity:7}]},
 {time:160,price:100,quantity:3,volume:13,bids:[{price:99.5,quantity:12}],asks:[{price:100.5,quantity:6}]},
];
assert(ticks.every(valid)); assert.equal(signed(ticks[1],ticks[0]),6); assert.equal(signed(ticks[2],ticks[1]),-3);
const bars=new Map(); for(const t of ticks){const time=Math.floor(t.time/60)*60,bar=bars.get(time);if(bar){bar.high=Math.max(bar.high,t.price);bar.low=Math.min(bar.low,t.price);bar.close=t.price;bar.volume+=t.quantity}else bars.set(time,{time,open:t.price,high:t.price,low:t.price,close:t.price,volume:t.quantity})}
assert.deepEqual([...bars.values()],[{time:60,open:100,high:101,low:100,close:101,volume:10},{time:120,open:100,high:100,low:100,close:100,volume:3}]);
assert.equal(valid({...ticks[0],price:0}),false); console.log("PASS Dhan flow model");

assert.equal(validTick(ticks[0]),true);
assert.equal(signedQuantity(ticks[1],ticks[0]),6);
assert.equal(incrementalVolume({...ticks[0],volume:543210}),4);
assert.equal(quantumSession([],{symbol:"INFY",securityId:"1594"}),null);
const sample=quantumSession(ticks,{symbol:"RELIANCE",securityId:"2885",tickSize:0.5});
assert.equal(sample.bars[0].delta,6);assert.equal(sample.bars[1].delta,-3);
assert.equal(sample.depth.length,3);assert.equal(sample.bars[0].totalVolume,10);
assert.equal(quantumSession([...ticks,{...ticks[0],time:90000}],{symbol:"INFY",securityId:"1594",tickSize:.05}).bars.length,1);
console.log("PASS imported production flow model");
