import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readProject, replay, exportProject, duplicateBaseline, exportScene, readScene, replayScene } from '../../js/model/installation.js';
import { planningScore, directionalGlow } from '../../js/model/observing-model.js';

const v1 = JSON.parse(readFileSync(new URL('../fixtures/installation-v1.json', import.meta.url)));
const state = readProject(v1), result = replay(state);
assert.equal(result.geometry.timestampUtc, v1.expected.utc);
let maxRelative = 0, maxAngle = 0;
for (const endpoint of ['groundLux','skyWm2sr']) for (const metric of ['baseline','alternative','change','percent']) {
  maxRelative = Math.max(maxRelative, Math.abs(result[endpoint][metric] / v1.results[endpoint][metric] - 1));
}
for (const body of ['target','sun','moon']) for (const angle of ['azimuthDeg','altitudeDeg']) {
  maxAngle = Math.max(maxAngle, Math.abs(result.geometry[body][angle] - v1.expected.geometry[body][angle]));
}
assert.ok(maxRelative <= 1e-12 && maxAngle <= 1e-9);
console.log('v1 max relative endpoint deviation ' + maxRelative + ' (≤1e-12), maximum angle deviation ' + maxAngle + '° (≤1e-9°)');
const saved = exportProject(state);
saved.results.skyWm2sr.change = 100;
saved.models.sky = 'historical-version';
assert.deepEqual(replay(readProject(saved)), result);
for (const mutate of [p => p.utc = p.observing.date, p => delete p.settings, p => delete p.units, p => p.installation.baseline.fixtures[0].dim = -1, p => delete p.installation.baseline.fixtures[0].enabled]) {
  const invalid = structuredClone(saved); mutate(invalid); assert.throws(() => readProject(invalid));
}
state.measuredBackgrounds.inputs.referenceSkyRate = '55';
assert.deepEqual(replay(state), result);
const baseline = structuredClone(state.installation.baseline);
duplicateBaseline(state.installation);
const config = state.installation.alternative;
config.fixtures[0].enabled = false;
config.fixtures[0].lon = state.observing.longitudeDeg;
config.dim = .5;
config.fixtures[1].dim = .25;
const one = replay(state);
assert.deepEqual(one.score, result.score);
assert.deepEqual(state.installation.baseline, baseline);
config.fixtures[1].dim = 1;
assert.ok(Math.abs(replay(state).skyWm2sr.alternative / one.skyWm2sr.alternative - 4) < 1e-12);
config.fixtures[1].enabled = false;
assert.equal(replay(state).skyWm2sr.alternative, 0);
assert.equal(replay(state).groundLux.alternative, 0);
config.fixtures[0].enabled = true;
assert.ok(replay(state).skyWm2sr.alternative >= 0, 'a lamp at the observer is included in sky radiance');
config.fixtures = [];
assert.equal(replay(state).skyWm2sr.alternative, null);
const score = (altitudeDeg, sunAlt, moonAlt, separation, transmission) => planningScore({
  target: { altitudeDeg, moonSeparationDeg: separation, airmass: -Math.log(transmission) / .05 },
  moon: { altitudeDeg: moonAlt }, sun: { altitudeDeg: sunAlt }
}, .05);
assert.equal(score(0,-18,2,60,.8).summary, 'target below horizon');
assert.equal(score(9.999,-18,2,60,.8).count, null);
assert.equal(score(10,-18,0,60,.8).count, 3);
assert.equal(score(10,-17.99,0,59.9,.7999).count, 0);
assert.equal(score(10,-17.99,-.01,59.9,.7999).count, 1);
const site = { latitudeDeg: 0, longitudeDeg: 0 };
const lamp = { ...baseline.fixtures[0], lon: 0 };
const glow = (distance, el, az, subdivisions, copies = 1) => directionalGlow(Array(copies).fill({ ...lamp, lat: distance / 111195 }), site, el, az, { subdivisions }).radianceWm2sr;
for (const d of [1,99.9,30000.1,100000]) assert.ok(glow(d,10,0,256) >= 0, 'sky radiance remains calculable at ' + d + ' m');
let worst = 0;
for (const d of [100,1250,30000]) for (const [el,az] of [[10,0],[45,90],[90,180]]) {
  const standard = glow(d,el,az,256), refined = glow(d,el,az,1024);
  assert.ok(standard > 0);
  worst = Math.max(worst,Math.abs(standard / refined - 1));
  assert.ok(Math.abs(glow(d,el,az,256,2) / standard - 2) < 1e-12);
}
assert.ok(worst < .005);
console.log('9 quadrature cases, worst relative 256/1024 deviation ' + worst.toExponential(3) + ' (≤0.005)');

// A legacy import opens exactly the saved active state. New exports carry one list.
for (const active of ['baseline', 'alternative']) {
  const sceneState = readScene({ ...v1, active });
  const exported = exportScene(sceneState);
  assert.equal(exported.results.skyWm2sr, result.skyWm2sr[active]);
  assert.equal(exported.utc, v1.expected.utc);
  assert.equal(exported.installation, undefined);
  assert.equal(exported.active, undefined);
  assert.deepEqual(readScene(JSON.parse(JSON.stringify(exported))), sceneState);
  const expected = exported.results;
  exported.results = { skyWm2sr: 999 };
  assert.deepEqual(replayScene(readScene(exported)), expected);
  exported.scene.fixtures[0].enabled = 'false';
  assert.throws(() => readScene(exported));
}

// Visual calibration survives single-scene export and is recomputed, not trusted.
const visualState = {
  scene: structuredClone(state.installation.baseline),
  observing: { ...state.observing, visualInstrument: 'eye', visualCalibration: {
    referenceMagnitude: 6, referenceSky: 21, currentSky: 20,
    referenceAltitude: 60, referenceDepth: .05, equipment: '["eye",null]', source: 'Synthetic visual calibration'
  }, regionalBackground: { radianceWm2sr: 1e-7, wavelengthNm: 555, units: 'W m⁻² sr⁻¹', source: 'Synthetic regional record', includesLocalSources: false } },
  measuredBackgrounds: structuredClone(state.measuredBackgrounds)
};
const visualSaved = exportScene(visualState);
const visualLoaded = readScene(JSON.parse(JSON.stringify(visualSaved)));
assert.deepEqual(visualLoaded.observing.visualCalibration, visualState.observing.visualCalibration);
assert.deepEqual(visualLoaded.observing.regionalBackground, visualState.observing.regionalBackground);
assert.deepEqual(replayScene(visualLoaded), visualSaved.results);
visualSaved.results.visualLimit.magnitude = 999;
assert.notEqual(replayScene(readScene(visualSaved)).visualLimit.magnitude, 999);

for (const visualInstrument of ['eye', 'binoculars', 'telescope']) {
  const equipmentScene = {
    scene: structuredClone(state.installation.baseline),
    observing: { ...state.observing, visualInstrument,
      telescope: { apertureMm: 130, focalLengthMm: 650, eyepieceFocalLengthMm: 10 } },
    measuredBackgrounds: state.measuredBackgrounds
  };
  const equipmentExport = exportScene(equipmentScene);
  const reloaded = readScene(JSON.parse(JSON.stringify(equipmentExport)));
  assert.equal(reloaded.observing.visualInstrument, visualInstrument);
  assert.deepEqual(reloaded.observing.telescope, equipmentScene.observing.telescope);
  assert.deepEqual(replayScene(reloaded), equipmentExport.results);
  assert.equal(equipmentExport.results.researchVisualLimit.modelVersion, 'research-visual-limit/5');
}
console.log('Eye, binocular and telescope v2 exports reload with identical recomputed results.');
