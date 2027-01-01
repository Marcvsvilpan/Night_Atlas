import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bestWindow, evaluateNight } from '../../js/model/observing-windows.js';
import { observingGeometry, TARGETS } from '../../js/model/observing-model.js';
import { plannerResults } from '../../js/model/installation.js';
import { forecastVisibility } from '../../js/model/research-visual-limit.js';
import { emptyGeometry } from '../../js/model/scene-geometry.js';
import { utcClock } from '../../js/ui/night-plan.js';

const rows = [1,1,1,1,null,0,.2,0,.1].map((loss,i) => ({ minute:i*10, loss }));
assert.deepEqual(bestWindow(rows,30),{ start:50,end:80,loss:(.2+.1)/4,peak:rows[5] });
assert.equal(bestWindow(rows,40),null);
assert.equal(bestWindow(rows.slice(0,4),20).start,0);
assert.throws(() => bestWindow(rows,15));
assert.equal(utcClock(720),'00:00');
assert.equal(utcClock(1440),'12:00');
const { scene, observing:site } = JSON.parse(readFileSync('docs/examples/one-lamp.json'));
const start = Date.parse(site.date+'T12:00:00Z');
const track = Array.from({length:145},(_,i) => observingGeometry(site,new Date(start+i*600000).toISOString(),TARGETS.polaris));
const lamp = evaluateNight(scene,site,track);
const winner = bestWindow(lamp,60);
assert.ok(winner && winner.end-winner.start === 60);
assert.ok(lamp.every((row,i) => row.reason || track[i].sun.altitudeDeg <= -18));
const geometry = track[site.minute/10];
const lampResult = plannerResults(scene,site,geometry.target,site.opticalDepth);
const forecast = forecastVisibility({geometry,observing:site,lampResult,target:TARGETS.polaris});
assert.equal(lamp[site.minute/10].loss,forecast.budget.skyLossMag+forecast.budget.airLossMag);
const clear = { ...scene, fixtures:[], surfaces:[] };
const dark = evaluateNight(clear,site,[geometry])[0];
assert.ok(dark.loss < lamp[site.minute/10].loss);
assert.equal(dark.lampWm2sr,0);
const wall = { id:'north', footprint:[[-5,1],[5,1],[5,2],[-5,2]],baseM:0,heightM:10,
  source:'synthetic',heightProvenance:'estimated_default' };
assert.match(evaluateNight(clear,site,[geometry],[wall])[0].reason,/Mapped building/);
const saved = { ...clear,geometry:{ ...emptyGeometry(site),buildings:[wall] } };
assert.match(evaluateNight(saved,site,[geometry])[0].reason,/building/i);
const sample = { ...geometry, sun:{altitudeDeg:-18},moon:{altitudeDeg:1},target:{ ...geometry.target, altitudeDeg:10, moonSeparationDeg:10 } };
assert.ok(Number.isFinite(evaluateNight(clear,site,[sample])[0].loss));
const nearMoon = { ...sample, target:{ ...sample.target,moonSeparationDeg:9 } };
assert.match(evaluateNight(clear,site,[nearMoon])[0].reason,/Moon/);
assert.ok(Number.isFinite(evaluateNight(clear,site,[{...nearMoon,moon:{altitudeDeg:-1}}])[0].loss));
assert.equal(bestWindow(evaluateNight(clear,site,track.map(t=>({...t,sun:{altitudeDeg:-17}}))),30),null);

// A sliced series retains its UTC offset. Missing samples cannot be stitched together.
assert.equal(bestWindow(rows.slice(5),30).start,50);
assert.equal(bestWindow([rows[0],rows[1],rows[3]],20),null);
assert.equal(bestWindow([rows[0],null,rows[2]],20),null);
assert.match(evaluateNight(clear,{...site,h_observer:8100},[geometry])[0].reason,/slab/);
const short = { ...geometry,target:{...geometry.target,azimuthDeg:0,altitudeDeg:15} };
const elevated = { ...wall, baseM:3, heightM:1 };
assert.ok(Number.isFinite(evaluateNight(clear,site,[short],[elevated])[0].loss));
const underneath = {...elevated, footprint:[[-5,8],[5,8],[5,14],[-5,14]]};
assert.match(evaluateNight(clear,site,[short],[underneath])[0].reason,/Mapped/);
const yard = { ...wall, footprint:[[-40,-40],[40,-40],[40,40],[-40,40]],
  holes:[[[-10,-10],[10,-10],[10,10],[-10,10]]] };
assert.match(evaluateNight(clear,site,[short],[yard])[0].reason,/Mapped/);
const high = { ...short,target:{...short.target,altitudeDeg:75} };
assert.ok(Number.isFinite(evaluateNight(clear,site,[high],[yard])[0].loss));
assert.match(evaluateNight(clear,site,[high],[wall])[0].reason,/Mapped/);
