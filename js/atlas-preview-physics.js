// Bounded, deterministic direct-light preview for the interactive map.
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon } from './atlas-utils.js';
import { distanceToSegment } from './study-geometry.js';
import { cosinePowerIntensity, horizontalIlluminance, radians, SYNTHETIC_DOWN_EXPONENT } from './study-photometry.js';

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

  const mPerLat = METRES_PER_DEGREE_LAT;
  const mPerLon = metresPerDegreeLon(lat0);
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
    // Cached map geometry carries a bounding box; skip far buildings in constant time.
    if (b.box) {
      const [west, south, east, north] = b.box;
      const gapX = Math.max((west - lon0) * mPerLon, 0, (lon0 - east) * mPerLon);
      const gapY = Math.max((south - lat0) * mPerLat, 0, (lat0 - north) * mPerLat);
      if (Math.hypot(gapX, gapY) > searchRadiusM) continue;
    }
    for (let i = 0; i < ring.length - 1; i++) {
      const ax = (ring[i][0] - lon0) * mPerLon;
      const ay = (ring[i][1] - lat0) * mPerLat;
      const bx = (ring[i + 1][0] - lon0) * mPerLon;
      const by = (ring[i + 1][1] - lat0) * mPerLat;
      if (distanceToSegment(ax, ay, bx, by) <= searchRadiusM) {
        segments.push([ax, ay, bx, by, bH]);
      }
    }
    if (segments.length > previousCount) nearbyBuildings.push(b);
  }

  // One line-of-sight rule for the statistics, the map dots, and the benchmark:
  // a wall at distance d along the ray to a ground point at radius r occludes it
  // when the lamp-to-ground ray is no higher than the wall top at the wall.
  const occludes = (distanceM, radius, heightM) => distanceM < radius && h * (1 - distanceM / radius) <= heightM;
  const localSegments = segments.filter(([ax, ay, bx, by]) => distanceToSegment(ax, ay, bx, by) < radiusM);
  // Exact point test in local east/north metres from the fixture.
  const blockedPoint = (x, y) => {
    const radius = Math.hypot(x, y);
    if (radius === 0) return false;
    return localSegments.some(([ax, ay, bx, by, heightM]) => {
      const distanceM = raySegmentIntersect(x / radius, y / radius, ax, ay, bx, by);
      return distanceM !== null && occludes(distanceM, radius, heightM);
    });
  };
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
  let weightedLuxSum = 0, areaWeightSum = 0, peakGroundLux = 0, shadowedCount = 0;
  const totalSamples = nAz * nRings;
  const position = (radius, angle) => [lon0 + Math.cos(angle) * radius / mPerLon, lat0 + Math.sin(angle) * radius / mPerLat, 0.05];
  // Each ring shares three azimuths with the rest of its sector. Intersect
  // those azimuths once and reuse their wall distances at every radius.
  const wallsAt = (angle) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const walls = [];
    for (const [ax, ay, bx, by, heightM] of localSegments) {
      const distanceM = raySegmentIntersect(dx, dy, ax, ay, bx, by);
      if (distanceM !== null && distanceM < radiusM) walls.push([distanceM, heightM]);
    }
    return walls;
  };
  const blocked = (radius, walls) => walls.some(([distanceM, heightM]) => occludes(distanceM, radius, heightM));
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
    shadowedAt,
    directMeanLux,
    peakGroundLux,
    shadowedFraction,
    upwardVisibility: directEscWeight / totalHemWeight,
    nearbyBuildings,
    groundRadiusM: radiusM
  };
}
