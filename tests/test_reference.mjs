// Pins the published reference results and the contracts between modules.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { previewGroundIlluminanceAt } from '../js/atlas-preview-physics.js';
import { nearNadirLm, runStudy, studyCsv } from '../js/study.js';
import { runSeasonalStudy } from '../js/study-seasonal.js';
import { syntheticCorridor } from '../js/study-example.js';
import { validateScene } from '../js/study-scene.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, label + ': ' + actual + ' vs ' + expected);

// README "Reference synthetic corridor result", default settings, seed 1000.
// Tolerances match the published rounding (3 decimals for lx, whole lumens).
const reference = runStudy(syntheticCorridor());
const published = {
  flat: { lux: 1.058, upwardLm: 5458, lowAngleLm: 501 },
  occlusion: { lux: 0.510, upwardLm: 1726, lowAngleLm: 162 },
  reflection: { lux: 0.521, upwardLm: 4612, lowAngleLm: 404 }
};
for (const [arm, expected] of Object.entries(published)) {
  near(reference.ground.meanLux[arm], expected.lux, 5e-4, arm + ' mean vegetation lux');
  near(reference.upward[arm].upwardLm, expected.upwardLm, 0.5, arm + ' upward lm');
  near(reference.upward[arm].lowAngleLm, expected.lowAngleLm, 0.5, arm + ' 0–15° elevation lm');
}
assert.equal(reference.ground.thresholds.find(item => item.lux === 1).litToDarkM2, 348);
assert.deepEqual(reference.manifest.angular.elevationEdgesDeg.slice(-2), [75, 90]);
assert.ok(studyCsv(reference).angular.split('\n').slice(1, -1).every(row => Number(row.split(',')[8]) >= -1e-9),
  'Per-bin reflected flux is nonnegative because both arms launch identical paths');

// README "Bare asphalt vs. winter snow" table.
const seasonal = runSeasonalStudy(syntheticCorridor(), {});
const publishedSeasonal = {
  asphalt: { flat: [1.058, 518, 343], occlusion: [0.510, 162, 96], reflection: [0.521, 419, 316] },
  snow: { flat: [1.058, 1450, 1334], occlusion: [0.510, 162, 96], reflection: [0.533, 1019, 1190] }
};
for (const surface of seasonal) {
  for (const [arm, [lux, lowAngleLm, nearNadir]] of Object.entries(publishedSeasonal[surface.id])) {
    const label = surface.id + ' ' + arm;
    near(surface.arms[arm].meanVegetationLux, lux, 5e-4, label + ' lux');
    near(surface.arms[arm].lowAngleLm, lowAngleLm, 0.5, label + ' 0–15° elevation lm');
    near(surface.arms[arm].nearNadirLm, nearNadir, 0.5, label + ' 0–15° off nadir lm');
  }
}
assert.throws(() => nearNadirLm({ bins: [{ minDeg: 60, maxDeg: 90, upwardLm: 1 }] }), /75–90°/);

// The Atlas preview and the paired solver evaluate the same direct law at the same point.
const square = (west, south, east, north) => [[[west, south], [east, south], [east, north], [west, north]]];
const point = { ...syntheticCorridor(), id: 'matched-point', buildings: [], ground: [], defaultReflectance: 0,
  domain: [-100, -100, 100, 100], receivers: [9.75, -0.25, 10.25, 0.25], planeM: 30,
  streetEdges: [[[0, -1], [0, 1]]], vegetation: [square(9.75, -0.25, 10.25, 0.25)],
  lamps: [{ id: 'A', position: [0, 0, 10], lumens: 9600, dim: 1, yawDeg: 0, tiltDeg: 0,
    photometry: { upwardFraction: 0.14, downExponent: 1.7, upExponent: 0.4 } }] };
const solverLux = runStudy(point, { raysPerLamp: 256, cellM: 0.5, subsamples: 1, bounces: 1 }).cells[0].flatDirectLux;
near(previewGroundIlluminanceAt(10, 10, 9600 / 130, 130, 1, 0.14, 1.7), solverLux, 1e-12, 'preview vs solver direct lux');

// Overlapping solids are rejected by the shared scene validator, so every entry point agrees.
const corridor = syntheticCorridor();
const duplicate = { ...corridor.buildings[0], id: 'duplicate' };
assert.throws(() => validateScene({ ...corridor, buildings: [...corridor.buildings, duplicate] }),
  error => error.code === 'OVERLAPPING_SOLIDS' && /overlap/.test(error.message));

// Every literal element ID the browser modules look up exists in index.html.
const html = await readFile(join(root, 'index.html'), 'utf8');
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
for (const file of (await readdir(join(root, 'js'))).filter(name => name.endsWith('.js'))) {
  const source = await readFile(join(root, 'js', file), 'utf8');
  for (const [, byId, bySelector] of source.matchAll(/getElementById\(\s*["']([\w-]+)["']\s*\)|querySelector\(\s*["']#([\w-]+)["']\s*\)/g)) {
    const id = byId ?? bySelector;
    assert.ok(ids.has(id), file + ' looks up missing #' + id);
  }
  assert.doesNotMatch(source, /querySelector\(\s*["']canvas["']\s*\)/, file + ' must select canvases by ID');
}

// The study CLI uses the shared diagnostics and runs the convergence report end to end.
const tmp = await mkdtemp(join(tmpdir(), 'night-atlas-reference-'));
try {
  const study = args => spawnSync(process.execPath, ['scripts/study.mjs', ...args], { cwd: root, encoding: 'utf8' });
  const settings = join(tmp, 'settings.json');
  await writeFile(settings, JSON.stringify({ raysPerLamp: 1024, cellM: 4, bounces: 2 }));
  const converged = study(['--settings', settings, '--convergence', '--out', join(tmp, 'convergence')]);
  assert.equal(converged.status, 0, converged.stderr);
  const report = JSON.parse(await readFile(join(tmp, 'convergence', 'study.json'), 'utf8')).convergence;
  assert.deepEqual(report.numerical.map(item => item.check),
    ['receiver cell size', 'direct subcell sampling', 'bounce limit', 'transport domain', 'canopy plane height']);
  assert.deepEqual(report.rayBudgets.map(budget => budget.runs.length), [8, 8]);

  const scene = join(tmp, 'overlap.json');
  await writeFile(scene, JSON.stringify({ ...corridor, buildings: [...corridor.buildings, duplicate] }));
  const rejected = study(['--scene', scene]);
  assert.equal(rejected.status, 1);
  assert.match(JSON.parse(rejected.stderr).message, /overlap/);
  const both = study(['--seasonal', '--convergence']);
  assert.equal(both.status, 1);
  assert.match(JSON.parse(both.stderr).message, /separately/);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
console.log('Reference results, preview–solver agreement, DOM wiring, and study CLI checks passed.');
