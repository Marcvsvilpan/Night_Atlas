import { directionEnu } from './scene-geometry.js?v=b58dcdef58a0';
import { MESSIER_TARGETS } from './messier-catalogue.js?v=b58dcdef58a0';
import { effectiveDim } from './lamp-output.js?v=b58dcdef58a0';
import { Equator, Observer, Horizon, Spherical, VectorFromSphere, RotateVector, Rotation_EQJ_EQD, SphereFromVector } from '../vendor/astronomy-engine.js?v=b58dcdef58a0';
import { screenObservation } from './observation-astronomy.js?v=b58dcdef58a0';
const rayleigh = cosine => 3 * (1 + cosine ** 2) / (16 * Math.PI);
const henyeyGreenstein = (cosine, g) => (1 - g * g) /
  (4 * Math.PI * (1 + g * g - 2 * g * cosine) ** 1.5);

export const TARGETS = {
  ...MESSIER_TARGETS,
  andromeda: { name: 'Andromeda galaxy · M31', raHours: .7123, decDeg: 41.269 },
  orion: { name: 'Orion nebula · M42', raHours: 5.5881, decDeg: -5.3911 },
  pleiades: { name: 'Pleiades · M45', raHours: 3.79, decDeg: 24.1167 },
  polaris: { name: 'Polaris', raHours: 2.5303, decDeg: 89.2641 },
  ...Object.fromEntries(['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'].map(body =>
    [body.toLowerCase(), { name: body, body, kind: 'planet' }]))
};
export function airmass(altitudeDeg) {
  if (!Number.isFinite(altitudeDeg) || altitudeDeg <= 0 || altitudeDeg > 90) return null;
  return 1 / (Math.sin(altitudeDeg * Math.PI / 180) + .50572 * (altitudeDeg + 6.07995) ** -1.6364);
}
export function validatePlanetOverride(target, values) {
  if (values === undefined) return;
  if (target.kind !== 'planet' || !values || typeof values !== 'object' || Array.isArray(values) ||
      Object.entries(values).some(([key, value]) => !Number.isFinite(value) ||
        !['raHours', 'decDeg', 'magnitude'].includes(key) ||
        (key === 'raHours' && (value < 0 || value >= 24)) ||
        (key === 'decDeg' && Math.abs(value) > 90))) {
    throw new Error('Invalid planet settings');
  }
}
export function observingGeometry(site, timestamp, target = TARGETS.andromeda) {
  validatePlanetOverride(target, site.planetOverride);
  const result = screenObservation({ ...site, timestamp });
  return { ...result, target: targetDirection(result, target) };
}

export function targetDirection(result, target) {
  const date = new Date(result.timestamp);
  const observer = new Observer(result.latitudeDeg, result.longitudeDeg, result.elevationM ?? 0);
  let raHours, decDeg;
  if (target.kind === 'planet') {
    if (!['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'].includes(target.body)) throw new Error('Unsupported planet');
    const manual = result.planetOverride;
    const eq = manual?.raHours == null || manual?.decDeg == null
      ? Equator(target.body, date, observer, true, true) : null;
    raHours = manual?.raHours ?? eq.ra;
    decDeg = manual?.decDeg ?? eq.dec;
  } else {
    if (![target.raHours, target.decDeg].every(Number.isFinite) || target.raHours < 0 || target.raHours >= 24 || Math.abs(target.decDeg) > 90) throw new Error('Invalid J2000 target coordinates');
    const eq = SphereFromVector(RotateVector(Rotation_EQJ_EQD(date), VectorFromSphere(new Spherical(target.decDeg, target.raHours * 15, 1), date)));
    raHours = eq.lon / 15;
    decDeg = eq.lat;
  }
  const hz = Horizon(date, observer, raHours, decDeg, null);
  const rad = Math.PI / 180;
  const cos = Math.sin(hz.altitude * rad) * Math.sin(result.moon.altitudeDeg * rad) + Math.cos(hz.altitude * rad) * Math.cos(result.moon.altitudeDeg * rad) * Math.cos((hz.azimuth - result.moon.azimuthDeg) * rad);
  return { ...(target.kind === 'planet' ? { raHours, decDeg } : {}),
    altitudeDeg: hz.altitude, azimuthDeg: hz.azimuth, airmass: airmass(hz.altitude), moonSeparationDeg: Math.acos(Math.max(-1, Math.min(1, cos))) / rad };
}

const rad = Math.PI / 180;
export const legacySkyPosition = (item, site, height) => [(((item.lon - site.longitudeDeg + 540) % 360) - 180) * 111195 * Math.cos(site.latitudeDeg * rad), (item.lat - site.latitudeDeg) * 111195, height];

export function directionalGlow(fixtures, site, altitudeDeg, azimuthDeg, { dim = 1, opticalDepth = .05, subdivisions = 256 } = {}) {
  if (![site.latitudeDeg, site.longitudeDeg, altitudeDeg, azimuthDeg, dim, opticalDepth].every(Number.isFinite) || Math.abs(site.latitudeDeg) > 90 || Math.abs(site.longitudeDeg) > 180 || altitudeDeg > 90 || dim < 0 || dim > 1 || opticalDepth < 0 || opticalDepth > .3 || !Number.isInteger(subdivisions) || subdivisions < 16) throw new Error('Invalid sky model inputs');
  if (altitudeDeg < 10) return { radianceWm2sr: null, reason: 'The target is below the 10° altitude limit of the sky model.' };
  const view = directionEnu(azimuthDeg, altitudeDeg);
  const beta = opticalDepth / 8000, step = Math.log1p(8000 / view[2]) / subdivisions;
  let radianceWm2sr = 0;
  const byFixtureWm2sr = Array(fixtures.length).fill(0);
  for (const [i, f] of fixtures.entries()) {
    if (![f.lon, f.lat, f.wattage, f.efficacyLmW, f.ufr].every(Number.isFinite) || f.wattage < 0 || f.efficacyLmW < 0 || f.ufr < 0 || f.ufr > 1) throw new Error('Invalid fixture inputs');
    const output = effectiveDim(f, dim);
    if (output === 0 || f.wattage * f.efficacyLmW === 0) continue;
    const intensity = f.wattage * f.efficacyLmW * f.ufr * output / (2 * Math.PI * 683);
    byFixtureWm2sr[i] = scatter(view, beta, step, subdivisions, legacySkyPosition(f, site, 0), () => intensity);
    radianceWm2sr += byFixtureWm2sr[i];
  }
  return { radianceWm2sr, byFixtureWm2sr, reason: fixtures.length ? null : 'Place lamps to estimate their contribution to sky radiance.' };
}

export function scatter(view, beta, step, subdivisions, origin, intensityAt, startM = 0, scaleM = 1) {
  let radianceWm2sr = 0;
  for (let i = 0; i < subdivisions; i++) for (const sign of [-1, 1]) {
    const u = (i + .5 + sign / (2 * Math.sqrt(3))) * step;
    const s = startM + scaleM * Math.expm1(u), ds = scaleM * Math.exp(u) * step / 2;
    const d = [s * view[0] - origin[0], s * view[1] - origin[1], s * view[2] - origin[2]], r = Math.hypot(...d);
    const intensity = intensityAt(d, r, s);
    if (!intensity) continue;
    const cosine = -(d[0] * view[0] + d[1] * view[1] + d[2] * view[2]) / r;
    const phase = .7 * rayleigh(cosine) + .3 * henyeyGreenstein(cosine, .6);
    radianceWm2sr += intensity / (r * r) * beta * phase * Math.exp(-beta * (r + s)) * ds;
  }
  return radianceWm2sr;
}

export function planningDiagnostics({ target, sun, moon }, opticalDepth) {
  const transmission = target.altitudeDeg >= 10 ? Math.exp(-opticalDepth * target.airmass) : null;
  const conditions = [
    { label: 'Sun altitude ≤ −18°', value: sun.altitudeDeg.toFixed(2) + '°', passed: sun.altitudeDeg <= -18 },
    { label: 'Transmission ≥ 0.80', value: transmission?.toFixed(3) ?? 'outside model', passed: transmission === null ? null : transmission >= .8 },
    { label: 'Moon below horizon or separation ≥ 60°', value: moon.altitudeDeg.toFixed(2) + '° altitude, ' + target.moonSeparationDeg.toFixed(2) + '° separation', passed: moon.altitudeDeg < 0 || target.moonSeparationDeg >= 60 }
  ];
  return { version: 'planning-diagnostics/1', conditions };
}

export function planningScore(geometry, opticalDepth) {
  const { target } = geometry;
  const { conditions } = planningDiagnostics(geometry, opticalDepth);
  const transmission = target.altitudeDeg >= 10 ? Math.exp(-opticalDepth * target.airmass) : null;
  const count = transmission === null ? null : conditions.filter(condition => condition.passed).length;
  const summary = target.altitudeDeg <= 0 ? 'target below horizon' : transmission === null ? 'outside transmission model' : count + ' of 3 conditions met';
  return { version: 'planning/1', count, summary, conditions };
}
