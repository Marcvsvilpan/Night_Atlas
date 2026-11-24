import { runStudy, STUDY_VERSION } from '../js/study.js';
import { validateScene } from '../js/study-scene.js';
import { measurementHeight, validateGround } from '../js/study-validate.js';
import { overlappingBuildings, utmPoint } from './project-geometry.mjs';
import { args, atomicWrite, command, csv, json, numeric, parseCsv, pretty, problem, readInput } from './project-io.mjs';

const usage = 'npm run validate -- (--study study.json | --scene scene.json [--settings settings.json]) --measurements measurements.csv --arm flat|occlusion|reflection --out directory';
const columns = ['site_id', 'x_m', 'y_m', 'sensor_height_m', 'lux', 'split'];

await command(async () => {
  const options = args(usage, ['study', 'scene', 'settings', 'measurements', 'arm', 'out'], ['measurements', 'arm', 'out']);
  if (!options) return;
  if (Boolean(options.study) === Boolean(options.scene) || (options.study && options.settings)) {
    throw problem('ARGUMENT', 'Specify either --study or --scene; --settings is only valid with --scene.', '--study/--scene', usage);
  }
  if (!['flat', 'occlusion', 'reflection'].includes(options.arm)) {
    throw problem('ARGUMENT', 'Unknown study arm.', '--arm', 'Choose flat, occlusion, or reflection.');
  }
  const study = options.study ? await json(options.study) : null;
  if (options.study && study?.manifest?.version !== STUDY_VERSION) {
    throw problem('STUDY_VERSION', 'The study must use the current solver version.', options.study, 'Run the original scene with npm run study again.');
  }
  const source = options.scene ? await json(options.scene) : study.manifest.scene;
  const scene = validateScene(source);
  const pair = overlappingBuildings(scene.buildings);
  if (pair) throw problem('OVERLAPPING_SOLIDS', 'Buildings overlap in footprint and height.', options.scene ?? options.study,
    'Fix the building geometry and re-run the import.', pair);
  const measurements = await readInput(options.measurements, text => parseCsv(text, columns).map((row, i) => {
    try {
      const xM = numeric(row.x_m, 'x_m'), yM = numeric(row.y_m, 'y_m');
      if (/^EPSG:32[67]/.test(scene.crs)) utmPoint([xM, yM]);
      if (!['tune', 'eval'].includes(row.split)) throw new Error('split must be tune or eval.');
      const lux = numeric(row.lux, 'lux');
      if (!row.site_id || lux < 0) throw new Error('site_id is required and lux must be nonnegative.');
      return { record: i + 2, siteId: row.site_id, xM, yM, sensorHeightM: numeric(row.sensor_height_m, 'sensor_height_m'),
        lux, split: row.split };
    } catch (error) {
      throw problem('MEASUREMENT', error.message, options.measurements, 'Check the coordinate, sensor height, lux, and split fields.', i + 2);
    }
  }));
  let report;
  try {
    const height = measurementHeight(measurements);
    const settings = options.settings ? await json(options.settings) : {};
    if (settings.receiverHeightM !== undefined && settings.receiverHeightM !== height) {
      throw new Error('settings.receiverHeightM does not match the measurement height.');
    }
    const result = study ?? runStudy(source, { ...settings, receiverHeightM: height });
    report = validateGround(result, measurements, options.arm);
  } catch (error) {
    if (error.diagnostic) throw error;
    throw problem('VALIDATION', error.message, options.measurements, 'Check split assignments and match measurement coordinates and height to the study grid.');
  }
  const rows = [['record', 'site_id', 'x_m', 'y_m', 'sensor_height_m', 'observed_lx', 'predicted_lx', 'residual_lx'],
    ...report.residuals.map(r => [r.record, r.siteId, r.xM, r.yM, r.sensorHeightM, r.observedLx, r.predictedLx, r.residualLx])];
  await atomicWrite(options.out, 'residuals.csv', csv(rows));
  await atomicWrite(options.out, 'validation.json', pretty(report));
  console.log(pretty({ quantity: report.quantity, counts: report.counts, ...report.metrics }).trimEnd());
});
