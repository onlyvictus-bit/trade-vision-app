import assert from "node:assert/strict";
import {estimateGamma} from "../../apps/web/src/components/orb-integration/dhanGamma.ts";
const contracts=[
 {strike:95,side:"PUT",gamma:.05,open_interest:100,implied_volatility:20},
 {strike:105,side:"CALL",gamma:.06,open_interest:100,implied_volatility:20}];
const r={contracts,spot:100,expiry:"2026-12-29",received:Date.parse("2026-12-16T10:00:00+05:30")/1000};
const e=estimateGamma([r]);
assert.equal(e.levels.find(x=>x.kind==="negative").price,95);
assert.equal(e.levels.find(x=>x.kind==="call").price,105);
assert.equal(e.levels.find(x=>x.kind==="put").price,95);
assert(Math.abs(e.net-100/11)<1e-8);
const root=e.levels.find(x=>x.kind==="zero").price;
const expected=Math.sqrt(95*105)*Math.exp(-.5*.2*.2*(Date.parse(r.expiry+"T15:30:00+05:30")/1000-r.received)/(365*86400));
assert(Math.abs(root-expected)<.006);
assert.equal(estimateGamma([r,r]),undefined);
assert.equal(estimateGamma([{...r,received:Date.parse("2027-01-01")/1000}]),undefined);
assert.equal(estimateGamma([{...r,contracts:[]}]),undefined);
assert.equal(estimateGamma([{...r,contracts:contracts.map(c=>({...c,implied_volatility:null}))}]).levels.some(x=>x.kind==="zero"),false);
assert.equal(estimateGamma([{...r,contracts:[contracts[1]]}]).levels.some(x=>x.kind==="zero"),false);
assert(estimateGamma([r,{...r,expiry:"2027-01-28"}]).profile.length===2);
console.log("PASS call/put walls, net and negative exposure, analytic gamma root, no root, missing IV, duplicate and expired scopes");
