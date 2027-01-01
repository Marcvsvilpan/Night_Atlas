import { previewGeometry } from './scene-geometry-adapters.js?v=95b15c103252';
import { intersectSegment } from './scene-geometry.js?v=95b15c103252';
import { effectiveDim } from './lamp-output.js?v=95b15c103252';
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon } from './atlas-utils.js?v=95b15c103252';
import { facadeGroundTransport } from './atlas-facade-reflection.js?v=95b15c103252';
import { distanceToSegment, insideRing } from './study-geometry.js?v=95b15c103252';
import { annularFluxFraction, circularGroundLux, resolvePhotometry, SYNTHETIC_DOWN_EXPONENT } from './ground-photometry.js?v=95b15c103252';

// A cosine lamp gives E(r)/E(0) = (1 + (r/h)²)^-2. At r = 3h that
// is 1%. Use the same viewing disk after calibration for fair comparisons.
export function computeLightSpreadRadiusM(heightM = 10) {
  const h = Math.max(1, Number(heightM) || 10);
  return Math.min(120, 3 * h);
}

// Slice each footprint along the bearing. Pair crossings from the far side so
// a lamp inside the footprint gets a first interval starting at zero.
function projectedIntervals(buildings, angle, height, limit, sky = null, localSky = null) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const shadows = [];
  for (const { footprint, baseM, topM, nearby } of buildings) {
    const crossings = [];
    let [ax, ay] = footprint.at(-1), a = dx * ay - dy * ax;
    for (const [bx, by] of footprint) {
      const b = dx * by - dy * bx;
      if ((a > 0) !== (b > 0)) {
        const distance = (ax * by - ay * bx) / (b - a);
        if (distance > 0) crossings.push(distance);
      }
      ax = bx;
      ay = by;
      a = b;
    }
    crossings.sort((x, y) => x - y);
    for (let i = crossings.length - 1; i >= 0; i -= 2) {
      const near = crossings[i - 1] ?? 0, far = crossings[i];
      if (near === far) continue;
      if (sky && topM > height) {
        // Solid angle per unit azimuth is the difference of elevation sines.
        const low = Math.max(0, baseM - height), high = topM - height;
        const interval = [low / Math.hypot(far, low), high / Math.hypot(near, high)];
        sky.push(interval);
        if (nearby) localSky?.push(interval);
      }
      if (near >= limit || baseM >= height) continue;
      const start = near * height / (height - Math.max(0, baseM));
      const end = topM >= height ? Infinity : Math.min(far, limit) * height / (height - topM);
      if (start < end) shadows.push([start, end]);
    }
  }
  return shadows;
}

// Count overlaps once, including shadows of different buildings.
function* disjoint(intervals) {
  intervals.sort(([a], [b]) => a - b);
  let previousEnd = 0;
  for (const [start, end] of intervals) {
    if (end <= previousEnd) continue;
    yield [Math.max(start, previousEnd), end];
    previousEnd = end;
  }
}

export function previewGroundIlluminanceAt(
  rM, heightM = 10, wattage = 120, efficacyLmW = 130, activeDim = 1,
  upwardFraction = 0.14, downExponent = SYNTHETIC_DOWN_EXPONENT
) {
  const h = Math.max(1, Number(heightM) || 10);
  const r = Math.max(0, Number(rM) || 0);
  const fluxLm = Math.max(0, Number(wattage) || 0) * Number(efficacyLmW ?? 130) * activeDim;
  const downwardFraction = 1 - Math.max(0, Math.min(1, Number(upwardFraction) || 0));
  return circularGroundLux(r, h, fluxLm * downwardFraction, downExponent);
}

export const GROUND_GRID = Object.freeze({ azimuths: 96, rings: 32 });
const SUMMARY_AZIMUTHS = 384;

// A footprint can only intersect bearings inside the angular extent of
// its bounding circle. Include the two end bins conservatively, then use
// the original exact polygon crossings for every candidate.
function indexBearings(buildings, count) {
  const bins = Array.from({ length: count }, () => []);
  const scale = count / (2 * Math.PI);
  for (const building of buildings) {
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
    for (const [x, y] of building.footprint) {
      west = Math.min(west, x); south = Math.min(south, y);
      east = Math.max(east, x); north = Math.max(north, y);
    }
    const x = (east + west) / 2, y = (north + south) / 2;
    const radius = Math.hypot(east - west, north - south) / 2;
    const d = Math.hypot(x, y);
    const middle = Math.atan2(y, x) * scale + count;
    const extent = d <= radius ? count / 2 : Math.asin(radius / d) * scale;
    const first = Math.floor(middle - extent);
    const last = Math.min(first + count - 1, Math.ceil(middle + extent));
    for (let i = first; i <= last; i++) bins[i % count].push(building);
  }
  return bins;
}

export function previewFixture(
  fixture,
  buildings = [],
  activeDim = 1.0,
  { groundRadiusM, azimuths = GROUND_GRID.azimuths, rings = GROUND_GRID.rings,
    summaryAzimuths = SUMMARY_AZIMUTHS, maxBounces } = {}
) {
  fixture = resolvePhotometry(fixture);
  activeDim = effectiveDim(fixture, activeDim);
  const lon0 = fixture.lon;
  const lat0 = fixture.lat;
  const h = Math.max(1, Number(fixture.heightM) || 10);
  const ufr = Math.max(0, Math.min(1, Number(fixture.ufr ?? 0.14)));
  const { downExponent = SYNTHETIC_DOWN_EXPONENT } = fixture;
  const wattage = fixture.wattage ?? 120;
  const efficacy = Number(fixture.efficacyLmW ?? 130);
  const spreadM = computeLightSpreadRadiusM(h);

  const mPerLat = METRES_PER_DEGREE_LAT;
  const mPerLon = metresPerDegreeLon(lat0);
  const radiusM = groundRadiusM ?? spreadM;
  if (!Number.isFinite(radiusM) || radiusM <= 0 ||
      ![azimuths, rings, summaryAzimuths].every(n => Number.isInteger(n) && n > 0)) {
    throw new RangeError('Expected a positive ground radius and positive integer grid sizes.');
  }
  const searchRadiusM = Math.max(radiusM * 1.6, 85, spreadM);

  const sharedGeometry = previewGeometry(buildings, fixture);
  const solids = [];
  const nearbyBuildings = [];
  const buildingsInView = [];
  for (const b of sharedGeometry.buildings) {
    if (b.heightM === null) continue;
    const topM = b.baseM + b.heightM;
    if (topM <= 0) continue;
    const points = b.footprint;
    let signedArea2 = 0, nearest = Infinity;
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
      signedArea2 += ax * by - ay * bx;
      nearest = Math.min(nearest, distanceToSegment(ax, ay, bx, by));
    }
    const nearby = nearest <= searchRadiusM || insideRing(0, 0, points);
    if (nearby || topM > h) buildingsInView.push({ footprint: points, baseM: b.baseM, topM, nearby });
    if (!nearby) continue;
    nearbyBuildings.push(b);
    const rho = Number(b.facadeReflectance ?? 0.4);
    if (!(rho >= 0 && rho <= 1)) throw new RangeError('facadeReflectance must be in [0, 1]');
    solids.push({ id: b.id, rings: [signedArea2 < 0 ? points.toReversed() : points], baseM: b.baseM, topM,
      footprint: points, facadeReflectance: rho, roofReflectance: 0 });
  }

  const groundGeometry = { ...sharedGeometry, buildings: nearbyBuildings };
  const groundHit = (x, y) => intersectSegment(
    Math.hypot(x, y) <= searchRadiusM ? groundGeometry : sharedGeometry, [0, 0, h], [x, y, 0]);
  const blockedPoint = (x, y) => Boolean(groundHit(x, y));
  const shadowedAt = (x, y, footprintM = 0) => blockedPoint(x, y) ||
    (footprintM > 0 && [[footprintM, 0], [-footprintM, 0], [0, footprintM], [0, -footprintM]]
      .some(([dx, dy]) => blockedPoint(x + dx, y + dy)));

  const rayHits = Array.from({ length: 48 }, (_, i) => {
    const angle = i * 2 * Math.PI / 48;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const hit = groundHit(dx * spreadM, dy * spreadM);
    const [x, y, z] = hit?.hitPoint ?? [dx * spreadM, dy * spreadM, 0];
    return { lon: lon0 + x / mPerLon, lat: lat0 + y / mPerLat, z: Math.max(0.25, z), hitWall: Boolean(hit) };
  });

  const nAz = azimuths, nRings = rings;
  const groundCells = [];
  let peakGroundLux = 0;
  const position = (radius, angle) => [lon0 + Math.cos(angle) * radius / mPerLon, lat0 + Math.sin(angle) * radius / mPerLat, 0.05];
  const wallsAt = angle => projectedIntervals(solids, angle, h, radiusM);
  const blocked = (radius, intervals) => intervals.some(([start, end]) => radius > start && radius <= end);
  const fraction = (inner, outer) => annularFluxFraction(inner, outer, h, downExponent);
  let blockedSky = 0;
  let shadowedRadialArea = 0;
  let blockedFluxFraction = 0;
  let blockedOutsideFraction = 0;
  const diskArea = Math.PI * radiusM ** 2;
  const flux = Math.max(0, Number(wattage) || 0) * efficacy * activeDim;
  const downwardFlux = flux * (1 - ufr), upwardFlux = flux * ufr;
  let upwardIntercepted = 0;
  const reflection = facadeGroundTransport(solids, nRings, nAz, radiusM, maxBounces);
  if (buildingsInView.length) {
    const byBearing = indexBearings(buildingsInView, summaryAzimuths);
    for (let i = 0; i < summaryAzimuths; i++) {
      const angle = (i + 0.5) * 2 * Math.PI / summaryAzimuths;
      const sky = [], localSky = [];
      const shadows = projectedIntervals(byBearing[i], angle, h, searchRadiusM, sky, localSky);
      for (const [low, high] of disjoint(sky)) blockedSky += high - low;
      // Uniform upward intensity: equal steps in sine of elevation carry
      // equal flux. Only nearby solids participate in the street bounce.
      if (upwardFlux > 0) for (const [low, high] of disjoint(localSky)) {
        upwardIntercepted += (high - low) * upwardFlux / summaryAzimuths;
        reflection.intercept(Math.cos(angle), Math.sin(angle), h, high - low, low, 1,
          upwardFlux / summaryAzimuths, i + summaryAzimuths, true);
      }
      for (const [start, end] of disjoint(shadows)) {
        // Only split an interval that crosses the disk boundary. Keep
        // the full interval for wall sampling to avoid adding rounded tails.
        const intercepted = fraction(start, end);
        const diskEnd = Math.min(radiusM, end);
        if (start < diskEnd) {
          shadowedRadialArea += (diskEnd - start) * (diskEnd + start);
          blockedFluxFraction += diskEnd === end ? intercepted : fraction(start, diskEnd);
        }
        const outsideStart = Math.max(start, radiusM);
        if (outsideStart < end) blockedOutsideFraction += outsideStart === start ? intercepted : fraction(outsideStart, end);
        if (downwardFlux > 0) reflection.intercept(Math.cos(angle), Math.sin(angle), h,
          intercepted, fraction(end, Infinity), downExponent + 1, downwardFlux / summaryAzimuths, i);
      }
    }
  }
  const visibleFluxFraction = Math.max(0, fraction(0, radiusM) - blockedFluxFraction / summaryAzimuths);
  const directMeanLux = downwardFlux * visibleFluxFraction / diskArea;
  const reflectedMeanLux = reflection.budget.reflectedDiskLm / diskArea;
  const shadowedFraction = Math.min(1, shadowedRadialArea / (summaryAzimuths * radiusM ** 2));

  const directLuxAt = radius => circularGroundLux(radius, h, downwardFlux, downExponent);
  const ringWidth = radiusM / nRings;
  const radialLux = Array.from({ length: nRings }, (_, j) => {
    const area = Math.PI * (2 * j + 1) * ringWidth ** 2;
    return downwardFlux * fraction(j * ringWidth, (j + 1) * ringWidth) / area;
  });
  let startWalls = wallsAt(0);
  for (let ai = 0; ai < nAz; ai++) {
    const a0 = ai * 2 * Math.PI / nAz, a1 = (ai + 1) * 2 * Math.PI / nAz;
    const middleWalls = wallsAt((a0 + a1) / 2);
    const endWalls = wallsAt(a1);
    for (let ri = 0; ri < nRings; ri++) {
      const r0 = radiusM * ri / nRings, r1 = radiusM * (ri + 1) / nRings;
      const radius = (r0 + r1) / 2;
      const occluded = blocked(radius, middleWalls) || blocked(r1, startWalls) || blocked(r1, endWalls);
      const lux = (occluded ? 0 : radialLux[ri]) + reflection.cells[ai * nRings + ri];
      peakGroundLux = Math.max(peakGroundLux, lux);
      if (lux > 0) {
        const polygon = ri === 0
          ? [position(0, 0), position(r1, a0), position(r1, a1)]
          : [position(r0, a0), position(r1, a0), position(r1, a1), position(r0, a1)];
        groundCells.push({ polygon, lux });
      }
    }
    startWalls = endWalls;
  }

  return {
    geometryStatus: sharedGeometry.buildings.some(b => b.heightM === null) ? 'unsupported' : 'supported',
    rayHits,
    groundCells,
    shadowedAt,
    directLuxAt,
    directMeanLux,
    reflectedMeanLux,
    reflectedCells: reflection.cells,
    multiBounceCells: reflection.multiple,
    diskLmByBounce: reflection.diskLmByBounce,
    multiBounceMeanLux: reflection.diskLmByBounce.subarray(1).reduce((sum, lm) => sum + lm, 0) / diskArea,
    wallExitance: reflection.walls,
    meanGroundLux: directMeanLux + reflectedMeanLux,
    reflectedLuxAt(x, y) {
      const angle = (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
      const sector = Math.floor(angle * nAz / (2 * Math.PI));
      const ring = Math.floor(Math.hypot(x, y) * nRings / radiusM);
      return ring < nRings ? reflection.cells[sector * nRings + ring] : 0;
    },
    fluxBudget: {
      downwardLm: downwardFlux,
      upwardLm: upwardFlux,
      upwardInterceptedLm: upwardIntercepted,
      upwardOutsideTransportLm: Math.max(0, upwardFlux - upwardIntercepted),
      directDiskLm: downwardFlux * visibleFluxFraction,
      directOutsideDiskLm: downwardFlux * Math.max(0, fraction(radiusM, Infinity) - blockedOutsideFraction / summaryAzimuths),
      ...reflection.budget
    },
    peakGroundLux,
    shadowedFraction,
    upwardVisibility: Math.max(0, 1 - blockedSky / summaryAzimuths),
    nearbyBuildings,
    groundRadiusM: radiusM
  };
}
