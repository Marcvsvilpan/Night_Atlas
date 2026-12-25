export const GEOMETRY_VERSION = 'scene-geometry/1';
export const EPSILON_M = 1e-6;
const rad = Math.PI / 180;
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const at = (o, d, t) => o.map((v, i) => v + d[i] * t);
const finite = p => Array.isArray(p) && p.every(Number.isFinite);
function check(ok, message) { if (!ok) throw new Error('Invalid geometry: ' + message); }
function ecef(lon, lat, h) {
  const e2 = 6.69437999014e-3, p = lat * rad, l = lon * rad;
  const n = 6378137 / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  return [(n + h) * Math.cos(p) * Math.cos(l), (n + h) * Math.cos(p) * Math.sin(l), (n * (1 - e2) + h) * Math.sin(p)];
}
export function toEnu(lon, lat, heightM, frame) {
  const p = sub(ecef(lon, lat, heightM), ecef(frame.longitudeDeg, frame.latitudeDeg, frame.originHeightM));
  const a = frame.longitudeDeg * rad, b = frame.latitudeDeg * rad;
  return [dot(p, [-Math.sin(a), Math.cos(a), 0]), dot(p, [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)]), dot(p, [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)])];
}
export function emptyGeometry(site) {
  return { version: GEOMETRY_VERSION, frame: { longitudeDeg: site.longitudeDeg, latitudeDeg: site.latitudeDeg,
    originHeightM: 0, verticalDatum: 'local_assumed', source: 'Legacy flat ground; no surveyed elevation.' }, buildings: [], rectangles: [] };
}
export function validateGeometry(input) {
  const g = structuredClone(input), f = g?.frame;
  check(g?.version === GEOMETRY_VERSION, 'version');
  check(f && Number.isFinite(f.longitudeDeg) && Math.abs(f.longitudeDeg) <= 180 && Number.isFinite(f.latitudeDeg) && Math.abs(f.latitudeDeg) <= 85 && Number.isFinite(f.originHeightM) && ['local_assumed', 'WGS84_ellipsoid'].includes(f.verticalDatum) && typeof f.source === 'string', 'frame/datum');
  check(Array.isArray(g.buildings) && Array.isArray(g.rectangles), 'collections');
  const ids = new Set();
  for (const b of g.buildings) {
    check(typeof b.id === 'string' && b.id.length && !ids.has(b.id), 'unique building ID'); ids.add(b.id);
    check(['measured', 'osm_tagged', 'estimated_default', 'unknown'].includes(b.heightProvenance), 'height provenance');
    check((b.heightM === null && b.heightProvenance === 'unknown') || (Number.isFinite(b.heightM) && b.heightM > 0 && b.heightProvenance !== 'unknown'), 'building height and provenance pairing');
    check(Number.isFinite(b.baseM) && typeof b.source === 'string', 'base/source');
    check(Array.isArray(b.footprint) && b.footprint.length >= 3 && b.footprint.every(p => finite(p) && p.length === 2), 'footprint');
    if (b.footprint[0].every((v, i) => v === b.footprint.at(-1)[i])) b.footprint.pop();
    const ring = b.footprint, n = ring.length;
    check(n >= 3 && Math.abs(ring.reduce((s, p, i) => s + cross(p, ring[(i + 1) % n]), 0)) > EPSILON_M ** 2, 'nonzero footprint area');
    for (let i = 0; i < n; i++) {
      check(Math.hypot(...sub(ring[i], ring[(i + 1) % n])) > EPSILON_M, 'duplicate vertex');
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const a = ring[i], d = sub(ring[(i + 1) % n], a), q = ring[j], s = sub(ring[(j + 1) % n], q), den = cross(d, s), v = sub(q, a);
        check(Math.abs(den) < 1e-12 || !(cross(v, s) / den >= 0 && cross(v, s) / den <= 1 && cross(v, d) / den >= 0 && cross(v, d) / den <= 1), 'self-intersection');
      }
    }
  }
  return g;
}
export function pointInFootprint(p, ring, toleranceM = EPSILON_M) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], d = sub(b, a), v = sub(p.slice(0, 2), a);
    const t = Math.max(0, Math.min(1, dot(v, d) / dot(d, d)));
    if (Math.hypot(v[0] - t * d[0], v[1] - t * d[1]) <= toleranceM) return 'boundary';
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) * d[0] / d[1]) inside = !inside;
  }
  return inside ? 'inside' : 'outside';
}
function inSolid(p, b, strict = false) {
  const e = strict ? EPSILON_M : -EPSILON_M;
  return b.heightM !== null && p[2] > b.baseM + e && p[2] < b.baseM + b.heightM - e && (strict ? pointInFootprint(p, b.footprint) === 'inside' : pointInFootprint(p, b.footprint) !== 'outside');
}
export function observerPosition(g, site) {
  const groundM = site.z_ground ?? 0, heightM = site.h_observer ?? 0;
  check(Number.isFinite(groundM) && Number.isFinite(heightM) && heightM >= 0, 'observer heights');
  const p = toEnu(site.longitudeDeg, site.latitudeDeg, groundM, g.frame);
  p[2] = groundM - g.frame.originHeightM + heightM;
  return p;
}
export function directionEnu(azimuthDeg, elevationDeg) {
  const a = azimuthDeg * rad, e = elevationDeg * rad;
  return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
}
export function intersectRay(g, origin, direction, { maxDistanceM = Infinity, excludeEnd = false } = {}) {
  check(finite(origin) && origin.length === 3 && finite(direction) && direction.length === 3 && Math.hypot(...direction) > 0 && maxDistanceM > 0, 'ray');
  const norm = Math.hypot(...direction), d = direction.map(v => v / norm);
  let best = null;
  const record = (t, b, face, inside = false) => {
    if (t < 0 || t > maxDistanceM || (excludeEnd && t >= maxDistanceM - EPSILON_M)) return;
    if (!best || t < best.distanceM - EPSILON_M || (Math.abs(t - best.distanceM) <= EPSILON_M && b.id < best.blockerId)) best = { blockerId: b.id, hitPoint: at(origin, d, t), distanceM: t, face, observerInside: inside };
  };
  for (const b of g.buildings) {
    if (b.heightM === null) continue;
    if (Math.abs(origin[2] - b.baseM - b.heightM) <= EPSILON_M && d[2] >= 0 && pointInFootprint(origin, b.footprint) !== 'outside') continue;
    if (inSolid(origin, b, true)) { record(0, b, 'interior', true); continue; }
    if (inSolid(origin, b) && inSolid(at(origin, d, 4 * EPSILON_M), b, true)) record(0, b, 'boundary');
    for (let i = 0; i < b.footprint.length; i++) {
      const a = b.footprint[i], s = sub(b.footprint[(i + 1) % b.footprint.length], a), v = sub(a, origin), den = cross(d, s);
      if (Math.abs(den) < 1e-12) continue;
      const t = cross(v, s) / den, u = cross(v, d) / den, z = origin[2] + t * d[2];
      if (t > EPSILON_M && u >= -EPSILON_M / Math.hypot(...s) && u <= 1 + EPSILON_M / Math.hypot(...s) && z >= b.baseM - EPSILON_M && z <= b.baseM + b.heightM + EPSILON_M) record(t, b, 'wall');
    }
    if (Math.abs(d[2]) > 1e-12) {
      // From below an elevated solid the first horizontal face is its base.
      const fromBelow = d[2] > 0 && origin[2] < b.baseM;
      const z = fromBelow ? b.baseM : b.baseM + b.heightM;
      const t = (z - origin[2]) / d[2];
      if (t > EPSILON_M && pointInFootprint(at(origin, d, t), b.footprint) !== 'outside') {
        record(t, b, fromBelow ? 'base' : 'roof');
      }
    }
  }
  return best;
}
export function intersectSegment(g, start, end) {
  const d = sub(end, start), distanceM = Math.hypot(...d);
  return distanceM <= EPSILON_M ? null : intersectRay(g, start, d, { maxDistanceM: distanceM, excludeEnd: true });
}
export function skylineElevation(g, origin, azimuthDeg) {
  const d = directionEnu(azimuthDeg, 0);
  let elevationDeg = 0;
  for (const b of g.buildings) {
    if (b.heightM === null) return null;
    const dz = b.baseM + b.heightM - origin[2];
    if (dz <= EPSILON_M) continue;
    if (pointInFootprint(origin, b.footprint) !== 'outside') return 90;
    for (let i = 0; i < b.footprint.length; i++) {
      const a = b.footprint[i], s = sub(b.footprint[(i + 1) % b.footprint.length], a), v = sub(a, origin), den = cross(d, s);
      if (Math.abs(den) < 1e-12) continue;
      const t = cross(v, s) / den, u = cross(v, d) / den;
      if (t > EPSILON_M && u >= 0 && u <= 1) elevationDeg = Math.max(elevationDeg, Math.atan2(dz, t) / rad);
    }
  }
  return elevationDeg;
}
export function skylineProfile(g, origin, samples = 360) {
  check(Number.isInteger(samples) && samples >= 4 && samples <= 36000, 'skyline samples');
  return Array.from({ length: samples }, (_, i) => ({ azimuthDeg: i * 360 / samples, elevationDeg: skylineElevation(g, origin, i * 360 / samples) }));
}
export function targetObstruction(g, site, altitudeDeg, azimuthDeg) {
  const result = { status: 'unsupported', blockerId: null, hitPoint: null, clearanceElevationDeg: null };
  if (![altitudeDeg, azimuthDeg].every(Number.isFinite) || Math.abs(altitudeDeg) > 90) return result;
  if (altitudeDeg <= 0) return { ...result, status: 'below_horizon' };
  const origin = observerPosition(g, site);
  if (g.buildings.some(b => b.heightM === null)) return { ...result, reason: 'Add a height for every building in the scene.' };
  const hit = intersectRay(g, origin, directionEnu(azimuthDeg, altitudeDeg));
  if (hit?.observerInside) return { ...result, ...hit, reason: 'Observer inside building.' };
  return { ...result, status: hit ? 'building_blocked' : 'unobstructed', blockerId: hit?.blockerId ?? null, hitPoint: hit?.hitPoint ?? null, clearanceElevationDeg: altitudeDeg - skylineElevation(g, origin, azimuthDeg) };
}
