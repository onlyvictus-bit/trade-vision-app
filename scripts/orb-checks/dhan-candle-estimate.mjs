import assert from "node:assert/strict";
import {estimateBars} from "../../apps/web/src/components/orb-integration/dhanCandleEstimate.ts";

const start = Date.parse("2026-12-16T09:15:00+05:30") / 1000;
const minute = (offset, open, high, low, close, volume) => ({time: start + offset * 60, open, high, low, close, volume});
const five = {time: start, open: 100, high: 102, low: 99, close: 101, volume: 15};

const result = estimateBars([five], [
  minute(0, 100, 101, 99, 101, 3), minute(1, 101, 102, 100, 102, 4),
  minute(2, 102, 102, 101, 101, 2), minute(3, 101, 101, 100, 100, 1),
  minute(4, 100, 101, 100, 101, 5),
], .5, 5);
assert.equal(result.length, 1);
assert.equal(result[0].time, start * 1000);
assert.equal(result[0].totalVolume, 15);
assert.equal(result[0].levels.reduce((sum, row) => sum + row.bidVolume + row.askVolume + (row.unclassified ?? 0), 0), 15);
assert(result[0].levels.every(row => Number.isInteger(row.bidVolume) && Number.isInteger(row.askVolume)));
assert(result[0].levels.every(row => Math.round(row.price / .5) * .5 === row.price));

const incomplete = estimateBars([five], [minute(0, 100, 101, 99, 101, 3)], .5, 5);
assert.equal(incomplete[0].totalVolume, 15);
assert.equal(incomplete[0].levels.length, 7);

const corrected = estimateBars([five], [
  minute(0, 100, 101, 99, 101, 3), minute(1, 101, 102, 100, 102, 4),
  minute(2, 102, 102, 101, 101, 2), minute(3, 101, 101, 100, 100, 1),
  minute(4, 100, 101, 100, 101, 4),
], .5, 5);
assert.equal(corrected[0].levels.length, 7);

const flat = estimateBars([{time: start + 300, open: 100, high: 100, low: 100, close: 100, volume: 7}], [], .5, 1);
assert.equal(flat[0].delta, 0);
assert.equal(flat[0].levels[0].unclassified, 7);
assert.equal(estimateBars([{...five, volume: 1.5}], [], .5, 5).length, 0);
assert.equal(estimateBars([{...five, high: 2000}], [], .01, 5).length, 0);
assert.equal(estimateBars([five], [], 0, 5).length, 0);


const neutral=estimateBars([minute(0,100,101,99,100,8)],[],.5,1);
assert.equal(neutral[0].delta,0);

const revised = estimateBars([five], [
  minute(0, 100, 105, 99, 101, 3), minute(1, 101, 102, 100, 102, 4),
  minute(2, 102, 102, 101, 101, 2), minute(3, 101, 101, 100, 100, 1),
  minute(4, 100, 101, 100, 101, 5),
], .5, 5);
assert.deepEqual(revised,incomplete);
assert.notDeepEqual(result,incomplete);
console.log("PASS complete minutes, OHLC and volume corrections, integer conservation, flat neutrality and bounds");
