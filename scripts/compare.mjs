import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { ARM_NAMES, runStudy } from '../js/study.js';
import { parseIes } from '../js/study-ies.js';
import { number, validateScene } from '../js/study-scene.js';
import { overlappingBuildings } from './project-geometry.mjs';
import { args, atomicWrite, command, csv, json, pretty, problem, projectPath, readInput } from './project-io.mjs';

const usage = 'npm run compare -- --scene scene.json [--settings settings.json] --override alternative.json [--convergence-report study.json] --out directory';
const arms = Object.keys(ARM_NAMES);
function keys(object, allowed, label) {
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw new Error(label + ' must be an object.');
  for (const key of Object.keys(object)) if (!allowed.includes(key)) throw new Error('Unknown ' + label + ' field: ' + key);
}

async function buildAlternative(scene, override, inputPath, iesHashes) {
  keys(override, ['id', 'groundReflectance', 'fixtures'], 'override');
  if (typeof override.id !== 'string' || !override.id.trim() || override.id === scene.id) {
    throw new Error('Override requires a nonempty id distinct from the baseline scene id.');
  }
  const alternative = structuredClone(scene);
  alternative.id = override.id;
  if (Object.hasOwn(override, 'groundReflectance')) {
    const reflectance = number(override.groundReflectance, 'Ground reflectance', 0, 1);
    alternative.defaultReflectance = reflectance;
    alternative.ground.forEach(patch => { patch.reflectance = reflectance; });
  }
  if (Object.hasOwn(override, 'fixtures')) {
    keys(override.fixtures, scene.lamps.map(lamp => lamp.id), 'fixture ID');
    for (const [id, change] of Object.entries(override.fixtures)) {
      keys(change, ['dim', 'iesFile', 'upwardFraction'], 'fixture override');
      const lamp = alternative.lamps.find(item => item.id === id);
      if (Object.hasOwn(change, 'dim')) lamp.dim = number(change.dim, id + ' dim', 0, 1);
      if (Object.hasOwn(change, 'iesFile')) {
        const path = projectPath(dirname(resolve(inputPath)), change.iesFile);
        lamp.photometry = await readInput(path, text => {
          iesHashes[change.iesFile] = createHash('sha256').update(text).digest('hex');
          return parseIes(text).photometry;
        });
      }
      if (Object.hasOwn(change, 'upwardFraction')) {
        if (lamp.photometry.candela) throw new Error(id + ' has measured photometry; use an IES swap to change its angular profile.');
        lamp.photometry.upwardFraction = number(change.upwardFraction, id + ' upward fraction', 0, 1);
      }
    }
  }
  return alternative;
}

function endpoints(result, arm) {
  const upward = result.upward[arm];
  return { meanVegetationLx: result.ground.meanLux[arm], upwardLm: upward.upwardLm,
    lowElevationLm: upward.lowAngleLm, nearNadirLm: upward.bins.find(bin => bin.minDeg === 75 && bin.maxDeg === 90).upwardLm };
}

await command(async () => {
  const options = args(usage, ['scene', 'settings', 'override', 'convergence-report', 'out'], ['scene', 'override', 'out']);
  if (!options) return;
  const scene = await json(options.scene);
  const pair = overlappingBuildings(validateScene(scene).buildings);
  if (pair) throw problem('OVERLAPPING_SOLIDS', 'Buildings overlap in footprint and height.', options.scene,
    'Fix the project geometry and re-import it.', pair);
  const settings = options.settings ? await json(options.settings) : {};
  const override = await json(options.override);
  const iesHashes = Object.create(null);
  let alternative;
  try { alternative = await buildAlternative(scene, override, options.override, iesHashes); } catch (error) {
    if (error.diagnostic) throw error;
    throw problem('OVERRIDE', error.message, options.override, 'Check the scenario fields and fixture IDs.');
  }
  const before = runStudy(scene, settings);
  let numericalConvergence = { status: 'notRun' };
  if (options['convergence-report']) {
    const file = options['convergence-report'];
    const report = await json(file);
    try {
      assert.deepEqual(report.manifest, before.manifest);
      assert.ok(report.convergence?.baseline && Array.isArray(report.convergence.numerical));
    } catch {
      throw problem('CONVERGENCE', 'Convergence input does not match this baseline or has no convergence results.', file,
        'Export a study with --convergence, using the same scene and settings.');
    }
    numericalConvergence = { status: 'baselineOnly', report: report.convergence };
  }
  const after = runStudy(alternative, settings);
  assert.deepEqual(after.manifest.settings, before.manifest.settings);
  assert.equal(after.manifest.version, before.manifest.version);
  assert.deepEqual(after.grid, before.grid);
  const cells = before.cells.map((cell, index) => {
    const other = after.cells[index];
    assert.deepEqual([other.row, other.col, other.bounds], [cell.row, cell.col, cell.bounds]);
    return { row: cell.row, col: cell.col, bounds: cell.bounds,
      deltaLx: Object.fromEntries(arms.map(arm => [arm, other.lux[arm] - cell.lux[arm]])) };
  });
  const outcomes = Object.fromEntries(arms.map(arm => {
    const baseline = endpoints(before, arm), alternative = endpoints(after, arm);
    return [arm, { baseline, alternative,
      delta: Object.fromEntries(Object.keys(baseline).map(key => [key, alternative[key] - baseline[key]])) }];
  }));
  const report = { type: 'night-atlas-comparison', version: 1, baselineId: scene.id, alternativeId: alternative.id, crs: scene.crs,
    solverVersion: before.manifest.version, settings: before.manifest.settings, grid: before.grid,
    deltaConvention: 'Alternative minus baseline', upward: 'Simulated flux in lm; near nadir is 75–90° elevation',
    provenance: { baselineScene: scene, alternativeScene: alternative, override, iesHashes }, numericalConvergence, outcomes, cells };
  const header = ['row', 'col', 'west_m', 'south_m', 'east_m', 'north_m', ...arms.map(arm => arm + '_delta_lx')];
  await atomicWrite(options.out, 'grid-diff.csv', csv([header, ...cells.map(cell =>
    [cell.row, cell.col, ...cell.bounds, ...arms.map(arm => cell.deltaLx[arm])])]));
  await atomicWrite(options.out, 'comparison.json', pretty(report));
  console.log(pretty({ baselineId: scene.id, alternativeId: alternative.id,
    delta: Object.fromEntries(arms.map(arm => [arm, outcomes[arm].delta])) }).trimEnd());
});
