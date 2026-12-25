import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readProject, replay, exportProject, exampleInstallation } from '../../js/model/installation.js';
import { surfaceGlow, MOUNTED_SKY } from '../../js/model/surface-sky.js';
import { satelliteClass, satelliteClasses, missingClass } from '../../js/model/satellite-class.js';

const project = JSON.parse(readFileSync(new URL('../../docs/examples/synthetic-reflection.json', import.meta.url)));
const state = readProject(project), { installation, observing } = state;
const replayed = replay(readProject(exportProject(state)));
assert.deepEqual(replayed, replay(state));
const expected = structuredClone(project.results);
for (const [body, angle] of [['moon', 'azimuthDeg'], ['sun', 'azimuthDeg'], ['target', 'moonSeparationDeg']]) {
  const value = replayed.geometry[body][angle];
  assert.ok(Math.abs(value - expected.geometry[body][angle]) < 1e-12, body + ' ' + angle);
  expected.geometry[body][angle] = value;
}
assert.deepEqual(replayed, expected);
const { altitudeDeg, azimuthDeg } = project.results.targetDirection;
const ground = installation.surfaces[0], fixtures = installation.baseline.fixtures;
const run = (surfaces, options) => surfaceGlow(fixtures, observing, altitudeDeg, azimuthDeg, surfaces, options);
const base = run([ground]);
const previous = run([ground], { transportVersion: 'surface-glow/3-mounted' });
assert.ok(Math.abs(previous.paths.ground / 1.7700649852788198e-10 - 1) < 1e-12);
const mounted = run([ground], { transportVersion: MOUNTED_SKY });
const refined = run([ground], { transportVersion: MOUNTED_SKY, cells: 16 });
assert.ok(Math.abs(mounted.paths.ground / refined.paths.ground - 1) < .0005);
assert.ok(Math.abs(mounted.budget.interceptedW / refined.budget.interceptedW - 1) < .0005);
assert.equal(base.paths.direct, 0);
assert.equal(base.referenceWm2sr, 0);
assert.ok(base.paths.ground > 0);
assert.equal(project.results.skyWm2sr.alternative, 0);
assert.equal(run([{ ...ground, reflectance: 0 }]).radianceWm2sr, 0);
assert.equal(run([ground], { opticalDepth: 0 }).radianceWm2sr, 0);
assert.ok(base.budget.interceptedW < base.budget.emittedW);
assert.ok(Math.abs(base.budget.reflectedW - ground.reflectance * base.budget.interceptedW) < 1e-12);
let incidentW = 0;
const lamp = fixtures[0], sides = 4096;
for (let i = 0; i < sides; i++) {
  const phi = (i + .5) * 2*Math.PI/sides;
  const radiusM = 4/Math.max(Math.abs(Math.cos(phi)),Math.abs(Math.sin(phi)));
  const cosine = lamp.heightM / Math.hypot(radiusM,lamp.heightM);
  incidentW += base.budget.emittedW * (1 - cosine**2.7)/sides;
}
assert.ok(Math.abs(base.budget.interceptedW/incidentW - 1) < .011);
const surfaceError = Math.abs(base.radianceWm2sr/run([ground], { cells: 16 }).radianceWm2sr - 1);
const rayError = Math.abs(base.radianceWm2sr/run([ground], { subdivisions: 1024 }).radianceWm2sr - 1);
assert.ok(surfaceError < .011 && rayError < .00001);
const wall = exampleInstallation().surfaces[1];
assert.ok(run([wall]).paths.facade > 0);
assert.equal(run([{ ...wall, bearingDeg: 90 }]).paths.facade, 0);
const blocker = { ...wall, lon: (wall.lon + lamp.lon)/2, widthM: 20, lengthM: 20, reflectance: 0 };
assert.equal(run([wall, blocker]).paths.facade, 0);
const props = { sensor: 'VIIRS DNB', units: 'nW cm⁻² sr⁻¹', valid: true };
for (const [value, index] of [[0,0],[4.99,0],[5,1],[14.99,1],[15,2],[50,2],[50.01,3]]) assert.equal(satelliteClass({ ...props, radiance: value }), satelliteClasses[index]);
for (const value of [null, undefined, '0', -9999]) assert.equal(satelliteClass({ ...props, radiance: value }), missingClass);
assert.equal(satelliteClass({ ...props, valid: false, radiance: 0 }), missingClass);
assert.equal(satelliteClass({ ...props, units: 'W m⁻² sr⁻¹', radiance: 0 }), null);
console.log('Synthetic scene relative deviations: surface refinement', surfaceError, 'sightline refinement', rayError, 'intercepted-power estimate', base.budget.interceptedW/incidentW-1);
