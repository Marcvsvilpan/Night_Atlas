import { previewGeometry } from './scene-geometry-adapters.js';
import { intersectSegment, intersectRay } from './scene-geometry.js';
import { effectiveDim } from './lamp-output.js';
// Bounded, deterministic single-bounce preview for the interactive map.
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon } from './atlas-utils.js';
import { facadeGroundTransport } from './atlas-facade-reflection.js';
import { distanceToSegment } from './study-geometry.js';
import { circularGroundLux, resolvePhotometry, radians, SYNTHETIC_DOWN_EXPONENT } from './ground-photometry.js';

// Empirical preview extent: the bounding radius grows from 62° to 75° off nadir
// as the upward fraction rises. It bounds the averaging disk for the
// sampled statistics and is not a physical cutoff.
export function computeLightSpreadRadiusM(heightM = 10, ufr = 0.14) {
  const h = Math.max(1, Number(heightM) || 10);
  const clampedUfr = Math.max(0, Math.min(1, Number(ufr) || 0));
  const tanMax = 1.88 + Math.min(1, clampedUfr / 0.2) * 1.85;
  return Math.max(4, Math.min(120, h * tanMax));
}

function raySegmentIntersect(dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const t = (ax * sy - ay * sx) / denom;
  const u = (ax * dy - ay * dx) / denom;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return null;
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

export function previewFixture(
  fixture,
  buildings = [],
  activeDim = 1.0,
  { groundRadiusM, azimuths = GROUND_GRID.azimuths, rings = GROUND_GRID.rings,
    summaryAzimuths = SUMMARY_AZIMUTHS } = {}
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
  const spreadM = computeLightSpreadRadiusM(h, ufr);

  const mPerLat = METRES_PER_DEGREE_LAT;
  const mPerLon = metresPerDegreeLon(lat0);
  const radiusM = groundRadiusM ?? spreadM;
  const searchRadiusM = Math.max(radiusM * 1.6, 85);

  const sharedGeometry = previewGeometry(buildings, fixture);
  // Only footprints overlapping the disk can block its ground segments.
  // Retain the full geometry for upward rays and queries outside the disk.
  const groundGeometry = { ...sharedGeometry, buildings: sharedGeometry.buildings.filter(b => {
    const xs = b.footprint.map(p => p[0]), ys = b.footprint.map(p => p[1]);
    return Math.min(...xs) <= radiusM && Math.max(...xs) >= -radiusM &&
      Math.min(...ys) <= radiusM && Math.max(...ys) >= -radiusM;
  }) };
  const segments = [];
  const solids = [];
  const nearbyBuildings = [];
  for (const b of sharedGeometry.buildings) {
    const previousCount = segments.length;
    const bH = b.heightM === null ? 0 : b.baseM + b.heightM;
    if (bH <= 0.5) continue;
    const ring = b.footprint;
    if (!Array.isArray(ring) || ring.length < 3) continue;
    // Cached map geometry carries a bounding box; skip far buildings in constant time.
    if (b.box) {
      const [west, south, east, north] = b.box;
      const gapX = Math.max((west - lon0) * mPerLon, 0, (lon0 - east) * mPerLon);
      const gapY = Math.max((south - lat0) * mPerLat, 0, (lat0 - north) * mPerLat);
      if (Math.hypot(gapX, gapY) > searchRadiusM) continue;
    }
    const points = ring.map(p => [...p]);
    if (points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1]) points.pop();
    let signedArea2 = 0;
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
      signedArea2 += ax * by - ay * bx;
      if ((ax !== bx || ay !== by) && distanceToSegment(ax, ay, bx, by) <= searchRadiusM) {
        segments.push([ax, ay, bx, by, bH]);
      }
    }
    if (segments.length > previousCount) {
      nearbyBuildings.push(b);
      const rho = Number(b.facadeReflectance ?? 0.4);
      if (!(rho >= 0 && rho <= 1)) throw new RangeError('facadeReflectance must be in [0, 1]');
      solids.push({ rings: [signedArea2 < 0 ? points.reverse() : points], baseM: 0, topM: bH,
        facadeReflectance: rho, roofReflectance: 0 });
    }
  }

  // One line-of-sight rule for the statistics, the map dots, and the benchmark:
  // a wall at distance d along the ray to a ground point at radius r occludes it
  // when the lamp-to-ground ray is no higher than the wall top at the wall.
  const occludes = (distanceM, radius, heightM) => distanceM < radius && h * (1 - distanceM / radius) <= heightM;
  const localSegments = segments.filter(([ax, ay, bx, by]) => distanceToSegment(ax, ay, bx, by) < radiusM);
  // Exact point test in local east/north metres from the fixture.
  const blockedPoint = (x, y) => Boolean(intersectSegment(
    Math.abs(x) <= radiusM && Math.abs(y) <= radiusM ? groundGeometry : sharedGeometry,
    [0, 0, h], [x, y, 0]));
  // A footprint radius keeps rendered dots from bleeding through a wall edge.
  const shadowedAt = (x, y, footprintM = 0) => blockedPoint(x, y) ||
    (footprintM > 0 && [[footprintM, 0], [-footprintM, 0], [0, footprintM], [0, -footprintM]]
      .some(([dx, dy]) => blockedPoint(x + dx, y + dy)));

  // 48 preview rays show ground and facade hits.
  const numPerim = 48;
  const rayHits = [];
  for (let i = 0; i < numPerim; i++) {
    const angle = (i / numPerim) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let bestT = spreadM;
    let bestZ = 0.25;
    let hitWall = false;
    for (const [ax, ay, bx, by, bH] of segments) {
      const t = raySegmentIntersect(dx, dy, ax, ay, bx, by);
      if (t !== null && t < bestT) {
        const zAtWall = h * (1 - t / spreadM);
        if (zAtWall <= bH) {
          bestT = t;
          bestZ = Math.max(0.25, zAtWall);
          hitWall = true;
        }
      }
    }
    const clampedT = Math.max(1.5, bestT);
    const lon = lon0 + (dx * clampedT) / mPerLon;
    const lat = lat0 + (dy * clampedT) / mPerLat;
    rayHits.push({ lon, lat, z: hitWall ? bestZ : 0.25, hitWall });
  }

  // Ground cells have geographic coordinates and lux values, never pixel radii.
  const nAz = azimuths, nRings = rings;
  const groundCells = [];
  let peakGroundLux = 0;
  const position = (radius, angle) => [lon0 + Math.cos(angle) * radius / mPerLon, lat0 + Math.sin(angle) * radius / mPerLat, 0.05];
  // Each ring shares three azimuths with the rest of its sector. Intersect
  // those azimuths once and reuse their wall distances at every radius.
  const wallsAt = (angle, candidates = localSegments, limit = radiusM) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const walls = [];
    for (const [ax, ay, bx, by, heightM] of candidates) {
      const distanceM = raySegmentIntersect(dx, dy, ax, ay, bx, by);
      if (distanceM !== null && distanceM < limit) walls.push([distanceM, heightM]);
    }
    return walls;
  };
  const blocked = (radius, walls) => walls.some(([distanceM, heightM]) => occludes(distanceM, radius, heightM));
  // Integrate the complete radial shadow intervals for each sampled azimuth.
  // Overlapping shadows are merged so neither their area nor blocked light is counted twice.
  const exponent = downExponent + 1;
  // Downward flux at radii beyond r, as a fraction of the downward hemisphere.
  const radialTailFraction = r => (h / Math.hypot(h, r)) ** exponent;
  let shadowedRadialArea = 0;
  let blockedFluxFraction = 0;
  let blockedOutsideFraction = 0;
  const diskArea = Math.PI * radiusM ** 2;
  const downwardFlux = Math.max(0, Number(wattage) || 0) * efficacy * activeDim * (1 - ufr);
  const reflection = facadeGroundTransport(solids, nRings, nAz, radiusM);
  if (segments.length) {
    for (let i = 0; i < summaryAzimuths; i++) {
      const angle = (i + 0.5) * 2 * Math.PI / summaryAzimuths;
      const walls = wallsAt(angle, segments, searchRadiusM).sort(([a], [b]) => a - b);
      let previousEnd = 0;
      for (const [distanceM, heightM] of walls) {
        const start = Math.max(distanceM, previousEnd);
        const end = heightM >= h ? Infinity : distanceM / (1 - heightM / h);
        if (start >= end) continue;
        const diskEnd = Math.min(radiusM, end);
        if (start < diskEnd) {
          shadowedRadialArea += diskEnd ** 2 - start ** 2;
          blockedFluxFraction += radialTailFraction(start) - radialTailFraction(diskEnd);
        }
        const outsideStart = Math.max(start, radiusM);
        if (outsideStart < end) {
          blockedOutsideFraction += radialTailFraction(outsideStart) - radialTailFraction(end);
        }
        if (downwardFlux > 0) reflection.intercept(distanceM, Math.cos(angle), Math.sin(angle), h,
          radialTailFraction(start), radialTailFraction(end), exponent, downwardFlux / summaryAzimuths, i);
        previousEnd = end;
      }
    }
  }
  const visibleFluxFraction = Math.max(0, 1 - radialTailFraction(radiusM) - blockedFluxFraction / summaryAzimuths);
  const directMeanLux = diskArea > 0 ? downwardFlux * visibleFluxFraction / diskArea : 0;
  const shadowedFraction = diskArea > 0 ? Math.min(1, shadowedRadialArea / (summaryAzimuths * radiusM ** 2)) : 0;

  const directLuxAt = radius => circularGroundLux(radius, h, downwardFlux, downExponent);
  const radialLux = Array.from({ length: nRings }, (_, ri) => directLuxAt(radiusM * (ri + .5) / nRings));
  let startWalls = wallsAt(0);
  for (let ai = 0; ai < nAz; ai++) {
    const a0 = ai * 2 * Math.PI / nAz, a1 = (ai + 1) * 2 * Math.PI / nAz;
    const middleWalls = wallsAt((a0 + a1) / 2);
    const endWalls = wallsAt(a1);
    for (let ri = 0; ri < nRings; ri++) {
      const r0 = radiusM * ri / nRings, r1 = radiusM * (ri + 1) / nRings;
      const radius = (r0 + r1) / 2;
      // Conservative cell coverage prevents interpolation from smearing through walls.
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

  // Geometric upward visibility from the lamp, weighted by elevation band samples.
  const elevDegs = [15, 40, 70];
  let directEscWeight = 0;
  let totalHemWeight = 0;
  const nUpAz = 16;

  for (let ai = 0; ai < nUpAz; ai++) {
    const angle = (ai / nUpAz) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (const deg of elevDegs) {
      const rad = radians(deg);
      const tanA = Math.tan(rad);
      const wEl = Math.cos(rad);
      totalHemWeight += wEl;

      const obstructed = intersectRay(sharedGeometry, [0, 0, h], [dx, dy, tanA]);
      if (!obstructed) directEscWeight += wEl;
    }
  }

  return {
    geometryStatus: sharedGeometry.buildings.some(b => b.heightM === null) ? 'unsupported' : 'supported',
    rayHits,
    groundCells,
    shadowedAt,
    directLuxAt,
    directMeanLux,
    reflectedMeanLux: reflection.budget.reflectedDiskLm / diskArea,
    meanGroundLux: directMeanLux + reflection.budget.reflectedDiskLm / diskArea,
    reflectedLuxAt(x, y) {
      const angle = (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
      const sector = Math.floor(angle * nAz / (2 * Math.PI));
      const ring = Math.floor(Math.hypot(x, y) * nRings / radiusM);
      return ring < nRings ? reflection.cells[sector * nRings + ring] : 0;
    },
    fluxBudget: {
      downwardLm: downwardFlux,
      directDiskLm: downwardFlux * visibleFluxFraction,
      directOutsideDiskLm: downwardFlux * Math.max(0, radialTailFraction(radiusM) - blockedOutsideFraction / summaryAzimuths),
      ...reflection.budget
    },
    peakGroundLux,
    shadowedFraction,
    upwardVisibility: directEscWeight / totalHemWeight,
    nearbyBuildings,
    groundRadiusM: radiusM
  };
}
