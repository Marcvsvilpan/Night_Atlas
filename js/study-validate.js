import { ARM_NAMES } from './study.js';
import { contains } from './study-scene.js';

export function measurementHeight(measurements) {
  if (!measurements.length) throw new Error('Provide at least one measurement.');
  const height = measurements[0].sensorHeightM;
  if (!Number.isFinite(height) || height < 0 || measurements.some(row => row.sensorHeightM !== height)) {
    throw new Error('All observations must use the same nonnegative sensor height.');
  }
  return height;
}

export function validateGround(result, measurements, arm) {
  if (!Object.hasOwn(ARM_NAMES, arm)) throw new Error('Choose flat, occlusion, or reflection.');
  const { manifest, grid, cells } = result;
  if (!manifest?.scene || !grid || !Array.isArray(cells) ||
      !Number.isInteger(grid.width) || grid.width < 1 || !Number.isInteger(grid.height) || grid.height < 1 ||
      cells.length !== grid.width * grid.height || !Array.isArray(manifest.scene.receivers) ||
      !Number.isFinite(manifest.settings?.cellM) || manifest.settings.cellM <= 0) {
    throw new Error('Use an exported Night Atlas study.json with its manifest and receiver grid.');
  }
  const sensorHeightM = measurementHeight(measurements);
  if (manifest.settings.receiverHeightM !== sensorHeightM) {
    throw new Error('Sensor height does not match receiverHeightM. Re-run the study at the measurement height.');
  }

  const sites = new Map(), locations = new Map(), residuals = [];
  const counts = { tune: 0, eval: 0 };
  const bounds = manifest.scene.receivers;
  for (const row of measurements) {
    const { siteId, xM, yM, lux, split } = row;
    if (!siteId || !['tune', 'eval'].includes(split) || ![xM, yM, lux].every(Number.isFinite) || lux < 0) {
      throw new Error('Invalid site ID, coordinate, lux, or split on measurement record ' + row.record + '.');
    }
    const location = xM + ',' + yM;
    if ((sites.has(siteId) && sites.get(siteId) !== split) ||
        (locations.has(location) && locations.get(location) !== split)) {
      throw new Error('Site or location appears in both tune and eval on measurement record ' + row.record + '.');
    }
    sites.set(siteId, split);
    locations.set(location, split);
    if (!contains(bounds, xM, yM)) throw new Error('Measurement record ' + row.record + ' is outside the receiver grid.');
    const col = Math.floor((xM - bounds[0]) / manifest.settings.cellM);
    const gridRow = Math.floor((yM - bounds[1]) / manifest.settings.cellM);
    const cell = cells[gridRow * grid.width + col];
    const predictedLx = cell?.lux?.[arm];
    if (cell?.row !== gridRow || cell.col !== col || !Array.isArray(cell.bounds) ||
        !contains(cell.bounds, xM, yM) || !Number.isFinite(predictedLx) || predictedLx < 0) {
      throw new Error('Invalid prediction cell for measurement record ' + row.record + '.');
    }
    counts[split]++;
    if (split === 'eval') residuals.push({
      record: row.record, siteId, xM, yM, sensorHeightM, observedLx: lux, predictedLx, residualLx: predictedLx - lux
    });
  }
  if (!counts.eval) throw new Error('At least one eval observation is required.');
  const mean = transform => residuals.reduce((sum, point) => sum + transform(point.residualLx), 0) / counts.eval;
  const metrics = { biasLx: mean(value => value), maeLx: mean(Math.abs), rmseLx: Math.sqrt(mean(value => value ** 2)) };
  if (!Object.values(metrics).every(Number.isFinite)) throw new Error('Measurements produced non-finite metrics; check lux units.');
  return { type: 'night-atlas-validation', version: 1, quantity: 'Ground illuminance only', units: 'lx',
    sceneId: manifest.scene.id, crs: manifest.scene.crs, solverVersion: manifest.version, settings: manifest.settings,
    arm, sampling: 'Receiver cell average, weighted equally per eval observation',
    residualConvention: 'Predicted minus observed', sensorHeightM, counts, metrics, residuals };
}
