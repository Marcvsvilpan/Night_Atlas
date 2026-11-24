import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseIes } from '../js/study-ies.js';
import { overlappingBuildings } from '../scripts/project-geometry.mjs';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const source = join(cwd, 'sample_data/park_edge_project');
const tmp = await mkdtemp(join(tmpdir(), 'night-atlas-workflow-'));
const near = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' vs ' + expected);
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const write = (path, data) => writeFile(path, JSON.stringify(data));
const ies = (vertical, horizontal, candela, multiplier = 1, type = 1) =>
  'IESNA:LM-63-2002\nTILT=NONE\n' +
  [1, -1, multiplier, vertical.length, horizontal.length, type, 2, 0, 0, 0, 1, 1, 10,
    ...vertical, ...horizontal, ...candela].join(' ');

const sphere = parseIes(ies([0, 180], [0], [10, 10], 2));
near(sphere.metadata.integratedLumens, 80 * Math.PI);
sphere.photometry.candela.flat().forEach(value => near(value, 20));
const linear = parseIes(ies([0, 90], [0], [0, 90]));
near(linear.metadata.integratedLumens, 360); // 2π ∫ theta_in_degrees sin(theta) dtheta, from nadir to horizon.
assert.equal(linear.photometry.candela[36][0], 0);
for (const [angles, expected] of [[[0, 90], 20], [[0, 180], 20], [[0, 180, 360], 20]]) {
  const grid = parseIes(ies([0, 180], angles,
    angles.flatMap((_, i) => [i === 1 ? 30 : 10, i === 1 ? 30 : 10])));
  near(grid.metadata.integratedLumens, expected * 4 * Math.PI);
  for (let i = 0; i < 72; i++) near(grid.photometry.candela[30][i], grid.photometry.candela[30][71 - i]);
}
assert.throws(() => parseIes(ies([0, 180], [0], [10, 10], 1, 2)), /Type C/);
assert.throws(() => parseIes(ies([0, 180], [0], [10])), /counts/);

const box = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
const solid = (id, rings, baseM = 0, topM = 5) => ({ id, rings, baseM, topM });
const courtyard = solid('courtyard', [box(0, 0, 10, 10), box(3, 3, 7, 7)]);
assert.equal(overlappingBuildings([courtyard, solid('hole', [box(4, 4, 6, 6)])]), null);
assert.equal(overlappingBuildings([courtyard, solid('touch', [box(10, 2, 12, 5)])]), null);
assert.equal(overlappingBuildings([courtyard, solid('stack', [box(0, 0, 10, 10)], 5, 10)]), null);
assert.deepEqual(overlappingBuildings([courtyard, solid('coincident', courtyard.rings)]), ['courtyard', 'coincident']);
const concave = solid('concave', [[[0, 0], [8, 0], [8, 2], [2, 2], [2, 8], [0, 8]]]);
assert.deepEqual(overlappingBuildings([concave, solid('cross', [box(1, 1, 3, 3)])]), ['concave', 'cross']);
assert.equal(overlappingBuildings([concave, solid('outside', [box(3, 3, 5, 5)])]), null);

function run(script, args, failure) {
  const result = spawnSync(process.execPath, ['scripts/' + script + '.mjs', ...args], { cwd, encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, failure ? 1 : 0, result.stderr || result.stdout);
  if (failure) {
    const error = JSON.parse(result.stderr);
    assert.match(error.message, failure);
    assert.ok(error.code && error.action);
  }
}

try {
  const imported = join(tmp, 'import'), studied = join(tmp, 'study'), validated = join(tmp, 'validation'), compared = join(tmp, 'compare');
  const scene = join(imported, 'scene.json'), study = join(studied, 'study.json');
  const settings = join(source, 'settings.json'), measurements = join(source, 'measurements.csv');
  run('import-project', ['--project', source, '--out', imported]);
  const preflight = await read(join(imported, 'preflight.json'));
  assert.equal(preflight.status, 'pass');
  assert.match(preflight.inputHashes['example.ies'], /^[a-f0-9]{64}$/);
  run('study', ['--scene', scene, '--settings', settings, '--out', studied]);
  const validationArgs = ['--arm', 'reflection', '--out', validated];
  run('validate', ['--study', study, '--measurements', measurements, ...validationArgs]);
  const report = await read(join(validated, 'validation.json'));
  assert.deepEqual(report.counts, { tune: 2, eval: 4 });
  assert.ok(report.residuals.every(row => row.siteId !== 'T1'));
  near(report.metrics.biasLx, report.residuals.reduce((sum, row) => sum + row.residualLx, 0) / 4);
  near(report.metrics.maeLx, report.residuals.reduce((sum, row) => sum + Math.abs(row.residualLx), 0) / 4);
  near(report.metrics.rmseLx, Math.sqrt(report.residuals.reduce((sum, row) => sum + row.residualLx ** 2, 0) / 4));
  assert.equal((await readFile(join(validated, 'residuals.csv'), 'utf8')).trim().split('\n').length, 5);
  run('validate', ['--scene', scene, '--settings', settings, '--measurements', measurements, ...validationArgs]);
  assert.deepEqual(await read(join(validated, 'validation.json')), report);

  const override = join(source, 'alternative.json');
  run('compare', ['--scene', scene, '--settings', settings, '--override', override, '--out', compared]);
  const comparison = await read(join(compared, 'comparison.json'));
  const reference = await read(study);
  assert.deepEqual(comparison.grid, reference.grid);
  assert.deepEqual(comparison.settings, reference.manifest.settings);
  assert.deepEqual(comparison.cells.map(cell => cell.bounds), reference.cells.map(cell => cell.bounds));
  assert.equal(comparison.numericalConvergence.status, 'notRun');
  assert.equal((await readFile(join(compared, 'grid-diff.csv'), 'utf8')).trim().split('\n').length, reference.cells.length + 1);
  for (const arm of ['flat', 'occlusion', 'reflection']) {
    const endpoint = comparison.outcomes[arm];
    near(endpoint.delta.meanVegetationLx, -0.35 * reference.ground.meanLux[arm]);
    near(endpoint.delta.upwardLm, -0.35 * reference.upward[arm].upwardLm, 1e-7);
  }

  async function badProject(id, edit, message) {
    const project = join(tmp, id), out = join(tmp, id + '-out');
    await cp(source, project, { recursive: true });
    await edit(project);
    run('import-project', ['--project', project, '--out', out], message);
    assert.equal((await read(join(out, 'preflight.json'))).status, 'fail');
    await assert.rejects(readFile(join(out, 'scene.json')), { code: 'ENOENT' });
  }
  const editJson = (name, change) => async project => {
    const path = join(project, name), value = await read(path);
    change(value);
    await write(path, value);
  };
  await badProject('geographic', editJson('project.json', p => { p.crs = 'EPSG:4326'; }), /UTM/);
  await badProject('degrees', editJson('vegetation.geojson', p => { p.features[0].geometry.coordinates[0][0] = [37.6, 55.7]; }), /UTM metres/);
  await badProject('tilt', async project => {
    const path = join(project, 'example.ies');
    await writeFile(path, (await readFile(path, 'utf8')).replace('TILT=NONE', 'TILT=INCLUDE'));
  }, /TILT=NONE/);
  await badProject('height', editJson('buildings.geojson', p => { delete p.features[0].properties.topM; }), /roof/);
  await badProject('reflectance', editJson('ground.geojson', p => { delete p.features[0].properties.reflectance; }), /reflectance/);
  await badProject('overlap', editJson('buildings.geojson', p => {
    const duplicate = structuredClone(p.features[0]);
    duplicate.properties.id = 'overlap';
    p.features.push(duplicate);
  }), /overlap/);

  const missing = join(tmp, 'missing-split.csv');
  const content = await readFile(measurements, 'utf8');
  await writeFile(missing, content.replaceAll(/,(split|tune|eval)(?=\n)/g, ''));
  const negativeOut = join(tmp, 'negative-validation');
  run('validate', ['--study', study, '--measurements', missing, '--arm', 'reflection', '--out', negativeOut], /split column/);
  await assert.rejects(readFile(join(negativeOut, 'validation.json')), { code: 'ENOENT' });
  await writeFile(missing, content.replace('E1,500013,6100019,0.5,5.8,eval', 'T1,500013,6100019,0.5,5.8,eval'));
  run('validate', ['--study', study, '--measurements', missing, '--arm', 'reflection', '--out', negativeOut], /both tune and eval/);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
console.log('Park-edge CLI workflow, IES integration, and negative preflight checks passed.');
