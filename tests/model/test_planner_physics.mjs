import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLANNER_SKY, apertureGain, rayleighPhase, stellarBudget } from '../../js/model/planner-physics.js';
import { groundRay, resolvePhotometry } from '../../js/model/ground-photometry.js';
import { exportProject, exportScene, plannerResults, readScene, replayScene } from '../../js/model/installation.js';
import { MOUNTED_SKY, surfaceGlow } from '../../js/model/surface-sky.js';
import { findDarkSpots } from '../../js/model/dark-spots.js';
import { makeStudy } from '../../js/research/study.js';
import { previewInput, previewPerLumen } from '../../js/ui/ground-preview.js';
import { singleLampComparison } from '../../js/ui/lamp-catalogue.js';

const close = (actual, expected, tolerance = 1e-10) => {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance * Math.abs(expected),
    actual + ' vs ' + expected);
};
const file = JSON.parse(readFileSync(new URL('../../docs/examples/one-lamp.json', import.meta.url)));
const state = readScene(file);
const { scene, observing: site } = state;
const fixture = scene.fixtures[0];
const result = replayScene(state);
const target = result.geometry.target;
const calculate = (changes = {}, depth = .05) => plannerResults({ ...scene, ...changes }, site, target, depth);
const one = changes => calculate({ fixtures: [{ ...fixture, ...changes }] });

// The numbers a reader sees in the walkthrough must come from the planner.
const guide = readFileSync(new URL('../../docs/maths/PLANNER.md', import.meta.url), 'utf8');
function guideValues({ groundLux, pathsWm2sr, skyWm2sr, forecast }) {
  const fields = [groundLux, pathsWm2sr.direct * 1e9, pathsWm2sr.ground * 1e9, skyWm2sr * 1e9, forecast.limitingMagnitude];
  return fields.map(x => x.toFixed(2));
}
const rows = guide.split('\n').filter(line => /^\| \d+% /.test(line));
assert.equal(rows.length, 3);
for (const row of rows) {
  const [percent, ...expected] = row.split('|').slice(1, -1).map(s => s.trim());
  const copy = structuredClone(state);
  copy.scene.fixtures[0].ufr = parseInt(percent, 10) / 100;
  assert.deepEqual(guideValues(replayScene(copy)), expected, percent);
}
const square = cells => surfaceGlow(scene.fixtures, site, target.altitudeDeg, target.azimuthDeg, scene.surfaces,
  { transportVersion: scene.skyModel, opticalDepth: site.opticalDepth, cells });
const coarse = square(4), refined = square(16);
assert.equal((coarse.paths.ground * 1e9).toFixed(3), '9.268');
assert.equal((refined.paths.ground * 1e9).toFixed(3), '9.271');
close(coarse.budget.reflectedW, .2 * coarse.budget.interceptedW);
close(coarse.budget.emittedW, 15600 / 683);
assert.ok(coarse.budget.interceptedW <= coarse.budget.emittedW);

// On a wide pavement with a low lamp, both lamp and observer need local
// resolution. Double the sampling along each axis and along the sightline.
const nearby = { ...site, longitudeDeg: fixture.lon + (site.longitudeDeg - fixture.lon) / 5 };
const widePavement = { ...scene.surfaces[0], widthM: 100, lengthM: 100 };
const reflected = (cells, subdivisions) => surfaceGlow([{ ...fixture, heightM: 3 }], nearby, 45, 0,
  [widePavement], { transportVersion: PLANNER_SKY, cells, subdivisions }).paths.ground;
const wide = reflected(4, 256);
assert.ok(wide > 0);
close(wide, reflected(8, 512), .002);

// A lamp ten metres up and ten metres east. I = (13416 / π) cos θ.
// One cosine is in the emission law, a second comes from the level meter.
assert.equal(scene.skyModel, PLANNER_SKY);
assert.equal(file.models.ground, 'direct-ground/3');
// Geographic coordinates round when converting two Earth-sized vectors.
close(result.contributions[0].horizontalDistanceM, 10, 1e-8);
close(result.groundLux, 13416 / (400 * Math.PI), 1e-8);
close(result.skyWm2sr, file.results.skyWm2sr, 1e-8);
assert.deepEqual(result, exportScene(state).results);
assert.deepEqual(result.pathsWm2sr, result.contributions[0].pathsWm2sr);
assert.equal(result.contributions[0].skyFraction, 1);
assert.equal(result.contributions[0].skyWm2sr, result.skyWm2sr);
assert.equal('historicalDirectWm2sr' in result, false);
assert.equal('researchVisualLimit' in result, false);
assert.equal('targetVisibility' in result, false);
const under = groundRay(0, 10, 13416, 1).groundLux;
close(groundRay(30, 10, 13416, 1).groundLux, under / 100);
close(groundRay(Math.sqrt(300), 10, 13416, 1).groundLux, under / 16);
assert.equal(groundRay(1, -10, 13416, 1).groundLux, 0);
assert.throws(() => groundRay(0, 0, 1, 1), /coincides/);

// The model assumes a unit integral over solid angle. Three Simpson nodes
// suffice because the Rayleigh density is quadratic in the angle cosine.
close(2*Math.PI/3 * (rayleighPhase(-1) + 4*rayleighPhase(0) + rayleighPhase(1)), 1);
const { direct, ground, facade } = result.pathsWm2sr;
assert.ok(direct > 0 && ground > 0 && facade === 0);
close(direct + ground, result.skyWm2sr);
close(calculate({ surfaces: [] }).skyWm2sr, direct);
close(calculate({ surfaces: [{ ...scene.surfaces[0], reflectance: .4 }] }).skyWm2sr, direct + 2 * ground);
const downOnly = one({ ufr: 0 });
close(downOnly.skyWm2sr, ground / .86);
close(downOnly.groundLux, result.groundLux / .86);
assert.equal(downOnly.pathsWm2sr.direct, 0);
assert.equal(calculate({}, 0).skyWm2sr, 0);
assert.equal(one({ enabled: false }).skyWm2sr, 0);
const twin = calculate({ fixtures: [fixture, { ...fixture, id: 'second', dim: .5 }], dim: .4 });
close(twin.groundLux, .6 * result.groundLux);
close(twin.skyWm2sr, .6 * result.skyWm2sr);
close(twin.contributions[1].skyFraction, 1/3);
assert.equal(twin.skyWm2sr, twin.contributions.reduce((total, c) => total + c.skyWm2sr, 0));
close(twin.contributions[1].pathsWm2sr.ground, .2 * ground);

// One calibration observation sets the amplitude, never the upward flux.
const directReference = { lux: 10, separationM: 3, radiusM: 0 };
const calibrated = { ...fixture, directReference };
const lamp = resolvePhotometry(calibrated, PLANNER_SKY);
assert.equal(lamp.downExponent, 0);
const down = lamp.wattage * lamp.efficacyLmW * (1 - lamp.ufr);
close(groundRay(4, 3, down, lamp.downExponent).groundLux, 2.16);
close(one({ directReference }).pathsWm2sr.direct, direct);
const study = input => makeStudy({ ...scene, fixtures: [input] }, site).scene.lamps[0];
assert.equal(study(fixture).downExponent, 1);
assert.equal(study(calibrated).downExponent, 0);
const preview = previewInput(fixture, 1, { skyModel: PLANNER_SKY, maxBounces: 1 });
const extended = previewInput(fixture, 1, { skyModel: PLANNER_SKY, maxBounces: 8 });
assert.notEqual(preview.key, extended.key);
assert.equal(preview.lamp.downExponent, 1);
assert.equal(previewInput(calibrated, 1, { skyModel: PLANNER_SKY }).lamp.downExponent, 0);
const street = previewPerLumen(preview.lamp, [], false);
assert.equal(street.groundRadiusM, 30);
close(street.directMeanLux * preview.flux, .9 * 13416 / (900 * Math.PI));
assert.equal(street.multiBounceMeanLux, 0);

// Predictions retain the same brightness budget in a search and a replay.
const b = result.forecast.budget;
close(b.skyRatio, 1 + result.skyWm2sr * 683 / (108000 * 10 ** -8.68));
close(b.limitMag, 6.5 + b.gainMag - b.skyLossMag - b.airLossMag);
close(result.forecast.marginMag, b.limitMag - 2);
close(stellarBudget(0, 0, 3, 0, 0).skyLossMag, 2.5 * Math.log10(2));
assert.equal(apertureGain(100, 5).effectiveApertureMm, 35);
const search = findDarkSpots({ scene: { ...scene, surfaces: [] }, site, radius: 100 });
assert.ok(search.spots.length);
for (const spot of search.spots) {
  const { latitudeDeg, longitudeDeg } = spot;
  const moved = replayScene({ scene: { ...scene, surfaces: [] }, observing: { ...site, latitudeDeg, longitudeDeg } });
  close(spot.skyWm2sr, moved.skyWm2sr);
  assert.deepEqual(spot.forecast, moved.forecast);
}

// Reject contradictory model metadata. Old exports keep their exact choice.
for (const [group, key, value] of [
  ['settings', 'phase', 'mixed'], ['settings', 'nominalExponent', 1.7],
  ['settings', 'observerResolutionM', 1],
  ['models', 'sky', MOUNTED_SKY], ['models', 'ground', 'open-ground/2-enu'],
  ['scene', 'skyModel', MOUNTED_SKY]
]) {
  const copy = structuredClone(file);
  copy[group][key] = value;
  assert.throws(() => readScene(copy), /Invalid/);
}
const legacy = exportScene({ ...state, scene: { ...scene, skyModel: MOUNTED_SKY } });
close(legacy.results.groundLux, 13416 * 2.7 * .5**1.35 / (400 * Math.PI), 1e-8);
assert.ok(legacy.results.historicalDirectWm2sr > 0);
assert.notEqual(legacy.results.skyWm2sr, result.skyWm2sr);
assert.deepEqual(replayScene(readScene(legacy)), legacy.results);

// Change one assumption at a time in memory. Never rewrite a v4 file.
const beamOnly = readScene(legacy);
beamOnly.scene.fixtures[0].downExponent = 1;
const changedBeam = replayScene(beamOnly);
close(changedBeam.pathsWm2sr.direct, legacy.results.pathsWm2sr.direct);
close(changedBeam.groundLux, result.groundLux);
for (const [label, row] of [['Version 4', legacy.results], ['Change only the beam', changedBeam], ['Version 5', result]]) {
  assert.ok(guide.includes('| ' + label + ' | ' + guideValues(row).join(' | ') + ' |'), label);
}
const catalogue = singleLampComparison(scene, site, result.contributions[0]);
assert.deepEqual([catalogue.low, catalogue.median, catalogue.high].map(x => x.toFixed(2)), ['1.10', '3.71', '12.62']);

const { surfaces, ...baseline } = scene;
const pair = { observing: site, measuredBackgrounds: state.measuredBackgrounds, active: 'baseline',
  installation: { name: 'Dimming', baseline, alternative: { ...baseline, dim: .5 }, surfaces } };
const paired = exportProject(pair);
assert.equal(paired.models.sky, PLANNER_SKY);
close(paired.results.groundLux.percent, -50);
close(paired.results.skyWm2sr.percent, -50);
assert.equal('historicalDirectWm2sr' in paired.results, false);
assert.deepEqual(replayScene(readScene(paired)), result);
pair.installation.alternative.skyModel = MOUNTED_SKY;
assert.throws(() => exportProject(pair), /matching physics/);

// A pole in the sightline is singular. A black wall blocks even if unlit.
const overhead = { ...scene, surfaces: [], fixtures: [{ ...fixture, lon: site.longitudeDeg, lat: site.latitudeDeg }] };
const singular = plannerResults(overhead, site, { altitudeDeg: 90, azimuthDeg: 0 }, .05);
assert.equal(singular.skyWm2sr, null);
assert.match(singular.reason, /point lamp/);
const wall = { ...scene.surfaces[0], kind: 'facade', reflectance: 0, bearingDeg: 180,
  lon: site.longitudeDeg, lat: site.latitudeDeg + .00002 };
const blocked = replayScene({ scene: { ...scene, surfaces: [wall] }, observing: site });
assert.equal(blocked.obstruction.status, 'building_blocked');
assert.equal(blocked.forecast.visible, false);
assert.equal(blocked.forecast.budget, undefined);
