import { cosinePowerIntensity, resolvePhotometry, SYNTHETIC_DOWN_EXPONENT } from './ground-photometry.js';
import { validateGeometry, observerPosition, toEnu, intersectRay } from './scene-geometry.js';
import { surfaceGlow, validateSurfaces } from './surface-sky.js';
import { receiverBinIlluminance } from './observer-illuminance.js';
import { effectiveDim } from './lamp-output.js';
import { validateBand, lampBinPower, surfaceBinReflectance, integratePassband } from './transport-spectrum.js';
export const TRANSPORT_VERSION = 'building-light-transport/1';
const norm = a => Math.hypot(...a);
const sub = (a, b) => a.map((v, i) => v - b[i]);
export function lampIntensityWsr(powerW, upwardFraction, direction, exponent = SYNTHETIC_DOWN_EXPONENT) {
  return direction[2] >= 0 ? powerW * upwardFraction / (2 * Math.PI) : powerW * cosinePowerIntensity(1 - upwardFraction, exponent, -direction[2] / norm(direction));
}
function prepare(input) {
  const geometry = validateGeometry(input.geometry), band = validateBand(input.band);
  validateSurfaces(geometry.rectangles);
  const origin = observerPosition(geometry, input.observing);
  const receiver = input.receiver;
  if (!receiver || ![receiver.positionM, receiver.normal].every(a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)) || !norm(receiver.normal)) throw new Error('Explicit receiver position and normal required');
  if (![input.altitudeDeg, input.azimuthDeg, input.dim ?? 1].every(Number.isFinite) || input.altitudeDeg > 90 || (input.dim ?? 1) < 0 || (input.dim ?? 1) > 1 || !Array.isArray(input.fixtures)) throw new Error('Invalid scene');
  const lamps = input.fixtures.map(fixture => {
    const f = resolvePhotometry(fixture);
    if (![f.lon, f.lat, f.heightM, f.wattage, f.efficacyLmW, f.ufr, f.dim ?? 1, f.z_ground ?? 0].every(Number.isFinite) || Math.abs(f.lon) > 180 || Math.abs(f.lat) > 85 || f.heightM <= 0 || f.wattage < 0 || f.efficacyLmW < 0 || f.ufr < 0 || f.ufr > 1 || (f.dim ?? 1) < 0 || (f.dim ?? 1) > 1) throw new Error('Invalid lamp');
    const position = toEnu(f.lon, f.lat, f.z_ground ?? 0, geometry.frame);
    position[2] = (f.z_ground ?? 0) - geometry.frame.originHeightM + f.heightM;
    return { ...f, position, power: lampBinPower(f.wattage * f.efficacyLmW * effectiveDim(f, input.dim ?? 1), f.spectrum, band) };
  });
  return { geometry, band, origin, receiver, lamps };
}
export function buildingLightTransport(input, { cells = 8, subdivisions = 256 } = {}) {
  const { geometry, band, origin, receiver, lamps } = prepare(input);
  if (!Number.isInteger(cells) || cells < 1 || cells > 128 || !Number.isInteger(subdivisions) || subdivisions < 16 || subdivisions > 16384) throw new Error('Invalid quadrature settings');
  const base = { version: TRANSPORT_VERSION, geometryVersion: geometry.version, band,
    units: { radiance: 'W m^-2 sr^-1', illuminance: 'lx', power: 'W' }, numerical: { cells, subdivisions, deterministic: true },
    provenance: { scene: structuredClone(input), empiricalAccuracy: 'unassessed' },
    uncertainty: { inputSensitivity: null, calibratedPredictionInterval: null } };
  const fail = (status, reason) => ({ ...base, status, reason, radianceWm2sr: null, observerLux: null });
  if (!lamps.length) return fail('missing_component', 'No configured lamps');
  if (geometry.buildings.some(b => b.heightM === null)) return fail('unsupported_geometry', 'Add a height for every building in the scene');
  if (input.altitudeDeg < 10) return fail('unsupported_sightline', 'Elevation below 10 degrees');
  if (origin[2] !== 0) return fail('unsupported_observer_height', 'Legacy sky slab requires observing z=0; lux receiver height is independent');
  for (const position of [origin, receiver.positionM, ...lamps.filter(l => l.power.some(p => p > 0)).map(l => l.position)]) {
    if (intersectRay(geometry, position, [0, 0, 1])?.observerInside) return fail('unsupported_geometry', 'Source or receiver inside building');
  }
  for (const lamp of lamps.filter(l => l.power.some(p => p > 0))) {
    const distanceM = Math.hypot(lamp.position[0] - origin[0], lamp.position[1] - origin[1]);
    if (distanceM < 100) return fail('unsupported_near_source', 'Horizontal source distance below 100 m; near-field quadrature not certified');
    if (distanceM > 30000 || lamp.position[2] < 0 || lamp.position[2] >= 8000) return fail('unsupported_source', 'Source outside distance/height domain');
    if (norm(sub(lamp.position, receiver.positionM)) < 1) return fail('unsupported_receiver', 'Point-lamp receiver separation below 1 m');
  }
  const bins = [];
  for (let k = 0; k < band.wavelengthsNm.length; k++) {
    const fixtures = lamps.map(l => ({ ...l, wattage: l.power[k] * 683, efficacyLmW: 1, dim: 1, enabled: true }));
    const surfaces = geometry.rectangles.map(p => ({ ...p, reflectance: surfaceBinReflectance(p, band)[k] }));
    const glow = surfaceGlow(fixtures, input.observing, input.altitudeDeg, input.azimuthDeg, surfaces,
      { dim: 1, opticalDepth: band.opticalDepth[k], cells, subdivisions, sceneGeometry: geometry });
    if (glow.reason) return fail('unresolved_quadrature', glow.reason);
    const { directLux, reflectedLux } = receiverBinIlluminance(geometry,
      lamps.map(l => ({ ...l, powerW: l.power[k] })), surfaces, receiver,
      band.opticalDepth[k] / 8000, band.photopic[k], cells, lampIntensityWsr);
    bins.push({ wavelengthNm: band.wavelengthsNm[k], directWm2sr: glow.paths.direct * band.singleScatteringAlbedo[k],
      reflectedWm2sr: (glow.paths.ground + glow.paths.facade) * band.singleScatteringAlbedo[k], directLux, reflectedLux,
      budget: { ...glow.budget, absorbedSurfaceW: glow.budget.interceptedW - glow.budget.reflectedW,
        uninterceptedOrPathAbsorbedW: glow.budget.emittedW - glow.budget.interceptedW } });
  }
  const directWm2sr = integratePassband(bins.map(b => b.directWm2sr), band), reflectedWm2sr = integratePassband(bins.map(b => b.reflectedWm2sr), band);
  const directLux = bins.reduce((s, b) => s + b.directLux, 0), reflectedLux = bins.reduce((s, b) => s + b.reflectedLux, 0);
  return { ...base, status: 'supported', reason: null, bins, components: { directWm2sr, reflectedWm2sr, directLux, reflectedLux },
    radianceWm2sr: directWm2sr + reflectedWm2sr, observerLux: directLux + reflectedLux, illuminanceScope: 'direct_plus_one_diffuse_bounce' };
}
export function exportTransportScene(input) {
  prepare(input);
  return JSON.stringify({ format: 'night-atlas-transport', version: 1, input });
}
export function readTransportScene(json) {
  const record = JSON.parse(json);
  if (record.format !== 'night-atlas-transport' || record.version !== 1) throw new Error('Unsupported transport envelope');
  prepare(record.input);
  return record.input;
}
