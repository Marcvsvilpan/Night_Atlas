// Bounded, deterministic direct-light preview for the interactive map.
import { distanceToSegmentM } from './atlas-utils.js';
import { cosinePowerIntensity, horizontalIlluminance, radians, SYNTHETIC_DOWN_EXPONENT } from './study-photometry.js';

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
  const fluxLm = Math.max(0, Number(wattage) || 0) * (Number(efficacyLmW) || 130) * activeDim;
  const downwardFraction = 1 - Math.max(0, Math.min(1, Number(upwardFraction) || 0));
  const distanceSquaredM = r * r + h * h;
  const cosine = h / Math.sqrt(distanceSquaredM);
  return horizontalIlluminance(fluxLm, cosinePowerIntensity(downwardFraction, downExponent, cosine),
    cosine, distanceSquaredM);
}

export const GROUND_GRID = Object.freeze({ azimuths: 96, rings: 32 });

export function previewFixture(
  fixture,
  buildings = [],
  activeDim = 1.0,
  { groundRadiusM, azimuths = GROUND_GRID.azimuths, rings = GROUND_GRID.rings } = {}
) {
  const lon0 = fixture.lon;
  const lat0 = fixture.lat;
  const h = Math.max(1, Number(fixture.heightM) || 10);
  const ufr = Math.max(0, Math.min(1, Number(fixture.ufr ?? 0.14)));
  const wattage = fixture.wattage ?? 120;
  const efficacy = Number(fixture.efficacyLmW) || 130;
  const spreadM = computeLightSpreadRadiusM(h, ufr);

  const mPerLat = 111320;
  const mPerLon = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const radiusM = groundRadiusM ?? spreadM;
  const searchRadiusM = Math.max(radiusM * 1.6, 85);

  const segments = [];
  const nearbyBuildings = [];
  for (const b of buildings) {
    const previousCount = segments.length;
    const bH = Math.max(0, Number(b.heightM ?? 10));
    if (bH <= 0.5) continue;
    const ring = b.ring;
    if (!Array.isArray(ring) || ring.length < 3) continue;
    for (let i = 0; i < ring.length - 1; i++) {
      const ax = (ring[i][0] - lon0) * mPerLon;
      const ay = (ring[i][1] - lat0) * mPerLat;
      const bx = (ring[i + 1][0] - lon0) * mPerLon;
      const by = (ring[i + 1][1] - lat0) * mPerLat;
      if (distanceToSegmentM(ax, ay, bx, by) <= searchRadiusM) {
        segments.push([ax, ay, bx, by, bH]);
      }
    }
    if (segments.length > previousCount) nearbyBuildings.push(b);
  }

  // Project the same wall segments used by the point tests onto the ground.
  // These polygons are for rendering only. The conservative cell mask still
  // supplies the numerical preview statistics and benchmark.
  const shadowPolygons = [];
  for (const [ax, ay, bx, by, heightM] of segments) {
    const nearestM = distanceToSegmentM(ax, ay, bx, by);
    if (nearestM === 0 || nearestM >= radiusM) continue;
    const extent = Math.min(2 * radiusM / nearestM, heightM >= h ? Infinity : h / (h - heightM));
    shadowPolygons.push([[ax, ay], [bx, by], [bx * extent, by * extent], [ax * extent, ay * extent]]
      .map(([x, y]) => [lon0 + x / mPerLon, lat0 + y / mPerLat]));
  }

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
  let weightedLuxSum = 0, areaWeightSum = 0, peakGroundLux = 0, shadowedCount = 0;
  const totalSamples = nAz * nRings;
  const position = (radius, angle) => [lon0 + Math.cos(angle) * radius / mPerLon, lat0 + Math.sin(angle) * radius / mPerLat, 0.05];
  // Each ring shares three azimuths with the rest of its sector. Intersect
  // those azimuths once and reuse their wall distances at every radius.
  const wallsAt = (angle) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const walls = [];
    for (const [ax, ay, bx, by, heightM] of segments) {
      const distanceM = raySegmentIntersect(dx, dy, ax, ay, bx, by);
      if (distanceM !== null && distanceM < radiusM) walls.push([distanceM, heightM]);
    }
    return walls;
  };
  const blocked = (radius, walls) => walls.some(([distanceM, heightM]) =>
    distanceM < radius && h * (1 - distanceM / radius) <= heightM);
  const radialLux = Array.from({ length: nRings }, (_, ri) =>
    previewGroundIlluminanceAt((radiusM * ri / nRings + radiusM * (ri + 1) / nRings) / 2,
      h, wattage, efficacy, activeDim, ufr, fixture.downExponent));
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
      const lux = occluded ? 0 : radialLux[ri];
      const area = (r1 * r1 - r0 * r0) / 2;
      weightedLuxSum += lux * area;
      areaWeightSum += area;
      peakGroundLux = Math.max(peakGroundLux, lux);
      if (occluded) shadowedCount++;
      if (lux > 0) {
        const polygon = ri === 0
          ? [position(0, 0), position(r1, a0), position(r1, a1)]
          : [position(r0, a0), position(r1, a0), position(r1, a1), position(r0, a1)];
        groundCells.push({ polygon, lux });
      }
    }
    startWalls = endWalls;
  }

  const shadowedFraction = shadowedCount / totalSamples;
  const directMeanLux = areaWeightSum > 0 ? weightedLuxSum / areaWeightSum : 0;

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

      const obstructed = segments.some(([ax, ay, bx, by, bH]) => {
        const t = raySegmentIntersect(dx, dy, ax, ay, bx, by);
        return t !== null && t > 0.5 && h + t * tanA <= bH;
      });
      if (!obstructed) directEscWeight += wEl;
    }
  }

  return {
    rayHits,
    groundCells,
    shadowPolygons,
    directMeanLux,
    peakGroundLux,
    shadowedFraction,
    upwardVisibility: directEscWeight / totalHemWeight,
    nearbyBuildings,
    groundRadiusM: radiusM
  };
}
