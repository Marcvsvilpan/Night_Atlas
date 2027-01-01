import { resolvePhotometry, cosinePowerIntensity, SYNTHETIC_DOWN_EXPONENT } from './ground-photometry.js?v=95b15c103252';
import { rectanglePatch, skyGeometry, lampInSkyGeometry, geometryForScene } from './scene-geometry-adapters.js?v=95b15c103252';
import { EPSILON_M, directionEnu, toEnu, observerPosition, intersectRay, intersectSegment } from './scene-geometry.js?v=95b15c103252';
import { checkSkyInputs, directionalGlow, legacySkyPosition, sampleSightline } from './observing-model.js?v=95b15c103252';
import { emittedLumens } from './lamp-output.js?v=95b15c103252';
import { receiverIrradiance } from './observer-illuminance.js?v=95b15c103252';
import { PLANNER_SKY, LM_PER_W_555, SLAB_HEIGHT_M, diffuseIntensity, incidentLight,
  rayleighPhase, transmission } from './planner-physics.js?v=95b15c103252';

// The spectral study and existing v4 files keep their original phase law.
export const MOUNTED_SKY = 'surface-glow/4-mounted';
// Numerical stopping distance when an observer lies on a reflecting plane.
export const OBSERVER_RESOLUTION_M = .1;
export const isMountedSky = version => version === PLANNER_SKY || version === MOUNTED_SKY || version === 'surface-glow/3-mounted';
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const offset = (a, b) => a.map((v, i) => v - b[i]);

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

export function skyPatches(surfaces, site, sceneGeometry) {
  const origin = sceneGeometry ? observerPosition(sceneGeometry, site) : null;
  return surfaces.map(p => {
    const patch = rectanglePatch(p, site);
    if (sceneGeometry) {
      const position = toEnu(p.lon, p.lat, 0, sceneGeometry.frame);
      patch.center = [position[0] - origin[0], position[1] - origin[1], patch.center[2] - sceneGeometry.frame.originHeightM - origin[2]];
    }
    return patch;
  });
}

// An opaque patch must also stop the target sightline, including in an
// unlit scene where the scattering integral is never evaluated.
function patchDistance(wall, view) {
  const distance = dot(wall.center, wall.normal) / dot(view, wall.normal);
  if (!(distance > 0) || !Number.isFinite(distance)) return Infinity;
  const hit = offset(view.map(v => distance * v), wall.center);
  return Math.abs(dot(hit, wall.across)) <= wall.widthM / 2 &&
    Math.abs(dot(hit, wall.along)) <= wall.lengthM / 2 ? distance : Infinity;
}

export function facadeBlocksTarget(surfaces, site, sceneGeometry, target) {
  const facades = surfaces?.filter(p => p.kind === 'facade');
  if (!facades?.length) return false;
  const view = directionEnu(target.azimuthDeg, target.altitudeDeg);
  return skyPatches(facades, site, sceneGeometry).some(p => Number.isFinite(patchDistance(p, view)));
}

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

// Pair adjacent samples into two-point Gauss panels. Both nodes have the
// same area weight. Odd and historical grids retain their midpoint rule.
function surfaceOffsets(cells, gauss) {
  if (!gauss || cells % 2) return Array.from({ length: cells }, (_, i) => (i + .5) / cells - .5);
  const offsets = [], delta = 1 / (cells * Math.sqrt(3));
  for (let i = 1; i < cells; i += 2) {
    const center = i / cells - .5;
    offsets.push(center - delta, center + delta);
  }
  return offsets;
}

// A fixed grid can miss almost all the light just below a low lamp.
// Halve the longer edge until a grid spans at most the distance to
// the lamp and observer. Stop near a coplanar observer at 10 cm.
function* lightTiles(p, lamp) {
  const delta = offset(lamp, p.center);
  if (dot(delta, p.normal) <= 0) return; // Only the front reflects.
  // The beam changes at lamp height. Integrate either side separately.
  const below = p.lengthM / 2 + delta[2], above = p.lengthM - below;
  if (p.kind === 'facade' && Math.min(below, above) > EPSILON_M) {
    const [x, y, z] = p.center;
    yield* lightTiles({ ...p, center: [x, y, z - above/2], lengthM: below }, lamp);
    yield* lightTiles({ ...p, center: [x, y, z + below/2], lengthM: above }, lamp);
    return;
  }
  const wide = p.widthM >= p.lengthM;
  const size = wide ? p.widthM : p.lengthM;
  const observerDistance = Math.max(OBSERVER_RESOLUTION_M, Math.hypot(...p.center));
  const lampDistance = Math.max(EPSILON_M, Math.hypot(...delta));
  if (size <= Math.min(lampDistance, observerDistance)) {
    yield p;
    return;
  }
  const axis = wide ? p.across : p.along;
  for (const sign of [-1, 1]) {
    const center = p.center.map((v, i) => v + sign * size / 4 * axis[i]);
    yield* lightTiles({ ...p, center, [wide ? 'widthM' : 'lengthM']: size / 2 }, lamp);
  }
}

export function lampIntensityWsr(powerW, upwardFraction, direction, exponent = SYNTHETIC_DOWN_EXPONENT,
  distanceM = Math.hypot(...direction)) {
  if (direction[2] >= 0) return powerW * upwardFraction / (2 * Math.PI);
  return cosinePowerIntensity(powerW * (1 - upwardFraction), exponent, -direction[2] / distanceM);
}

export function surfaceGlow(fixtures, site, altitudeDeg, azimuthDeg, surfaces, options = {}) {
  const { dim = 1, transportVersion } = options;
  if (transportVersion && !isMountedSky(transportVersion) && transportVersion !== 'surface-glow/2-field') {
    throw new Error('Unsupported surface transport version');
  }
  const observerHeightM = transportVersion ? (site.z_ground ?? 0) + (site.h_observer ?? 0) : 0;
  const sceneGeometry = options.sceneGeometry ?? (transportVersion && geometryForScene({ surfaces }, site));
  if (transportVersion && (!Number.isFinite(observerHeightM) || observerHeightM < 0 || observerHeightM >= SLAB_HEIGHT_M ||
      fixtures.some(f => {
        const height = (f.z_ground ?? 0) + f.heightM;
        return !Number.isFinite(height) || height <= 0 || height >= SLAB_HEIGHT_M;
      }))) {
    return { radianceWm2sr: null, reason: 'Field source or observer height outside the 0–8000 m slab.' };
  }
  // Preserve the historical comparison in replays. Live predictions and
  // field cones only need the mounted or surface integral.
  const includeReference = options.includeReference ?? (transportVersion !== PLANNER_SKY);
  const reference = includeReference
    ? directionalGlow(fixtures, site, altitudeDeg, azimuthDeg, options)
    : checkSkyInputs(fixtures, site, altitudeDeg, azimuthDeg, options);
  if (reference?.reason) return reference;
  const lamps = fixtures.map(fixture => {
    const f = resolvePhotometry(fixture, transportVersion);
    const position = sceneGeometry ? lampInSkyGeometry(f, site, sceneGeometry) : legacySkyPosition(f, site, f.heightM);
    return { position, powerW: emittedLumens(f, dim) / LM_PER_W_555, ufr: f.ufr, downExponent: f.downExponent };
  });
  const result = surfaceTransport(lamps, site, altitudeDeg, azimuthDeg, surfaces,
    { ...options, sceneGeometry, observerHeightM });
  return result.reason || !includeReference ? result : { ...result, referenceWm2sr: reference.radianceWm2sr };
}

// One wavelength bin. Lamp and receiver positions are relative to the observer.
// Both endpoints use the same incident power and visibility at every patch node.
export function surfaceTransport(lamps, site, altitudeDeg, azimuthDeg, surfaces, {
  sceneGeometry, transportVersion, receiver, observerHeightM = 0, opticalDepth = .05, cells = 4, subdivisions = 256
}) {
  const mounted = isMountedSky(transportVersion);
  if (!Number.isInteger(cells) || cells < 1 || cells > 128) throw new Error('Invalid surface subdivisions');
  const shared = sceneGeometry ? skyGeometry(sceneGeometry, site) : null;
  if (shared?.buildings.some(b => b.heightM === null)) return { radianceWm2sr: null, reason: 'Add a height for every building in the scene.' };
  const patches = skyPatches(surfaces, site, sceneGeometry);
  const view = directionEnu(azimuthDeg, altitudeDeg);
  const beta = opticalDepth / SLAB_HEIGHT_M;
  const current = transportVersion === PLANNER_SKY;
  if (current && (!lamps.every(l => l.position.every(Number.isFinite)) ||
      !patches.every(p => [p.widthM, p.lengthM, p.bearingDeg, ...p.center].every(Number.isFinite)))) {
    throw new Error('Invalid lamp or surface geometry.');
  }
  const phase = current ? rayleighPhase : undefined;
  // All planner rays stay at or above z = 0. Coplanar pavement can
  // terminate a ray there, but cannot block the interior of a segment.
  const walls = transportVersion && (!current || receiver) ? patches : patches.filter(p => p.kind === 'facade');
  const clear = !walls.length && !shared?.buildings.length;
  const visible = (source, d) => !blocked(source, d, walls) &&
    (!shared?.buildings.length || !intersectSegment(shared, source, source.map((v, i) => v + d[i])));
  const irradiance = receiver && receiverIrradiance(receiver, beta, visible);
  let directWm2 = 0, reflectedWm2 = 0;
  let endM = (SLAB_HEIGHT_M - observerHeightM) / view[2];
  for (const wall of walls) endM = Math.min(endM, patchDistance(wall, view));
  const buildingHit = shared && intersectRay(shared, [0, 0, 0], view);
  if (buildingHit?.observerInside) return { radianceWm2sr: null, reason: 'Observer inside building.' };
  if (buildingHit) endM = Math.min(endM, buildingHit.distanceM);
  let diffuseRay;
  const integrate = (origin, intensityAt, startM = 0, scaleM = 1) => {
    if (!beta || startM >= endM) return 0;
    const step = Math.log1p((endM-startM)/scaleM)/subdivisions;
    const value = clear ? intensityAt : (d,r) => visible(origin, d) ? intensityAt(d,r) : 0;
    if (startM === 0 && scaleM === 1) {
      diffuseRay ??= sampleSightline(view, beta, step, subdivisions, 0, 1, phase);
      return diffuseRay(origin, value);
    }
    const directRay = sampleSightline(view, beta, step, subdivisions, startM, scaleM, phase);
    return directRay(origin, value);
  };
  const offsets = surfaceOffsets(cells, transportVersion === MOUNTED_SKY || current);
  const paths = { direct: 0, ground: 0, facade: 0 };
  const byFixtureWm2sr = Array(lamps.length).fill(0);
  const fixturePaths = current ? lamps.map(() => ({ ...paths })) : null;
  const pathTotal = p => p.direct + p.ground + p.facade;
  let emittedW = 0, interceptedW = 0, reflectedW = 0;
  for (const [index, { position: lamp, powerW: power, ufr, downExponent }] of lamps.entries()) {
    if (!power) continue;
    const addPath = (kind, radiance) => {
      if (fixturePaths) fixturePaths[index][kind] += radiance;
      else {
        // Keep the original summation order for older replays.
        paths[kind] += radiance;
        byFixtureWm2sr[index] += radiance;
      }
    };
    emittedW += power;
    const previousInterceptedW = interceptedW;
    const intensity = (d, r) => lampIntensityWsr(power, ufr, d, downExponent, r);
    const up = power * ufr / (2 * Math.PI);
    if (irradiance) directWm2 += irradiance(lamp, intensity);
    if (mounted) {
      const startM = Math.max(0, lamp[2]/view[2]);
      if (up && beta && startM < endM) {
        const scaleM = Math.hypot(...view.map((v,i)=>startM*v-lamp[i]));
        if (scaleM < 1e-6) return {radianceWm2sr:null,reason:'The sightline intersects a point lamp.'};
        addPath('direct', integrate(lamp, () => up, startM, scaleM));
      }
    } else if (up) addPath('direct', integrate(lamp, d => d[2] >= 0 ? up : 0));
    for (const patch of patches) for (const p of current ? lightTiles(patch, lamp) : [patch]) {
      const area = p.widthM*p.lengthM/(cells*cells);
      for (const u of offsets) for (const v of offsets) {
        const x = u * p.widthM, y = v * p.lengthM;
        const point = p.center.map((v,k) => v + x*p.across[k] + y*p.along[k]);
        const d = offset(point,lamp), r = Math.hypot(...d);
        const incidence = -dot(d,p.normal)/r;
        if (!(incidence > 0) || !visible(lamp, d)) continue;
        const incident = incidentLight(intensity(d, r), incidence, r, area, transmission(beta, r));
        const reflected = incident * p.reflectance;
        interceptedW += incident;
        reflectedW += reflected;
        if (!reflected) continue;
        const diffuse = (ray, distance) => diffuseIntensity(reflected, dot(ray, p.normal) / distance);
        if (irradiance) reflectedWm2 += irradiance(point, diffuse);
        addPath(p.kind, integrate(point, diffuse));
      }
    }
    if (interceptedW - previousInterceptedW > power * (1 + 1e-10)) {
      return { radianceWm2sr: null, reason: 'Integrated surface interception exceeds the lamp power. Check surface size, overlap and distance from the lamp.' };
    }
  }
  // Use the same per-lamp sums for the displayed shares and their denominator.
  if (fixturePaths) for (const [i, p] of fixturePaths.entries()) {
    byFixtureWm2sr[i] = pathTotal(p);
    for (const kind of Object.keys(paths)) paths[kind] += p[kind];
  }
  const radianceWm2sr = current ? byFixtureWm2sr.reduce((a, b) => a + b, 0) : pathTotal(paths);
  return { radianceWm2sr, paths, byFixtureWm2sr,
    ...(fixturePaths && { fixturePaths }),
    ...(irradiance && { directWm2, reflectedWm2 }), budget: { emittedW, interceptedW, reflectedW }, reason: null };
}
