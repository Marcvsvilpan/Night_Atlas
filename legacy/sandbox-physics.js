// Direct-light sandbox and historical wall benchmark.
export function computeLightSpreadRadiusM(heightM = 10, ufr = 0.14) {
  const h = Math.max(1, Number(heightM) || 10);
  const clampedUfr = Math.max(0, Math.min(1, Number(ufr) || 0));
  const tanMax = 1.88 + Math.min(1, clampedUfr / 0.2) * 1.85;
  return Math.max(4, Math.min(120, h * tanMax));
}

export function raySegmentIntersect(dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const t = (ax * sy - ay * sx) / denom;
  const u = (ax * dy - ay * dx) / denom;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return null;
}

export function computeRayPolygonVisibility(
  originLonLat,
  maxRadiusM,
  buildings = [],
  numRays = 48,
  poleHeightM = 10
) {
  const [lon0, lat0] = originLonLat;
  const mPerLat = 111320;
  const mPerLon = 111320 * Math.cos((lat0 * Math.PI) / 180);

  const segments = [];
  for (const b of buildings) {
    if ((b.heightM ?? 10) < poleHeightM * 0.5) continue;
    const ring = b.ring;
    if (!Array.isArray(ring) || ring.length < 3) continue;
    for (let i = 0; i < ring.length - 1; i++) {
      const ax = (ring[i][0] - lon0) * mPerLon;
      const ay = (ring[i][1] - lat0) * mPerLat;
      const bx = (ring[i + 1][0] - lon0) * mPerLon;
      const by = (ring[i + 1][1] - lat0) * mPerLat;
      if (distanceToSegmentM(ax, ay, bx, by) <= maxRadiusM * 1.5) {
        segments.push([ax, ay, bx, by]);
      }
    }
  }

  const pts = [];
  for (let i = 0; i < numRays; i++) {
    const angle = (i / numRays) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let bestT = maxRadiusM;
    for (const [ax, ay, bx, by] of segments) {
      const t = raySegmentIntersect(dx, dy, ax, ay, bx, by);
      if (t !== null && t < bestT) bestT = t;
    }
    const clampedT = Math.max(1.5, bestT);
    pts.push([lon0 + (dx * clampedT) / mPerLon, lat0 + (dy * clampedT) / mPerLat]);
  }
  if (pts.length) pts.push(pts[0]);
  return pts;
}

export function computePhotometricExponent(ufr = 0.14) {
  const clamped = Math.max(0, Math.min(0.3, Number(ufr) || 0));
  return Math.max(0.8, 2.0 - 4.0 * clamped);
}

export function computeGroundIlluminanceAt(
  rM,
  heightM = 10,
  wattage = 120,
  efficacyLmW = 130,
  activeDim = 1.0,
  ufr = 0.14
) {
  const h = Math.max(1, Number(heightM) || 10);
  const r = Math.max(0, Number(rM) || 0);
  const clampedUfr = Math.max(0, Math.min(0.95, Number(ufr) || 0));
  const phiDown = Math.max(0, Number(wattage) || 120) * (Number(efficacyLmW) || 130) * activeDim * (1 - clampedUfr);
  const m = computePhotometricExponent(clampedUfr);
  const slantDist2 = r * r + h * h;
  const cosTheta = h / Math.sqrt(slantDist2);
  return (((m + 1) * phiDown) / (2 * Math.PI * slantDist2)) * Math.pow(cosTheta, m + 1);
}

export const GROUND_GRID = Object.freeze({ azimuths: 96, rings: 32 });
export const WALL_BOUNCE_MULTIPLIER = 0.35;
export const UPWARD_ESCAPE_FLOOR = 0.15;

export function traceFixture3D(
  fixture,
  buildings = [],
  activeDim = 1.0,
  albedoGround = 0.14,
  albedoWall = 0.25,
  { groundRadiusM, azimuths = GROUND_GRID.azimuths, rings = GROUND_GRID.rings,
    wallBounceMultiplier = WALL_BOUNCE_MULTIPLIER } = {}
) {
  const lon0 = fixture.lon;
  const lat0 = fixture.lat;
  const h = Math.max(1, Number(fixture.heightM) || 10);
  const ufr = Math.max(0, Math.min(0.95, Number(fixture.ufr ?? 0.14)));
  const wattage = Number(fixture.wattage) || 120;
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

  // 1. 48-ray 3D perimeter & facade-hit tracing
  const numPerim = 48;
  const perimeter = [];
  const rayHits = [];
  let wallHitsPerim = 0;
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
    if (hitWall) wallHitsPerim++;
    const clampedT = Math.max(1.5, bestT);
    const lon = lon0 + (dx * clampedT) / mPerLon;
    const lat = lat0 + (dy * clampedT) / mPerLat;
    perimeter.push([lon, lat]);
    rayHits.push({ lon, lat, z: hitWall ? bestZ : 0.25, hitWall });
  }
  if (perimeter.length) perimeter.push(perimeter[0]);

  // Ground cells have geographic coordinates and lux values, never pixel radii.
  const nAz = azimuths, nRings = rings;
  const groundSamples = [];
  const groundCells = [];
  let weightedLuxSum = 0, areaWeightSum = 0, peakGroundLux = 0, shadowedCount = 0;
  const totalSamples = nAz * nRings;
  const position = (radius, angle) => [lon0 + Math.cos(angle) * radius / mPerLon, lat0 + Math.sin(angle) * radius / mPerLat, 0.05];
  const blocked = (radius, angle) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    return segments.some(([ax, ay, bx, by, bH]) => {
      const t = raySegmentIntersect(dx, dy, ax, ay, bx, by);
      return t !== null && t < radius && h * (1 - t / radius) <= bH;
    });
  };
  for (let ai = 0; ai < nAz; ai++) {
    const a0 = ai * 2 * Math.PI / nAz, a1 = (ai + 1) * 2 * Math.PI / nAz;
    const angle = (a0 + a1) / 2;
    for (let ri = 0; ri < nRings; ri++) {
      const r0 = radiusM * ri / nRings, r1 = radiusM * (ri + 1) / nRings;
      const radius = (r0 + r1) / 2;
      // Conservative cell coverage prevents interpolation from smearing through walls.
      const occluded = blocked(radius, angle) || blocked(r1, a0) || blocked(r1, a1);
      const lux = occluded ? 0 : computeGroundIlluminanceAt(radius, h, wattage, efficacy, activeDim, ufr);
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
        groundSamples.push({ position: position(radius, angle), weight: lux });
      }
    }
  }

  const wallInterceptFraction = wallHitsPerim / numPerim;
  const shadowedFraction = shadowedCount / totalSamples;
  const directMeanLux = areaWeightSum > 0 ? weightedLuxSum / areaWeightSum : 0;
  const wallBounceLux = directMeanLux * wallInterceptFraction * albedoWall * wallBounceMultiplier;
  const meanGroundLux = directMeanLux + wallBounceLux;

  // 3. 3D upper-hemisphere escape tracing (16 azimuths x 3 elevations = 48 rays)
  const elevDegs = [15, 40, 70];
  let directEscWeight = 0;
  let groundEscWeight = 0;
  let totalHemWeight = 0;
  const nUpAz = 16;

  for (let ai = 0; ai < nUpAz; ai++) {
    const angle = (ai / nUpAz) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (const deg of elevDegs) {
      const rad = (deg * Math.PI) / 180;
      const tanA = Math.tan(rad);
      const wEl = Math.cos(rad);
      totalHemWeight += wEl;

      let blockedFromPole = false;
      let blockedFromGround = false;
      for (const [ax, ay, bx, by, bH] of segments) {
        const t = raySegmentIntersect(dx, dy, ax, ay, bx, by);
        if (t !== null && t > 0.5) {
          if (h + t * tanA <= bH) blockedFromPole = true;
          if (0.5 + t * tanA <= bH) blockedFromGround = true;
          if (blockedFromPole && blockedFromGround) break;
        }
      }
      if (!blockedFromPole) directEscWeight += wEl;
      if (!blockedFromGround) groundEscWeight += wEl;
    }
  }

  const directEscapeFactor = totalHemWeight > 0 ? Math.max(UPWARD_ESCAPE_FLOOR, directEscWeight / totalHemWeight) : 1.0;
  const groundEscapeFactor = totalHemWeight > 0 ? Math.max(UPWARD_ESCAPE_FLOOR, groundEscWeight / totalHemWeight) : 1.0;
  const effectiveCanopyEscape =
    (ufr * directEscapeFactor +
      (1 - ufr) * (1 - wallInterceptFraction) * albedoGround * groundEscapeFactor +
      (1 - ufr) * wallInterceptFraction * albedoWall * 0.5 * directEscapeFactor) /
    Math.max(1e-6, ufr + (1 - ufr) * albedoGround);

  return {
    perimeter,
    rayHits,
    groundSamples,
    groundCells,
    directMeanLux,
    meanGroundLux,
    peakGroundLux,
    shadowedFraction,
    wallInterceptFraction,
    directEscapeFactor,
    groundEscapeFactor,
    effectiveCanopyEscape,
    nearbyBuildings,
    groundRadiusM: radiusM
  };
}

export function summarizeGeoJson(geojson) {
  const features = geojson?.features || [];
  let sumLon = 0;
  let sumLat = 0;
  let count = 0;
  for (const feat of features) {
    const geom = feat.geometry;
    if (!geom) continue;
    const coords =
      geom.type === "Point"
        ? [geom.coordinates]
        : geom.type === "Polygon"
          ? geom.coordinates[0]
          : geom.type === "MultiPolygon"
            ? geom.coordinates[0][0]
            : [];
    for (const pt of coords) {
      if (Array.isArray(pt) && pt.length >= 2) {
        sumLon += pt[0];
        sumLat += pt[1];
        count++;
      }
    }
  }
  return {
    featureCount: features.length,
    centroid: count > 0 ? [sumLon / count, sumLat / count] : null
  };
}

export function formatNumber(val, decimals = 0) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(val);
}

// Distance from the origin to the entire wall, including walls with distant endpoints.
export function distanceToSegmentM(ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(ax + t * vx, ay + t * vy);
}
