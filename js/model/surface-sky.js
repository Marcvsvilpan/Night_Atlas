import { resolvePhotometry, SYNTHETIC_DOWN_EXPONENT } from './ground-photometry.js';
import { rectanglePatch, skyGeometry, lampInSkyGeometry, geometryForScene } from './scene-geometry-adapters.js';
import { toEnu, observerPosition, intersectRay, intersectSegment } from './scene-geometry.js';
import { directionalGlow, scatter } from './observing-model.js';
import { effectiveDim } from './lamp-output.js';

export const MOUNTED_SKY = 'surface-glow/3-mounted';
const rad = Math.PI / 180;
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const offset = (a, b) => a.map((v, i) => v - b[i]);
const local = (item, site, height) => [(((item.lon - site.longitudeDeg + 540) % 360) - 180) * 111195 * Math.cos(site.latitudeDeg * rad), (item.lat - site.latitudeDeg) * 111195, height];

export function validateSurfaces(surfaces) {
  if (!Array.isArray(surfaces) || surfaces.length > 32) throw new Error('Expected up to 32 surface rectangles.');
  for (const p of surfaces) {
    if (!p || !['ground', 'facade'].includes(p.kind) || typeof p.source !== 'string' || !p.source.trim() ||
      ![p.lon,p.lat,p.bearingDeg,p.widthM,p.lengthM,p.reflectance].every(Number.isFinite) ||
      Math.abs(p.lon) > 180 || Math.abs(p.lat) > 85 || p.bearingDeg < 0 || p.bearingDeg >= 360 ||
      p.widthM <= 0 || p.lengthM <= 0 || p.widthM > 100 || p.lengthM > 100 || p.reflectance < 0 || p.reflectance > 1) throw new Error('Invalid surface geometry, reflectance or source.');
  }
  return structuredClone(surfaces);
}

// Finite opaque rectangles block from either face. Exclude the segment endpoints.
function blocked(origin, delta, surfaces) {
  return surfaces.some(p => {
    const denominator = dot(delta, p.normal);
    if (Math.abs(denominator) < 1e-12) return false;
    const relative = offset(p.center, origin);
    const t = dot(relative, p.normal) / denominator;
    if (t <= 1e-9 || t >= 1 - 1e-9) return false;
    const hit = delta.map((v, i) => t*v - relative[i]);
    return Math.abs(dot(hit, p.across)) <= p.widthM/2 && Math.abs(dot(hit, p.along)) <= p.lengthM/2;
  });
}

// The finite surfaces stay in geographic coordinates when the observer moves.
export function surfaceGlow(fixtures, site, altitudeDeg, azimuthDeg, surfaces, options = {}) {
  const { dim = 1, opticalDepth = .05, subdivisions = 256, cells = 4 } = options;
  // Keep the old integration for replay of earlier scenes.
  const mounted = options.transportVersion === MOUNTED_SKY;
  const fieldGeometry = mounted || options.transportVersion === 'surface-glow/2-field';
  if (options.transportVersion && !fieldGeometry) throw new Error('Unsupported surface transport version');
  if (fieldGeometry) {
    options = { ...options, sceneGeometry: options.sceneGeometry ?? geometryForScene({ surfaces }, site) };
    const observerHeightM = (site.z_ground ?? 0) + (site.h_observer ?? 0);
    if (!Number.isFinite(observerHeightM) || observerHeightM < 0 || observerHeightM >= 8000 ||
      fixtures.some(f => !Number.isFinite((f.z_ground ?? 0) + f.heightM) || (f.z_ground ?? 0) + f.heightM <= 0 || (f.z_ground ?? 0) + f.heightM >= 8000)) {
      return { radianceWm2sr: null, reason: 'Field source or observer height outside the 0–8000 m slab.' };
    }
  }
  const reference = directionalGlow(fixtures, site, altitudeDeg, azimuthDeg, options);
  if (reference.reason) return reference;
  if (!Number.isInteger(cells) || cells < 1 || cells > 128) throw new Error('Invalid surface subdivisions');
  const shared = options.sceneGeometry ? skyGeometry(options.sceneGeometry, site) : null;
  if (shared?.buildings.some(b => b.heightM === null)) return { radianceWm2sr: null, reason: 'Add a height for every building in the scene.' };
  const buildingBlocked = (origin, delta) => shared && intersectSegment(shared, origin, origin.map((v, i) => v + delta[i]));
  const patches = surfaces.map(p => {
    const patch = rectanglePatch(p, site);
    if (shared) {
      const origin = observerPosition(options.sceneGeometry, site);
      const position = toEnu(p.lon, p.lat, 0, options.sceneGeometry.frame);
      patch.center = [position[0] - origin[0], position[1] - origin[1], patch.center[2] - options.sceneGeometry.frame.originHeightM - origin[2]];
    }
    return patch;
  });
  const el = altitudeDeg*rad, az = azimuthDeg*rad;
  const view = [Math.cos(el)*Math.sin(az), Math.cos(el)*Math.cos(az), Math.sin(el)];
  const beta = opticalDepth / 8000;
  const walls = fieldGeometry ? patches : patches.filter(p => p.kind === 'facade');
  // Once the sightline enters an opaque surface, all more distant samples are hidden.
  let endM = (8000 - (fieldGeometry ? (site.z_ground ?? 0) + (site.h_observer ?? 0) : 0))/view[2];
  for (const wall of walls) {
    const s = dot(wall.center, wall.normal) / dot(view, wall.normal);
    if (!(s > 0 && s < endM)) continue;
    const hit = offset(view.map(v => s*v), wall.center);
    if (Math.abs(dot(hit, wall.across)) <= wall.widthM/2 && Math.abs(dot(hit, wall.along)) <= wall.lengthM/2) endM = s;
  }
  const buildingHit = shared && intersectRay(shared, [0, 0, 0], view);
  if (buildingHit?.observerInside) return { radianceWm2sr: null, reason: 'Observer inside building.' };
  if (buildingHit) endM = Math.min(endM, buildingHit.distanceM);
  const integrate = (origin, intensityAt, startM = 0, scaleM = 1) => {
    const step = Math.log1p((endM-startM)/scaleM)/subdivisions;
    return scatter(view, beta, step, subdivisions, origin, (d,r) =>
      !blocked(origin, d, walls) && !buildingBlocked(origin, d) ? intensityAt(d,r) : 0, startM, scaleM);
  };
  const paths = { direct: 0, ground: 0, facade: 0 };
  let emittedW = 0, interceptedW = 0, reflectedW = 0;
  for (const fixture of fixtures) {
    const f = resolvePhotometry(fixture);
    const power = f.wattage * f.efficacyLmW * effectiveDim(f, dim) / 683;
    if (!power) continue;
    emittedW += power;
    const previousInterceptedW = interceptedW;
    const lamp = shared ? lampInSkyGeometry(f, site, options.sceneGeometry) : local(f, site, f.heightM);
    const exponent = f.downExponent ?? SYNTHETIC_DOWN_EXPONENT;
    const up = power*f.ufr/(2*Math.PI), down = power*(1-f.ufr)*(exponent+1)/(2*Math.PI);
    if (mounted) {
      // The upward lobe starts exactly where the viewing ray crosses lamp height.
      // Scale the integration variable by the source distance there, so near
      // lamps get small steps without sampling the zero-intensity region.
      const startM = Math.max(0, lamp[2]/view[2]);
      if (up && beta && startM < endM) {
        const scaleM = Math.hypot(...view.map((v,i)=>startM*v-lamp[i]));
        if (scaleM < 1e-6) return {radianceWm2sr:null,reason:'The sightline intersects a point lamp.'};
        paths.direct += integrate(lamp, () => up, startM, scaleM);
      }
    } else paths.direct += integrate(lamp, d => d[2] >= 0 ? up : 0);
    for (const p of patches) {
      const area = p.widthM*p.lengthM/(cells*cells);
      for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
        const x = ((i+.5)/cells-.5)*p.widthM, y = ((j+.5)/cells-.5)*p.lengthM;
        const point = p.center.map((v,k) => v + x*p.across[k] + y*p.along[k]);
        const d = offset(point,lamp), r = Math.hypot(...d);
        const incidence = -dot(d,p.normal)/r;
        if (!(incidence > 0) || blocked(lamp,d,walls) || buildingBlocked(lamp,d)) continue;
        const intensity = d[2] >= 0 ? up : down*(-d[2]/r)**exponent;
        const incident = intensity * incidence * area * Math.exp(-beta*r)/(r*r);
        const reflected = incident * p.reflectance;
        interceptedW += incident;
        reflectedW += reflected;
        if (reflected) paths[p.kind] += integrate(point, (ray, distance) => reflected * Math.max(0,dot(ray,p.normal)/distance)/Math.PI);
      }
    }
    if (interceptedW - previousInterceptedW > power * (1 + 1e-10)) {
      return { radianceWm2sr: null, reason: 'Integrated surface interception exceeds the lamp power. Check surface size, overlap and distance from the lamp.' };
    }
  }
  return { radianceWm2sr: paths.direct + paths.ground + paths.facade, paths, referenceWm2sr: reference.radianceWm2sr,
    budget: { emittedW, interceptedW, reflectedW }, reason: null };
}
