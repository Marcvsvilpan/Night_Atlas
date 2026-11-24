import { buildingIntersector, distanceToLine, insidePolygon, polygonAreaInCell } from './study-geometry.js';
import { contains, number, validateScene } from './study-scene.js';
import { diffuseDirection, direction, horizontalIlluminance, makePhotometry, radians } from './study-photometry.js';

export const STUDY_VERSION = 2;
export const ARM_NAMES = { flat: 'Flat / no buildings', occlusion: '3D / occlusion only', reflection: '3D / occlusion + reflection' };
// 0–15° off nadir for an overhead observer is 75–90° above the horizon for the solver.
export const NEAR_NADIR_DEG = Object.freeze({ minDeg: 75, maxDeg: 90 });

export function nearNadirLm(outcome) {
  const bin = outcome?.bins?.find(({ minDeg, maxDeg }) =>
    minDeg === NEAR_NADIR_DEG.minDeg && maxDeg === NEAR_NADIR_DEG.maxDeg);
  if (!bin) throw new RangeError('Angular result has no 75–90° elevation bin');
  return bin.upwardLm;
}
const ELEVATIONS = [0, 5, 10, 15, 30, 45, 60, 75, 90];
const AZIMUTHS = 16;
const TAU = 2 * Math.PI;

function range(values, label, minimum) {
  if (!Array.isArray(values) || !values.length) throw new RangeError(label + ' requires at least one value');
  return [...new Set(values.map(value => number(value, label, minimum)))].sort((a, b) => a - b);
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ state >>> 15, state | 1);
    bits ^= bits + Math.imul(bits ^ bits >>> 7, bits | 61);
    return ((bits ^ bits >>> 14) >>> 0) / 4294967296;
  };
}

function integer(value, label, min, max) {
  number(value, label, min, max);
  if (!Number.isInteger(value)) throw new RangeError(label + ' must be an integer');
  return value;
}

function configuration(options) {
  return {
    cellM: number(options.cellM ?? 2, 'Cell size', 0.05, 100),
    receiverHeightM: number(options.receiverHeightM ?? 0, 'Receiver height', 0, 10),
    subsamples: integer(options.subsamples ?? 2, 'Receiver subsamples per axis', 1, 16),
    raysPerLamp: integer(options.raysPerLamp ?? 150_000, 'Rays per lamp', 256, 16777216),
    bounces: integer(options.bounces ?? 5, 'Maximum reflections', 1, 32),
    seed: integer(options.seed ?? 1000, 'Seed', 0, 0xffffffff),
    thresholds: range(options.thresholds ?? [0.1, 0.3, 1, 3, 10], 'Lux thresholds', 0),
    distanceBreaksM: range(options.distanceBreaksM ?? [5, 15, 30], 'Street distance breaks', 0.01)
  };
}

function makeGrid(scene, settings) {
  const [x0, y0, east, north] = scene.receivers;
  const { cellM } = settings;
  const width = Math.ceil((east - x0) / cellM);
  const height = Math.ceil((north - y0) / cellM);
  if (width * height > 100000) throw new RangeError('Receiver grid exceeds 100,000 cells; use a larger cell or smaller extent');
  const cells = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const x = x0 + col * cellM;
      const y = y0 + row * cellM;
      const bounds = [x, y, Math.min(east, x + cellM), Math.min(north, y + cellM)];
      const cx = (x + bounds[2]) / 2;
      const cy = (y + bounds[3]) / 2;
      const area = (bounds[2] - x) * (bounds[3] - y);
      const vegetatedM2 = Math.max(0, Math.min(area, scene.vegetation.reduce((sum, ring) => sum + polygonAreaInCell(ring, bounds), 0)));
      const streetDistanceM = scene.streetEdges.reduce((best, line) => Math.min(best, distanceToLine(cx, cy, line)), Infinity);
      cells.push({ row, col, bounds, area, vegetatedM2, streetDistanceM });
    }
  }
  if (!cells.some(cell => cell.vegetatedM2 > 0)) throw new RangeError('Receiver extent contains no vegetation');
  return { cells, width, height, index(x, y) {
    return contains(scene.receivers, x, y) ? Math.floor((y - y0) / cellM) * width + Math.floor((x - x0) / cellM) : -1;
  } };
}

function directField(grid, settings, lamps, intersects) {
  const { subsamples, receiverHeightM } = settings;
  return grid.cells.map(({ bounds: [west, south, east, north] }) => {
    let open = 0;
    let built = 0;
    for (let iy = 0; iy < subsamples; iy++) {
      for (let ix = 0; ix < subsamples; ix++) {
        const x = west + (ix + 0.5) * (east - west) / subsamples;
        const y = south + (iy + 0.5) * (north - south) / subsamples;
        for (const lamp of lamps) {
          const delta = [x - lamp.position[0], y - lamp.position[1], receiverHeightM - lamp.position[2]];
          const distance = Math.hypot(...delta);
          const d = delta.map(value => value / distance);
          const lux = horizontalIlluminance(lamp.flux, lamp.intensity(d), -d[2], distance * distance);
          open += lux;
          if (!intersects(lamp.position, d, distance)) built += lux;
        }
      }
    }
    return [open / subsamples ** 2, built / subsamples ** 2];
  });
}

const elevationBin = mu => {
  const degrees = Math.asin(Math.max(0, Math.min(1, mu))) * 180 / Math.PI;
  return Math.max(0, ELEVATIONS.findLastIndex(edge => edge <= degrees && edge < 90));
};

function tallyEscape(budget, d, flux) {
  const azimuth = (Math.atan2(d[1], d[0]) + TAU) % TAU;
  const index = elevationBin(d[2]) * AZIMUTHS + Math.floor(azimuth / TAU * AZIMUTHS);
  budget.angular[index] += flux;
  budget.upwardLm += flux;
}

function budgetFor(grid) {
  return { angular: new Float64Array((ELEVATIONS.length - 1) * AZIMUTHS), upwardLm: 0, sideLm: 0, absorbedLm: 0,
    incidentLm: 0, sourceUpwardLm: 0, residualLm: 0, reflectedGround: new Float64Array(grid.cells.length), orders: [], lamps: [] };
}

function orderBudget(budget, order) {
  return budget.orders[order] ??= { order, upwardLm: 0, sideLm: 0, absorbedLm: 0, groundIncidentLm: 0, receiverIncidentLm: 0,
    elevationLm: Array(ELEVATIONS.length - 1).fill(0) };
}

function propagate(scene, grid, settings, lamps, intersects, bounceLimit) {
  const budget = budgetFor(grid);
  const [west, south, east, north] = scene.domain;
  for (const [index, lamp] of lamps.entries()) {
    const launchRandom = seededRandom(settings.seed + index * 7919);
    const pathSeeds = seededRandom(settings.seed + (index + 1) * 104729);
    const rayCount = settings.raysPerLamp;
    const { sampleDirection } = lamp.intensity;
    const fluxPerRay = lamp.flux / rayCount;
    let sampledLm = 0;
    let sampledUpwardLm = 0;
    for (let ray = 0; ray < rayCount; ray++) {
      const random = seededRandom(pathSeeds() * 4294967296);
      const stratum = (ray + launchRandom()) / rayCount;
      let d;
      let flux;
      if (sampleDirection) {
        d = sampleDirection(stratum, launchRandom);
        flux = fluxPerRay;
      } else {
        const azimuth = TAU * ((ray * 0.6180339887498949 + launchRandom() / rayCount) % 1);
        d = direction(stratum * 2 - 1, azimuth);
        flux = lamp.flux * lamp.intensity(d) * 4 * Math.PI / rayCount;
      }
      if (flux === 0) continue;
      sampledLm += flux;
      if (d[2] > 0) sampledUpwardLm += flux;
      let p = lamp.position;
      for (let order = 0; ; order++) {
        const accounting = orderBudget(budget, order);
        const planeT = d[2] > 0 ? (scene.planeM - p[2]) / d[2] : Infinity;
        const groundT = d[2] < 0 ? -p[2] / d[2] : Infinity;
        const sideT = Math.min(d[0] === 0 ? Infinity : ((d[0] > 0 ? east : west) - p[0]) / d[0],
          d[1] === 0 ? Infinity : ((d[1] > 0 ? north : south) - p[1]) / d[1]);
        const boundaryT = Math.min(planeT, groundT, sideT);
        const hit = intersects(p, d, boundaryT);
        const t = hit?.t ?? boundaryT;
        if (order > 0 && d[2] < 0 && p[2] > settings.receiverHeightM) {
          const receiverT = (settings.receiverHeightM - p[2]) / d[2];
          if (receiverT <= t + 1e-8) {
            const cell = grid.index(p[0] + receiverT * d[0], p[1] + receiverT * d[1]);
            if (cell >= 0) {
              budget.reflectedGround[cell] += flux;
              accounting.receiverIncidentLm += flux;
            }
          }
        }
        if (!hit && t === planeT) {
          tallyEscape(budget, d, flux);
          accounting.upwardLm += flux;
          accounting.elevationLm[elevationBin(d[2])] += flux;
          break;
        }
        if (!hit && t === sideT) {
          budget.sideLm += flux;
          accounting.sideLm += flux;
          break;
        }
        const position = p.map((v, i) => v + t * d[i]);
        if (!hit) accounting.groundIncidentLm += flux;
        const material = hit?.surface ?? {
          normal: [0, 0, 1],
          albedo: scene.ground.find(({ rings }) => insidePolygon(position[0], position[1], rings))?.reflectance ?? scene.defaultReflectance
        };
        const albedo = bounceLimit === 0 ? 0 : material.albedo;
        const absorbed = (1 - albedo) * flux;
        budget.absorbedLm += absorbed;
        accounting.absorbedLm += absorbed;
        flux *= albedo;
        if (flux === 0) break;
        if (order >= bounceLimit) {
          budget.residualLm += flux;
          break;
        }
        d = diffuseDirection(material.normal, random);
        p = position.map((v, i) => v + 1e-6 * material.normal[i]);
      }
    }
    budget.incidentLm += sampledLm;
    budget.sourceUpwardLm += sampledUpwardLm;
    budget.lamps.push({ id: lamp.id, emittedLm: lamp.flux, sampledLm, sampledUpwardLm,
      installedUlor: sampledLm ? sampledUpwardLm / sampledLm : null });
  }
  return budget;
}

function refugeArea(cells, grid, threshold, arm) {
  const remaining = new Set(cells.map((cell, i) => cell.vegetatedM2 > 0 && cell.lux[arm] < threshold ? i : -1).filter(i => i >= 0));
  let patches = 0;
  let largestM2 = 0;
  let spansStreetDistance = false;
  const eligible = cells.filter(cell => cell.vegetatedM2 > 0);
  const [near, far] = eligible.reduce(([lo, hi], cell) => [Math.min(lo, cell.streetDistanceM), Math.max(hi, cell.streetDistanceM)], [Infinity, -Infinity]);
  for (const start of remaining) {
    remaining.delete(start);
    const queue = [start];
    let area = 0;
    let minDistance = Infinity;
    let maxDistance = -Infinity;
    for (let i = 0; i < queue.length; i++) {
      const index = queue[i];
      const { row, col, vegetatedM2, streetDistanceM } = cells[index];
      area += vegetatedM2;
      minDistance = Math.min(minDistance, streetDistanceM);
      maxDistance = Math.max(maxDistance, streetDistanceM);
      for (const [r, c] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
        if (r < 0 || r >= grid.height || c < 0 || c >= grid.width) continue;
        const other = r * grid.width + c;
        if (remaining.delete(other)) queue.push(other);
      }
    }
    patches++;
    largestM2 = Math.max(largestM2, area);
    spansStreetDistance ||= maxDistance > minDistance && minDistance <= near + grid.cellM && maxDistance >= far - grid.cellM;
  }
  return { patches, largestM2, spansStreetDistance };
}

function groundSummary(cells, settings, grid) {
  const vegetationM2 = cells.reduce((sum, cell) => sum + cell.vegetatedM2, 0);
  const arms = Object.keys(ARM_NAMES);
  const summarize = subset => {
    const area = subset.reduce((sum, cell) => sum + cell.vegetatedM2, 0);
    const means = Object.fromEntries(arms.map(arm => [arm, area ? subset.reduce((sum, c) => sum + c.lux[arm] * c.vegetatedM2, 0) / area : null]));
    return { vegetationM2: area, meanLux: means, thresholds: settings.thresholds.map(lux => {
      const areas = Object.fromEntries(arms.map(arm => {
        const aboveM2 = subset.reduce((sum, cell) => sum + (cell.lux[arm] >= lux ? cell.vegetatedM2 : 0), 0);
        return [arm, { aboveM2, belowM2: area - aboveM2, aboveFraction: area ? aboveM2 / area : null }];
      }));
      const transitions = { litToDarkM2: 0, darkToLitM2: 0 };
      for (const cell of subset) {
        const flat = cell.lux.flat >= lux;
        const built = cell.lux.reflection >= lux;
        if (flat && !built) transitions.litToDarkM2 += cell.vegetatedM2;
        if (!flat && built) transitions.darkToLitM2 += cell.vegetatedM2;
      }
      return { lux, areas, ...transitions };
    }) };
  };
  const summary = summarize(cells);
  const differences = {};
  for (const contrast of ['occlusion', 'reflectedAddition', 'net']) {
    let bias = 0, absolute = 0, square = 0;
    for (const cell of cells) {
      if (!cell.vegetatedM2) continue;
      const delta = cell.differenceLux[contrast];
      bias += delta * cell.vegetatedM2;
      absolute += Math.abs(delta) * cell.vegetatedM2;
      square += delta ** 2 * cell.vegetatedM2;
    }
    differences[contrast] = { meanLux: bias / vegetationM2, absoluteMeanLux: absolute / vegetationM2, rmsLux: Math.sqrt(square / vegetationM2) };
  }
  for (const threshold of summary.thresholds) {
    for (const arm of arms) Object.assign(threshold.areas[arm], refugeArea(cells, grid, threshold.lux, arm));
  }
  const stops = [0, ...settings.distanceBreaksM, Infinity];
  const bands = stops.slice(1).map((max, index) => ({ minM: stops[index], maxM: Number.isFinite(max) ? max : null,
    ...summarize(cells.filter(cell => cell.streetDistanceM >= stops[index] && cell.streetDistanceM < max)) }));
  const exceedanceCurves = Object.fromEntries(arms.map(arm => {
    const ordered = cells.filter(cell => cell.vegetatedM2 > 0).sort((a, b) => b.lux[arm] - a.lux[arm]);
    const curve = [];
    let aboveM2 = 0;
    for (const cell of ordered) {
      aboveM2 += cell.vegetatedM2;
      const lux = cell.lux[arm];
      const previous = curve.at(-1);
      if (previous?.lux === lux) previous.aboveM2 = aboveM2;
      else curve.push({ lux, aboveM2 });
    }
    return [arm, curve];
  }));
  return { ...summary, bands, differences, exceedanceCurves };
}

function escapeSummary(budget, emittedLm, directBudget) {
  const fraction = value => emittedLm ? value / emittedLm : null;
  const bins = ELEVATIONS.slice(1).map((hi, i) => {
    const lo = ELEVATIONS[i];
    const solidAngleSr = TAU * (Math.sin(radians(hi)) - Math.sin(radians(lo)));
    const azimuthLm = Array.from(budget.angular.slice(i * AZIMUTHS, (i + 1) * AZIMUTHS));
    const upwardLm = azimuthLm.reduce((sum, lm) => sum + lm, 0);
    const directAzimuthLm = Array.from(directBudget.angular.slice(i * AZIMUTHS, (i + 1) * AZIMUTHS));
    const directLm = directAzimuthLm.reduce((sum, lm) => sum + lm, 0);
    return { minDeg: lo, maxDeg: hi, solidAngleSr, upwardLm, directLm, reflectedLm: upwardLm - directLm,
      fractionOfEmitted: fraction(upwardLm), lumensPerSr: upwardLm / solidAngleSr, azimuthLm, directAzimuthLm };
  });
  const band = (min, max) => bins.filter(bin => bin.minDeg >= min && bin.maxDeg <= max).reduce((sum, bin) => sum + bin.upwardLm, 0);
  return { emittedLm, sampledLm: budget.incidentLm, sourceUpwardLm: budget.sourceUpwardLm,
    installedUlor: budget.incidentLm ? budget.sourceUpwardLm / budget.incidentLm : null,
    upwardLm: budget.upwardLm, fractionOfEmitted: fraction(budget.upwardLm), directLm: directBudget.upwardLm,
    reflectedLm: budget.upwardLm - directBudget.upwardLm, lowAngleLm: band(0, 15), nearZenithLm: band(60, 90),
    sideLm: budget.sideLm, absorbedLm: budget.absorbedLm, residualLm: budget.residualLm,
    launchIntegrationErrorLm: budget.incidentLm - emittedLm,
    balanceErrorLm: budget.incidentLm - budget.upwardLm - budget.sideLm - budget.absorbedLm - budget.residualLm,
    byReflectionOrder: budget.orders, lampPhotometry: budget.lamps, bins };
}

export function runStudy(input, options = {}) {
  const settings = configuration(options);
  const scene = validateScene(input);
  const lamps = scene.lamps.map(lamp => ({ ...lamp, intensity: makePhotometry(lamp), flux: lamp.lumens * lamp.dim }));
  if (lamps.some(lamp => lamp.position[2] <= settings.receiverHeightM)) throw new RangeError('Receiver plane must be below every lamp');
  if (lamps.length * settings.raysPerLamp > 50000000) throw new RangeError('Reduce lamp count or rays to a maximum of 50 million paths per arm');
  const grid = makeGrid(scene, settings);
  if (grid.cells.length * lamps.length * settings.subsamples ** 2 > 50000000) {
    throw new RangeError('Reduce grid, lamp count or subcell sampling to at most 50 million direct evaluations');
  }
  const intersects = buildingIntersector(scene.buildings);
  const noBuildings = () => null;
  const direct = directField(grid, settings, lamps, intersects);
  const flatDirect = propagate(scene, grid, settings, lamps, noBuildings, 0);
  const flat = propagate(scene, grid, settings, lamps, noBuildings, settings.bounces);
  const occlusion = propagate(scene, grid, settings, lamps, intersects, 0);
  const reflection = propagate(scene, grid, settings, lamps, intersects, settings.bounces);
  const cells = grid.cells.map((cell, i) => {
    const [flatDirectLux, builtDirectLux] = direct[i];
    const flatReflectedLux = flat.reflectedGround[i] / cell.area;
    const builtReflectedLux = reflection.reflectedGround[i] / cell.area;
    const lux = { flat: flatDirectLux + flatReflectedLux, occlusion: builtDirectLux, reflection: builtDirectLux + builtReflectedLux };
    return { ...cell, lux, flatDirectLux, flatReflectedLux, builtReflectedLux,
      differenceLux: { occlusion: builtDirectLux - flatDirectLux, reflectedAddition: builtReflectedLux, net: lux.reflection - lux.flat } };
  });
  const emittedLm = lamps.reduce((sum, lamp) => sum + lamp.flux, 0);
  const upward = { flat: escapeSummary(flat, emittedLm, flatDirect), occlusion: escapeSummary(occlusion, emittedLm, occlusion),
    reflection: escapeSummary(reflection, emittedLm, occlusion) };
  const contrast = (total, reference) => ({ upwardLm: total.upwardLm - reference.upwardLm,
    lowAngleLm: total.lowAngleLm - reference.lowAngleLm, nearZenithLm: total.nearZenithLm - reference.nearZenithLm,
    elevationLm: total.bins.map((bin, i) => bin.upwardLm - reference.bins[i].upwardLm) });
  return { manifest: { version: STUDY_VERSION, scene: structuredClone(input), settings, angular: { elevationEdgesDeg: ELEVATIONS, azimuthBins: AZIMUTHS } },
    grid: { width: grid.width, height: grid.height }, cells, ground: groundSummary(cells, settings, { ...grid, cellM: settings.cellM }), upward,
    upwardDifferences: { occlusion: contrast(upward.occlusion, escapeSummary(flatDirect, emittedLm, flatDirect)),
      reflectedAddition: contrast(upward.reflection, upward.occlusion), net: contrast(upward.reflection, upward.flat) } };
}

export function studyCsv(result) {
  const ground = [['row', 'col', 'west_m', 'south_m', 'east_m', 'north_m', 'vegetated_m2', 'street_distance_m',
    'flat_lux', 'flat_direct_lux', 'flat_reflected_lux', 'occlusion_lux', 'reflection_lux', 'occlusion_delta_lux', 'built_reflected_lux', 'net_lux'],
  ...result.cells.map(cell => [cell.row, cell.col, ...cell.bounds, cell.vegetatedM2, cell.streetDistanceM,
    cell.lux.flat, cell.flatDirectLux, cell.flatReflectedLux, cell.lux.occlusion, cell.lux.reflection,
    cell.differenceLux.occlusion, cell.builtReflectedLux, cell.differenceLux.net])];
  const angular = [['arm', 'elevation_min_deg', 'elevation_max_deg', 'azimuth_min_deg', 'azimuth_max_deg', 'solid_angle_sr',
    'upward_lm', 'direct_lm', 'reflected_lm', 'upward_lm_per_sr', 'fraction_of_emitted']];
  for (const [arm, outcome] of Object.entries(result.upward)) {
    for (const bin of outcome.bins) {
      const azimuthStep = 360 / bin.azimuthLm.length;
      const solidAngleSr = bin.solidAngleSr / bin.azimuthLm.length;
      for (const [index, flux] of bin.azimuthLm.entries()) {
        const direct = bin.directAzimuthLm[index];
        angular.push([arm, bin.minDeg, bin.maxDeg, index * azimuthStep, (index + 1) * azimuthStep, solidAngleSr,
          flux, direct, flux - direct, flux / solidAngleSr, outcome.emittedLm ? flux / outcome.emittedLm : null]);
      }
    }
  }
  const csv = rows => rows.map(row => row.join(',')).join('\n') + '\n';
  return { ground: csv(ground), angular: csv(angular) };
}
