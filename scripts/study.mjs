import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { performance } from 'node:perf_hooks';
import { runStudy, studyCsv } from '../js/study.js';
import { runSeasonalStudy } from '../js/study-seasonal.js';
import { syntheticCorridor } from '../js/study-example.js';

const { values } = parseArgs({ options: {
  scene: { type: 'string' }, settings: { type: 'string' }, out: { type: 'string' },
  seasonal: { type: 'boolean' }, convergence: { type: 'boolean' }, help: { type: 'boolean' }
} });
if (values.help) {
  console.log('npm run study -- [--scene scene.json] [--settings settings.json] [--out directory] [--convergence | --seasonal]');
  process.exit(0);
}
const scene = values.scene ? JSON.parse(await readFile(values.scene, 'utf8')) : syntheticCorridor();
const settings = values.settings ? JSON.parse(await readFile(values.settings, 'utf8')) : {};
const start = performance.now();
if (values.seasonal) {
  if (values.convergence) throw new Error('Run --seasonal and --convergence separately.');
  const surfaces = runSeasonalStudy(scene, settings);
  const report = {
    scene: scene.id,
    kind: scene.kind,
    angleConvention: {
      lowAngleLm: '0–15° above the horizon',
      nearNadirLm: '75–90° above the horizon, equivalent to 0–15° off nadir'
    },
    surfaces
  };
  const output = JSON.stringify(report, null, 2) + '\n';
  if (values.out) {
    await mkdir(values.out, { recursive: true });
    await writeFile(join(values.out, 'seasonal.json'), output);
  }
  process.stdout.write(output);
  process.exit(0);
}
const result = runStudy(scene, settings);
const summary = result => ({
  meanVegetationLux: result.ground.meanLux,
  thresholds: result.ground.thresholds,
  upward: Object.fromEntries(Object.entries(result.upward).map(([arm, data]) => [arm, {
    upwardLm: data.upwardLm, fractionOfEmitted: data.fractionOfEmitted, lowAngleLm: data.lowAngleLm,
    nearZenithLm: data.nearZenithLm, sideLm: data.sideLm, residualLm: data.residualLm,
    launchIntegrationErrorLm: data.launchIntegrationErrorLm, balanceErrorLm: data.balanceErrorLm
  }])),
  groundDifferences: result.ground.differences,
  upwardDifferences: result.upwardDifferences
});
const baseline = summary(result);
function sensitivity(scene, result) {
  const settings = result.manifest.settings;
  const thresholdLx = settings.thresholds.includes(1) ? 1 : settings.thresholds[0];
  const targets = scene.kind === 'synthetic' ? {
    netMeanVegetationLux: 0.01, litToDarkM2: 10, darkToLitM2: 10, netLowAngleLm: 10
  } : null;
  function outcomes(run) {
    const { litToDarkM2, darkToLitM2 } = run.ground.thresholds.find(item => item.lux === thresholdLx);
    return {
      endpoints: { netMeanVegetationLux: run.ground.differences.net.meanLux, litToDarkM2, darkToLitM2,
        netLowAngleLm: run.upwardDifferences.net.lowAngleLm },
      transport: Object.fromEntries(Object.entries(run.upward).map(([arm, data]) => [arm, {
        sideLm: data.sideLm, residualLm: data.residualLm,
        launchIntegrationErrorLm: data.launchIntegrationErrorLm, balanceErrorLm: data.balanceErrorLm
      }]))
    };
  }
  function compare(reference, endpoints) {
    return Object.fromEntries(Object.keys(reference).map(key => {
      const change = endpoints[key] - reference[key];
      const tolerance = targets?.[key] ?? null;
      return [key, { change, tolerance, passes: tolerance === null ? null : Math.abs(change) <= tolerance }];
    }));
  }
  const reference = outcomes(result);
  const seeds = Array.from({ length: 8 }, (_, index) => (settings.seed + index) >>> 0);
  const rayBudgets = [settings.raysPerLamp, settings.raysPerLamp * 4].map(raysPerLamp => {
    const runs = seeds.map(seed => ({ seed, ...outcomes(seed === settings.seed && raysPerLamp === settings.raysPerLamp ?
      result : runStudy(scene, { ...settings, seed, raysPerLamp })) }));
    const statistics = Object.fromEntries(Object.keys(reference.endpoints).map(key => {
      const samples = runs.map(({ endpoints }) => endpoints[key]);
      const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
      const sampleSd = Math.sqrt(samples.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (samples.length - 1));
      return [key, { mean, sampleSd, min: Math.min(...samples), max: Math.max(...samples) }];
    }));
    return { raysPerLamp, runs, statistics };
  });
  const means = budget => Object.fromEntries(Object.entries(budget.statistics).map(([key, stats]) => [key, stats.mean]));
  const [west, south, east, north] = scene.domain;
  const variants = [
    { check: 'receiver cell size', settings: { cellM: settings.cellM >= 0.1 ? settings.cellM / 2 : settings.cellM * 2 } },
    { check: 'direct subcell sampling', settings: { subsamples: settings.subsamples <= 8 ? settings.subsamples * 2 : Math.floor(settings.subsamples / 2) } },
    { check: 'bounce limit', settings: { bounces: settings.bounces <= 30 ? settings.bounces + 2 : settings.bounces - 2 } }
  ];
  if (scene.kind === 'synthetic') {
    variants.push(
      { check: 'transport domain', scene: { domain: [west - (east - west) / 2, south - (north - south) / 2,
        east + (east - west) / 2, north + (north - south) / 2] } },
      { check: 'canopy plane height', scene: { planeM: scene.planeM + 6 } }
    );
  }
  const numerical = variants.map(variant => {
    const run = runStudy({ ...scene, ...variant.scene }, { ...settings, ...variant.settings });
    const outcome = outcomes(run);
    return { check: variant.check, changes: variant.settings ?? variant.scene, ...outcome,
      comparison: compare(reference.endpoints, outcome.endpoints) };
  });
  const reflectanceStress = [0.8, 1.2].map(multiplier => {
    const scale = value => Math.min(1, value * multiplier);
    const run = runStudy({ ...scene, defaultReflectance: scale(scene.defaultReflectance),
      ground: scene.ground.map(patch => ({ ...patch, reflectance: scale(patch.reflectance) })),
      buildings: scene.buildings.map(building => ({ ...building, facadeReflectance: scale(building.facadeReflectance),
        roofReflectance: scale(building.roofReflectance) })) }, settings);
    const outcome = outcomes(run);
    const change = Object.fromEntries(Object.entries(outcome.endpoints).map(([key, value]) => [key, value - reference.endpoints[key]]));
    return { multiplier, ...outcome, change };
  });
  return { thresholdLx, targets, baseline: reference, rayBudgets,
    rayBudgetComparison: compare(means(rayBudgets[0]), means(rayBudgets[1])), numerical,
    boundaryNote: scene.kind === 'surveyed' ? 'Run separately prepared surveyed boundary scenes with matching settings.' : null,
    reflectanceNote: 'Illustrative reflectance changes, capped at 1. These are not measured uncertainty bounds.', reflectanceStress };
}
const convergence = values.convergence ? sensitivity(scene, result) : [];
const elapsedMs = Math.round(performance.now() - start);
if (values.out) {
  await mkdir(values.out, { recursive: true });
  const csv = studyCsv(result);
  await Promise.all([
    writeFile(join(values.out, 'study.json'), JSON.stringify({ ...result, convergence, elapsedMs }, null, 2) + '\n'),
    writeFile(join(values.out, 'ground.csv'), csv.ground),
    writeFile(join(values.out, 'angular.csv'), csv.angular)
  ]);
}
console.log(JSON.stringify({ scene: scene.id, kind: scene.kind, elapsedMs, ...baseline, ...(values.convergence ? { convergence } : {}) }, null, 2));
