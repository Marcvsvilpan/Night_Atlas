import assert from 'node:assert/strict';
import { findDarkSpots, offsetCoordinates, searchIssue } from '../../js/model/dark-spots.js';
import { exampleScene, plannerResults, sceneResults, selectedUtc } from '../../js/model/installation.js';
import { observingGeometry, TARGETS } from '../../js/model/observing-model.js';
import { emptyGeometry } from '../../js/model/scene-geometry.js';
import { MOUNTED_SKY } from '../../js/model/surface-sky.js';

const site = { latitudeDeg:55.862, longitudeDeg:37.775, date:'2026-12-01', minute:720,
  target:'polaris', opticalDepth:.05, visualInstrument:'eye' };
const scene = { ...exampleScene(), surfaces:[], skyModel:MOUNTED_SKY };
const radius = 100;
const run = overrides => findDarkSpots({ scene, site, radius, ...overrides });
const target = observingGeometry(site, selectedUtc(site), TARGETS.polaris).target;
const original = structuredClone({scene,site});
const progress = [];
const result = findDarkSpots({scene, site, radius}, n => progress.push(n));
assert.deepEqual({scene,site}, original);
assert.deepEqual(result, run());
assert.ok(progress.length && result.checked > 241);
assert.equal(result.baseline.skyWm2sr, sceneResults(scene, site, target, site.opticalDepth).skyWm2sr);
assert.equal(result.spots.length, 3);
assert.equal(result.baseline.forecast.visible, true);
assert.deepEqual(structuredClone(result), result);
for (const skyModel of [undefined, 'surface-glow/3-mounted', MOUNTED_SKY]) {
  const testScene = { ...exampleScene(), skyModel };
  const { historicalDirectWm2sr, ...expected } = sceneResults(testScene, site, target, site.opticalDepth);
  assert.ok(historicalDirectWm2sr > 0);
  assert.deepEqual(plannerResults(testScene, site, target, site.opticalDepth), expected);
}
assert.throws(() => plannerResults(scene, site, target, -1), /Invalid sky model inputs/);
assert.equal(plannerResults({ ...scene, fixtures: [] }, site, target, site.opticalDepth).skyWm2sr, null);
for (const [i,p] of result.spots.entries()) {
  assert.ok(p.distanceM <= radius+1e-8 && p.distanceM > 0);
  assert.ok(p.skyWm2sr < result.baseline.skyWm2sr);
  if (i) assert.ok(p.skyWm2sr >= result.spots[i-1].skyWm2sr);
  for (const q of result.spots.slice(0,i)) assert.ok(Math.hypot(p.x-q.x, p.y-q.y) >= radius/2);
  const moved = { ...site, latitudeDeg:p.latitudeDeg, longitudeDeg:p.longitudeDeg };
  const geometry = observingGeometry(moved, selectedUtc(site), TARGETS.polaris);
  const reading = sceneResults(scene, moved, geometry.target, moved.opticalDepth);
  assert.equal(p.skyWm2sr, reading.skyWm2sr);
  assert.equal(p.groundLux, reading.groundLux);
  assert.equal(p.forecast.visible, true);
}

assert.match(searchIssue({...scene,fixtures:[]}, site, target), /Place a lamp/);
assert.match(searchIssue(scene, site, {altitudeDeg:9}), /10°/);
assert.throws(() => run({scene:{...scene,dim:0}}), /Turn on/);
assert.throws(() => run({site:{...site,opticalDepth:0}}), /optical depth/);
assert.throws(() => run({radius:NaN}), /radius/);
assert.ok(offsetCoordinates({...site,longitudeDeg:179.9999}, 500, 0)[0] < -179);
const dark = run({scene:{...scene,fixtures:scene.fixtures.map(f => ({...f,ufr:0}))}});
assert.equal(dark.spots.length, 0);
assert.match(dark.message, /zero/);

const rectangle = (x,y,w,h) => [[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]].map(([e,n]) => offsetCoordinates(site,e,n));
const water = { sourceLayer:'water', heightM:0, rings:[rectangle(-110,-110,220,220)] };
const flooded = run({polygons:[water]});
assert.equal(flooded.excluded, flooded.checked);
assert.equal(flooded.spots.length, 0);
const island = run({polygons:[{...water,rings:[...water.rings,rectangle(-50,-50,100,100)]}]});
assert.ok(island.baseline && island.spots.length);
assert.ok(island.spots.every(p => Math.max(Math.abs(p.x),Math.abs(p.y)) < 50));
const tower = { sourceLayer:'building', heightM:40, rings:[rectangle(-12,10,24,10)] };
const railway = {kind:'rail',line:[offsetCoordinates(site,-110,0), offsetCoordinates(site,110,0)]};
const tracks = run({roads:[railway]});
assert.match(tracks.baselineIssue, /railway/);
assert.ok(tracks.spots.length && tracks.spots.every(p => Math.abs(p.y) > 8));
const blocked = run({polygons:[tower]});
assert.equal(blocked.baseline, undefined);
assert.match(blocked.baselineIssue, /blocks/);
assert.equal(blocked.spots.length, 3);
assert.ok(run({polygons:[{...tower,heightM:2}]}).baseline);
const geometry = emptyGeometry(site);
geometry.buildings.push({ id:'wall', baseM:0, heightM:500, heightProvenance:'measured', source:'test',
  footprint:[[-200,110],[200,110],[200,120],[-200,120]] });
const obscured = run({scene:{...scene,geometry}});
assert.equal(obscured.excluded, obscured.checked);
assert.equal(obscured.spots.length, 0);
geometry.buildings[0].heightM = null;
assert.throws(() => run({scene:{...scene,geometry}}), /heights/);
console.log('Dark spot ranking, planner parity, sightlines, map exclusions and limits passed.');

// A nonreflective facade truncates the scattering path but cannot make
// the target visible. Check both placement formats and a raised observer.
const facade = { kind:'facade', lon:site.longitudeDeg, lat:site.latitudeDeg + .00009,
  widthM: 10, lengthM: 16, bearingDeg: 180, reflectance: 0, source:'test' };
const saved = emptyGeometry(site);
saved.rectangles = [facade];
for (const layout of [{ surfaces:[facade] }, { geometry:saved }]) {
  const test = { ...scene, ...layout };
  const toward = { altitudeDeg:45, azimuthDeg:0 };
  const reading = sceneResults(test, site, toward, site.opticalDepth);
  assert.equal(reading.obstruction.status, 'building_blocked');
  assert.equal(sceneResults(test, { ...site, h_observer:10 }, toward, site.opticalDepth).obstruction.status, 'unobstructed');
  assert.equal(sceneResults(test, site, { ...toward, azimuthDeg:180 }, site.opticalDepth).obstruction.status, 'unobstructed');
  assert.equal(sceneResults({ ...test, fixtures:[] }, site, toward, site.opticalDepth).obstruction.status, 'building_blocked');
}
