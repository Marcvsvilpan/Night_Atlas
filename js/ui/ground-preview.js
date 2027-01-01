import { GROUND_GRID, previewFixture } from '../model/atlas-preview-physics.js?v=95b15c103252';
import { resolvePhotometry } from '../model/ground-photometry.js?v=95b15c103252';
import { emittedLumens } from '../model/lamp-output.js?v=95b15c103252';
import { sampleLuxField } from './lux-palette.js?v=95b15c103252';

// Geometry and reflection are independent of total flux. Sample per lumen,
// then scale the linear values before color mapping, including at zero output.
export function previewInput(fixture, dim, { skyModel, maxBounces } = {}) {
  const resolved = resolvePhotometry(fixture, skyModel);
  const { lon, lat, heightM, ufr, downExponent, z_ground } = resolved;
  const lamp = { lon, lat, heightM, ufr, downExponent, z_ground, maxBounces, wattage: 1, efficacyLmW: 1 };
  return { lamp, key: JSON.stringify(lamp), flux: emittedLumens(resolved, dim) };
}

// Narrow sectors near the lamp are much thinner than a radial cell.
// Average across equal-area neighbours within a ring for display. Exchange
// equal amounts, preserving each ring's flux and leaving empty cells dark.
export function displayBounce(cells) {
  const { azimuths, rings } = GROUND_GRID;
  const field = cells.slice();
  for (let r = 0; r < rings; r++) {
    const width = Math.min(azimuths / 4, Math.round(azimuths / (2 * Math.PI * (r + .5))));
    for (let a = 0; a < azimuths; a++) {
      const i = a * rings + r;
      if (!cells[i]) continue;
      for (let k = 1; k <= width; k++) {
        const j = (a + k) % azimuths * rings + r;
        if (!cells[j]) break;
        const delta = (cells[i] - cells[j]) / (2 * width + 1);
        field[i] -= delta;
        field[j] += delta;
      }
    }
  }
  return Float32Array.from(field);
}

export function previewPerLumen(lamp, buildings, includeDots = true) {
  const trace = previewFixture(lamp, buildings, 1, { maxBounces: lamp.maxBounces });
  const closest = trace.rayHits.reduce((best, hit, i, hits) =>
    hit.hitWall && (best < 0 || hit.z > hits[best].z) ? i : best, -1);
  const dots = includeDots ? sampleLuxField(trace.groundRadiusM, (radius, x, y, size) =>
    (trace.shadowedAt(x, y, size) ? 0 : trace.directLuxAt(radius)) + trace.reflectedLuxAt(x, y)) : [];
  const wallExitance = new Map();
  for (const [id, field] of trace.wallExitance) {
    wallExitance.set(id, { ...field, exitance: Float32Array.from(field.exitance) });
  }
  // Filter each contribution on its own support, then add. This keeps
  // the 2+ view a subset of the reflected field even at shadow edges.
  const first = trace.reflectedCells.map((v, i) => v - trace.multiBounceCells[i]);
  const reflectedCells = displayBounce(first);
  const multiBounceCells = displayBounce(trace.multiBounceCells);
  for (let i = 0; i < reflectedCells.length; i++) reflectedCells[i] += multiBounceCells[i];
  return {
    dots, reflectedCells, multiBounceCells,
    multiBounceMeanLux: trace.multiBounceMeanLux, wallExitance,
    wallBearing: closest < 0 ? null : 90 - closest * 360 / trace.rayHits.length,
    groundRadiusM: trace.groundRadiusM,
    directMeanLux: trace.directMeanLux, reflectedMeanLux: trace.reflectedMeanLux,
    nearbyBuildings: trace.nearbyBuildings.map(({ id }) => ({ id })),
    meanGroundLux: trace.meanGroundLux, peakGroundLux: trace.peakGroundLux,
    upwardVisibility: trace.upwardVisibility
  };
}

// One outstanding computation. Each completion checks the newest scene so
// a fast drag cannot leave a queue of obsolete positions or paint stale data.
export function createGroundPreview(refresh) {
  let worker, busy = false, fallback = false, geometry, sentGeometry, revision = 0;
  let cache = new Map();
  function complete({ key, version, trace }) {
    busy = false;
    if (version === revision && cache.has(key)) cache.set(key, trace);
    refresh();
  }
  function calculate(lamp, includeDots) {
    try { return previewPerLumen(lamp, geometry, includeDots); }
    catch { return null; }
  }
  function request(key, lamp, includeDots) {
    if (fallback) return cache.set(key, calculate(lamp, includeDots));
    try {
      if (!worker) {
        worker = new Worker(new URL('./ground-preview-worker.js?v=95b15c103252', import.meta.url), { type: 'module' });
        worker.onmessage = event => complete(event.data);
        worker.onerror = () => {
          worker.terminate();
          fallback = true;
          busy = false;
          refresh();
        };
      }
      worker.postMessage({ key, lamp, includeDots, version: revision, buildings: sentGeometry === geometry ? undefined : geometry });
      sentGeometry = geometry;
      busy = true;
    } catch {
      fallback = true;
      cache.set(key, calculate(lamp, includeDots));
    }
  }
  return {
    update(fixtures, buildings, dim, includeDots = true, options) {
      if (geometry !== buildings) {
        geometry = buildings;
        revision++;
        cache.clear();
      }
      const inputs = fixtures.map(f => previewInput(f, dim, options));
      cache = new Map(inputs.map(({ key }) => [key, cache.get(key)]));
      return inputs.map(({ key, lamp, flux }) => {
        if (!busy && cache.get(key) === undefined) request(key, lamp, includeDots);
        const trace = cache.get(key);
        return trace && { ...trace, flux,
          multiBounceMeanLux: trace.multiBounceMeanLux * flux,
          directMeanLux: trace.directMeanLux * flux, reflectedMeanLux: trace.reflectedMeanLux * flux,
          meanGroundLux: trace.meanGroundLux * flux, peakGroundLux: trace.peakGroundLux * flux };
      });
    },
    dispose() { worker?.terminate(); cache.clear(); }
  };
}
