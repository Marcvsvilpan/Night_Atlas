import assert from 'node:assert/strict';
import { contrastWeights, contrastUncertainty, summarizeSessions } from '../../js/model/field-statistics.js';
import { surfaceGlow } from '../../js/model/surface-sky.js';
import { readFileSync } from 'node:fs';
import { readProject, exportProject } from '../../js/model/installation.js';
import { directHorizontalLuxAt } from '../../js/model/ground-photometry.js';
const close = (a, b, tolerance = 1e-12) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
const exposures = [0, 2, 8].map((t, i) => ({ state: i === 1 ? 'alternative' : 'baseline',
  startUtc: new Date(t * 1000).toISOString(), endUtc: new Date((t + 1) * 1000).toISOString() }));
const weights = contrastWeights(exposures);
assert.deepEqual(weights, [-.75, 1, -.25]);
// Linear drifting background 10 + 2t, plus a true alternative effect -3.
const readings = [11, 12, 27];
close(weights.reduce((s, w, i) => s + w * readings[i], 0), -3);
const reversed = exposures.map(e => ({ ...e, state: e.state === 'baseline' ? 'alternative' : 'baseline' }));
assert.deepEqual(contrastWeights(reversed), [.75, -1, .25]);
close(contrastUncertainty([-1, 1], [2, 3], [[1, .5], [.5, 1]]), Math.sqrt(7));
close(contrastUncertainty(weights, [2, 2, 2], [[1,0,0],[0,1,0],[0,0,1]]), Math.sqrt(6.5));
close(contrastUncertainty(weights, [2, 2, 2], [[1,1,1],[1,1,1],[1,1,1]]), 0);
assert.throws(() => contrastUncertainty(weights, [2,2,2], [[1,.9,.9],[.9,1,-.9],[.9,-.9,1]]), /positive semidefinite/);
const rows = [{ session:'one', residual:2, directResidual:3 }, ...Array.from({length:9}, () => ({session:'two',residual:-4,directResidual:-6}))];
const summary = summarizeSessions(rows);
assert.equal(summary.bias, -1); assert.equal(summary.meanAbsoluteError, 3); assert.equal(summary.reflectionImprovement, 1.5);
assert.equal(summarizeSessions([]).bias, null);
close(directHorizontalLuxAt({radiusM:0,lampHeightM:10,receiverHeightM:2,downwardLm:1000}), 1000 * 2.7 / (2 * Math.PI * 8 ** 2));
assert.equal(directHorizontalLuxAt({radiusM:1,lampHeightM:2,receiverHeightM:3,downwardLm:1000}), 0);
assert.throws(() => directHorizontalLuxAt({radiusM:0,lampHeightM:2,receiverHeightM:2,downwardLm:1000}), /coincides/);
const project = JSON.parse(readFileSync('docs/examples/synthetic-reflection.json'));
project.installation.baseline.fixtures[0].z_ground = 3;
const state = readProject(project);
assert.equal(readProject(exportProject(state)).installation.baseline.fixtures[0].z_ground, 3);
// Translation of all vertical coordinates preserves local geometry. The field slab
// top is translated relative to the observer, so a small residual is expected.
const lamp = { ...state.installation.baseline.fixtures[0], z_ground: 0 };
const site = { ...state.observing, h_observer: 2, z_ground: 0 };
const options = { transportVersion: 'surface-glow/2-field', subdivisions: 1024 };
const elevated = surfaceGlow([{ ...lamp, ufr:.14 }], site, 60, 20, [], options);
const equivalent = surfaceGlow([{ ...lamp, heightM:8, ufr:.14 }], {...site,h_observer:0}, 60, 20, [], options);
assert.ok(Math.abs(elevated.paths.direct / equivalent.paths.direct - 1) < .001);
const ground = state.installation.surfaces;
assert.ok(surfaceGlow([lamp], site, 60, 20, ground, options).paths.ground > 0);
assert.match(surfaceGlow([lamp], {...site,h_observer:8000},60,20,ground,options).reason,/height/);
console.log('Field contrasts: linear drift, covariance, session weighting, height and persistence checks passed.');
