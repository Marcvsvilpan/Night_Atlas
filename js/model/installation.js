import { researchVisualLimit, validateRegionalBackground, targetVisibility, forecastVisibility } from './research-visual-limit.js?v=95b15c103252';
import { validateVisualCalibration, visualLimitingMagnitude } from './visual-limiting-magnitude.js?v=95b15c103252';
import { geometryForScene } from './scene-geometry-adapters.js?v=95b15c103252';
import { GEOMETRY_VERSION, targetObstruction, toEnu } from './scene-geometry.js?v=95b15c103252';
import { visualTargets } from './visual-targets.js?v=95b15c103252';
import { validateTelescope } from './telescope.js?v=95b15c103252';
import { facadeBlocksTarget, surfaceGlow, validateSurfaces, MOUNTED_SKY, isMountedSky,
  OBSERVER_RESOLUTION_M } from './surface-sky.js?v=95b15c103252';
import { emittedLumens } from './lamp-output.js?v=95b15c103252';
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon } from './atlas-utils.js?v=95b15c103252';
import { directionalGlow, observingGeometry, planningScore, TARGETS, validatePlanetOverride } from './observing-model.js?v=95b15c103252';
import { groundRay, resolvePhotometry, SYNTHETIC_DOWN_EXPONENT } from './ground-photometry.js?v=95b15c103252';
import { PLANNER_SKY, SLAB_HEIGHT_M, COSINE_BEAM, UNIFORM_BEAM } from './planner-physics.js?v=95b15c103252';
import { instant } from './observation-astronomy.js?v=95b15c103252';

export const lampLimits = {
  lon: [-180, 180], lat: [-85, 85], wattage: [20, 500], efficacyLmW: [1, 683],
  heightM: [3, 35], cct: [2200, 5000], ufr: [0, 0.3]
};
export function exampleScene() {
  return {
    dim: 1, kind: 'hypothetical', source: 'Illustrative positions and assumed fixture specifications.',
    unknowns: 'This example assumes lamp output and direction. It excludes measured spectra and operating schedules.',
    fixtures: [37.775, 37.7756].map((lon, i) => ({ id: 'FX-C' + (i + 1), dim: 1, enabled: true, lon, lat: 55.862,
      wattage: 120, efficacyLmW: 130, heightM: 10, cct: 4000, ufr: 0.14 })),
    surfaces: [
      { kind: 'ground', lon: 37.775, lat: 55.862, widthM: 8, lengthM: 8, bearingDeg: 0, reflectance: .2, source: 'Assumed 8 m square of diffuse pavement.' },
      { kind: 'facade', lon: 37.7751, lat: 55.862, widthM: 6, lengthM: 6, bearingDeg: 270, reflectance: .4, source: 'Assumed west-facing wall.' }
    ]
  };
}
export function exampleInstallation() {
  const { surfaces, ...baseline } = exampleScene();
  const alternative = structuredClone(baseline);
  alternative.dim = 0.5;
  return { name: 'Park-edge path', baseline, alternative, surfaces };
}
export function duplicateBaseline(installation) {
  installation.alternative = structuredClone(installation.baseline);
  installation.alternative.kind = 'hypothetical';
}
function difference(baseline, alternative) {
  const change = baseline === null || alternative === null ? null : alternative - baseline;
  return { baseline, alternative, change, percent: change === null || baseline === 0 ? null : 100 * (change / baseline) };
}
export function compareInstallation(installation, site, target, opticalDepth) {
  const current = skyVersion(installation) === PLANNER_SKY;
  const receiver = installation.baseline.fixtures[0] ?? null;
  const pair = [installation.baseline, installation.alternative].map(scene =>
    sceneResults({ ...scene, surfaces: installation.surfaces, geometry: installation.geometry }, site, target, opticalDepth, receiver));
  const ground = pair.map(r => r.groundLux), sky = pair.map(r => r.skyWm2sr);
  const paths = pair.map(r => r.pathsWm2sr), reference = pair.map(r => r.historicalDirectWm2sr), reasons = pair.map(r => r.reason);
  return { groundLux: difference(...ground), receiver: receiver ? { lon: receiver.lon, lat: receiver.lat, lamp: receiver.id } : null,
    ...(!current && { historicalDirectWm2sr: difference(...reference) }),
    pathsWm2sr: Object.fromEntries(Object.keys(paths[0]).map(k => [k, difference(paths[0][k], paths[1][k])])),
    skyWm2sr: difference(...sky), skyReasons: reasons, targetDirection: target ? { altitudeDeg: target.altitudeDeg, azimuthDeg: target.azimuthDeg } : null };
}
function groundContributions({ fixtures, dim, skyModel }, receiver, geometry) {
  if (!receiver) return [];
  const mounted = isMountedSky(skyModel);
  // Use the same ground elevations for east/north offsets as the sky rays.
  // Older saved projects used the frame height for both endpoints.
  const groundPoint = f => toEnu(f.lon, f.lat,
    skyModel === PLANNER_SKY ? f.z_ground ?? 0 : geometry.frame.originHeightM, geometry.frame);
  const anchor = mounted ? groundPoint(receiver) : null;
  const receiverHeightM = mounted ? (receiver.z_ground ?? 0) + (receiver.h_observer ?? 0) : 0;
  return fixtures.map(fixture => {
    const f = resolvePhotometry(fixture, skyModel);
    const flux = emittedLumens(f, dim);
    const downwardLm = flux * (1 - f.ufr);
    const point = mounted ? groundPoint(f) : null;
    const east = mounted ? point[0]-anchor[0] : (((f.lon - receiver.lon + 540) % 360) - 180) * metresPerDegreeLon(receiver.lat);
    const north = mounted ? point[1]-anchor[1] : (f.lat - receiver.lat) * METRES_PER_DEGREE_LAT;
    const radiusM = Math.hypot(east, north);
    const lampHeightM = (mounted ? f.z_ground ?? 0 : 0) + f.heightM;
    const separationM = lampHeightM - receiverHeightM;
    const base = { id: fixture.id, horizontalDistanceM: radiusM };
    if (radiusM === 0 && separationM === 0) return { ...base, groundLux: downwardLm ? null : 0 };
    const exponent = f.downExponent ?? SYNTHETIC_DOWN_EXPONENT;
    const ray = groundRay(radiusM, separationM, downwardLm, exponent);
    if (skyModel !== PLANNER_SKY) return { ...base, groundLux: ray.groundLux };
    return { ...base, ...ray, separationM, exponent, downwardLm, upwardLm: flux * f.ufr };
  });
}

export function plannerResults(scene, site, target, opticalDepth) {
  return sceneResults(scene, site, target, opticalDepth, undefined, { includeReference: false });
}

export function sceneResults(scene, site, target, opticalDepth, receiver = {
  lon: site.longitudeDeg, lat: site.latitudeDeg, z_ground: site.z_ground, h_observer: site.h_observer
}, { includeReference = scene.skyModel !== PLANNER_SKY } = {}) {
  const { fixtures, dim } = scene;
  const geometry = geometryForScene(scene, site);
  const surfaces = scene.geometry ? geometry.rectangles : scene.surfaces;
  const obstruction = target ? targetObstruction(geometry, site, target.altitudeDeg, target.azimuthDeg) : null;
  const mounted = isMountedSky(scene.skyModel);
  const contributions = groundContributions(scene, receiver, geometry);
  const groundLux = contributions.length && contributions.every(c => c.groundLux !== null)
    ? contributions.reduce((sum, c) => sum + c.groundLux, 0) : null;
  const options = { dim, opticalDepth, includeReference, transportVersion:scene.skyModel, sceneGeometry: scene.geometry || mounted ? geometry : undefined };
  if (obstruction?.status === 'unobstructed' && facadeBlocksTarget(surfaces, site, options.sceneGeometry, target)) {
    obstruction.status = 'building_blocked';
    obstruction.reason = 'Saved façade blocks the target.';
    obstruction.clearanceElevationDeg = null;
  }
  let glow = { reason: 'Choose a supported UTC date.' };
  if (target) {
    glow = (mounted || surfaces || scene.geometry) ? surfaceGlow(fixtures, site, target.altitudeDeg, target.azimuthDeg, surfaces ?? [], options)
      : directionalGlow(fixtures, site, target.altitudeDeg, target.azimuthDeg, options);
  }
  const skyWm2sr = glow.reason ? null : glow.radianceWm2sr;
  for (const [i, contribution] of contributions.entries()) {
    contribution.skyWm2sr = glow.reason ? null : glow.byFixtureWm2sr[i];
    contribution.skyFraction = skyWm2sr > 0 ? contribution.skyWm2sr / skyWm2sr : null;
    if (glow.fixturePaths) contribution.pathsWm2sr = glow.fixturePaths[i];
  }
  return { obstruction, skyWm2sr, groundLux, contributions, reason: glow.reason,
    pathsWm2sr: glow.paths ?? { direct: skyWm2sr, ground: glow.reason ? null : 0, facade: glow.reason ? null : 0 },
    ...(includeReference && { historicalDirectWm2sr: glow.referenceWm2sr ?? skyWm2sr }) };
}
const bounded = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
function requireValue(condition, label) {
  if (!condition) throw new Error('Invalid or missing ' + label + '.');
}
function readLamps(c, version) {
  requireValue(c && Array.isArray(c.fixtures) && bounded(c.dim, 0, 1), 'lamps or output');
  requireValue(['hypothetical', 'surveyed'].includes(c.kind) && typeof c.source === 'string' && typeof c.unknowns === 'string', 'lamp provenance');
  const ids = new Set();
  if (c.skyModel !== undefined) requireValue(isMountedSky(c.skyModel), 'sky model');
  return { ...(c.skyModel ? {skyModel:c.skyModel} : {}), dim: c.dim, kind: c.kind, source: c.source, unknowns: c.unknowns, fixtures: c.fixtures.map(f => {
    requireValue(f && typeof f.id === 'string' && f.id.trim() && !ids.has(f.id), 'unique lamp ID');
    ids.add(f.id);
    const lamp = { id: f.id, dim: 1, enabled: true };
    if (version >= 2) {
      requireValue(bounded(f.dim, 0, 1) && typeof f.enabled === 'boolean', f.id + ' output settings');
      lamp.dim = f.dim;
      lamp.enabled = f.enabled;
    }
    for (const [k, limits] of Object.entries(lampLimits)) {
      requireValue(bounded(f[k], ...limits), f.id + ' ' + k);
      lamp[k] = f[k];
    }
    if (Object.hasOwn(f, 'directReference')) {
      const {lux, radiusM, separationM} = f.directReference ?? {};
      lamp.directReference = {lux, radiusM, separationM};
      resolvePhotometry(lamp);
    }
    if (Object.hasOwn(f, 'z_ground')) {
      requireValue(Number.isFinite(f.z_ground), f.id + ' ground elevation');
      lamp.z_ground = f.z_ground;
    }
    return lamp;
  }) };
}
export function readProject(data) {
  requireValue(data?.type === 'night-atlas-installation' && [1, 2].includes(data.version), 'installation project version');
  const { installation, observing, active, measuredBackgrounds } = data;
  requireValue(['baseline', 'alternative'].includes(active) && typeof installation?.name === 'string' && installation.name.trim(), 'configuration or installation name');
  const clean = { name: installation.name };
  if (Object.hasOwn(installation, 'surfaces')) clean.surfaces = validateSurfaces(installation.surfaces);
  for (const key of ['baseline', 'alternative']) {
    const c = installation[key];
    clean[key] = readLamps(c, data.version);
  }
  if (installation.geometry) {
    clean.geometry = geometryForScene(installation, observing);
    clean.geometry.rectangles = validateSurfaces(clean.geometry.rectangles);
  }
  validateObservation(data, clean);
  return { installation: clean, observing: structuredClone(observing), active, measuredBackgrounds: structuredClone(measuredBackgrounds) };
}
function validateObservation(data, clean) {
  const { observing, measuredBackgrounds } = data;
  requireValue(observing && bounded(observing.latitudeDeg, -85, 85) && bounded(observing.longitudeDeg, -180, 180) && observing.elevationM === 0, 'observer coordinates');
  requireValue((observing.z_ground === undefined || Number.isFinite(observing.z_ground)) && (observing.h_observer === undefined || (Number.isFinite(observing.h_observer) && observing.h_observer >= 0)), 'observer heights');
  requireValue(Object.hasOwn(TARGETS, observing.target) && bounded(observing.opticalDepth, 0, 0.3) && Number.isInteger(observing.minute) && bounded(observing.minute, 0, 1440) && observing.minute % 10 === 0, 'observing settings');
  validatePlanetOverride(TARGETS[observing.target], observing.planetOverride);
  requireValue(observing.visualInstrument === undefined || ['eye', 'binoculars', 'telescope'].includes(observing.visualInstrument), 'legacy visual instrument');
  if (observing.telescope !== undefined) validateTelescope(observing.telescope);
  if (observing.visualCalibration != null) validateVisualCalibration(observing.visualCalibration);
  if (observing.regionalBackground != null) validateRegionalBackground(observing.regionalBackground);
  const noon = instant(observing.date + 'T12:00:00Z');
  instant(new Date(+noon + 86400000).toISOString());
  requireValue(measuredBackgrounds && typeof measuredBackgrounds.confirmed === 'boolean' && ['reference', 'comparison', 'referenceSkyRate', 'comparisonSkyRate', 'referenceExposureS', 'comparisonExposureS'].every(k => typeof measuredBackgrounds.inputs?.[k] === 'string'), 'measured-background fields');
  if (data.version === 2) {
    requireValue(data.utc === selectedUtc(observing), 'UTC instant matching the selected time');
    for (const [key, value] of Object.entries(settingsFor(clean))) requireValue(data.settings?.[key] === value, key);
    for (const [key, value] of Object.entries(units)) requireValue(data.units?.[key] === value, key + ' units');
    for (const key of Object.keys(models)) requireValue(typeof data.models?.[key] === 'string' && data.models[key].trim(), key + ' model version');
    if (skyVersion(clean) === PLANNER_SKY || data.models.sky === PLANNER_SKY) {
      const expected = modelsFor(clean);
      for (const key of ['sky', 'ground']) requireValue(data.models[key] === expected[key], key + ' model for this scene');
    }
  }
}
export const models = Object.freeze({ sky: 'directional-glow/1', ground: 'open-ground/1', geometry: 'Astronomy Engine 2.1.19', score: 'planning/1' });
const settings = { wavelengthNm: 555, slabHeightM: SLAB_HEIGHT_M, subdivisions: 256, quadrature: 'two-node Gauss in log(1+s)' };
const units = { lampOutput: 'lm', groundLux: 'lx', skyWm2sr: 'W m⁻² sr⁻¹', measuredBackgroundRate: 'electrons/s/pixel' };
export function selectedUtc(observing) {
  return new Date(+instant(observing.date + 'T12:00:00Z') + observing.minute * 60000).toISOString();
}
export function replay(state) {
  const site = state.observing;
  const geometry = observingGeometry(site, selectedUtc(site), TARGETS[site.target]);
  return { ...compareInstallation(state.installation, site, geometry.target, site.opticalDepth), geometry,
    score: planningScore(geometry, site.opticalDepth) };
}
export function exportProject(state) {
  const project = { ...structuredClone(state), type: 'night-atlas-installation', version: 2,
    utc: selectedUtc(state.observing), models: modelsFor(state.installation), settings: settingsFor(state.installation), units: { ...units },
    methods: 'docs/methods/OBSERVING-MAP.md' };
  project.results = replay(readProject(project));
  return project;
}

function skyVersion(installation) {
  const { baseline, alternative } = installation;
  if (baseline?.skyModel === PLANNER_SKY || alternative?.skyModel === PLANNER_SKY) {
    requireValue(baseline?.skyModel === alternative?.skyModel, 'matching physics in both configurations');
    return PLANNER_SKY;
  }
  return installation.skyModel ?? (installation.surfaces || installation.geometry ? 'surface-glow/1' : models.sky);
}

export function modelsFor(installation) {
  const calibrated = [installation.baseline,installation.alternative,installation]
    .some(scene=>scene?.fixtures?.some(f=>f.directReference));
  const sky = skyVersion(installation);
  const ground = sky === PLANNER_SKY ? 'direct-ground/3' :
    calibrated ? 'direct-reference/1' : isMountedSky(sky) ? 'open-ground/2-enu' : models.ground;
  return { ...models, sky, ground, ...(installation.geometry ? { sceneGeometry: GEOMETRY_VERSION } : {}) };
}

function settingsFor(installation) {
  const sky = skyVersion(installation);
  if ([MOUNTED_SKY, PLANNER_SKY].includes(sky)) return { ...settings, surfaceCellsPerSide: 4,
    quadrature: 'two-node Gauss on paired surface cells and in shifted log distance',
    ...(sky === PLANNER_SKY && {
      phase: 'Rayleigh', nominalExponent: COSINE_BEAM, calibratedExponent: UNIFORM_BEAM,
      surfaceRefinement: 'split at lamp height and bisect near the lamp or observer',
      observerResolutionM: OBSERVER_RESOLUTION_M
    }) };
  if (isMountedSky(sky)) return { ...settings, surfaceCellsPerSide:4,
    quadrature:'two-node Gauss, shifted log distance for direct light' };
  return installation.surfaces || installation.geometry ? { ...settings, surfaceCellsPerSide: 4 } : { ...settings };
}

export function readScene(data) {
  if (data?.type === 'night-atlas-installation') {
    const { installation, observing, active, measuredBackgrounds } = readProject(data);
    const scene = installation[active];
    if (installation.surfaces) scene.surfaces = installation.surfaces;
    if (installation.geometry) scene.geometry = installation.geometry;
    return { scene, observing, measuredBackgrounds };
  }
  requireValue(data?.type === 'night-atlas-scene' && data.version === 2, 'scene version');
  const scene = readLamps(data.scene, data.version);
  if (Object.hasOwn(data.scene, 'surfaces')) scene.surfaces = validateSurfaces(data.scene.surfaces);
  if (data.scene.geometry) {
    scene.geometry = geometryForScene(data.scene, data.observing);
    scene.geometry.rectangles = validateSurfaces(scene.geometry.rectangles);
    if (scene.surfaces && JSON.stringify(scene.surfaces) !== JSON.stringify(scene.geometry.rectangles)) throw new Error('Conflicting legacy and shared rectangles.');
  }
  validateObservation(data, scene);
  return { scene, observing: structuredClone(data.observing), measuredBackgrounds: structuredClone(data.measuredBackgrounds) };
}
export function replayScene({ scene, observing }) {
  const geometry = observingGeometry(observing, selectedUtc(observing), TARGETS[observing.target]);
  const result = sceneResults(scene, observing, geometry.target, observing.opticalDepth);
  const output = { ...result, geometry, score: planningScore(geometry, observing.opticalDepth) };
  if (observing.visualCalibration) output.visualLimit = visualLimitingMagnitude(observing.visualCalibration, { altitudeDeg: geometry.target.altitudeDeg, sunAltitudeDeg: geometry.sun.altitudeDeg, opticalDepth: observing.opticalDepth, obstruction: result.obstruction, equipment: JSON.stringify([observing.visualInstrument ?? 'eye', observing.visualInstrument === 'telescope' ? observing.telescope : null]) });
  output.forecast = forecastVisibility({ geometry, observing, lampResult: result, target: TARGETS[observing.target] });
  // New exports report the same single forecast shown in the planner.
  if (scene.skyModel === PLANNER_SKY) return output;
  output.researchVisualLimit = researchVisualLimit({ geometry, observing, lampResult: result });
  output.targetVisibility = targetVisibility({ targetId: observing.target, target: TARGETS[observing.target], geometry, lampResult: result, limit: output.researchVisualLimit });
  return output;
}
export function exportScene(state) {
  const project = { ...structuredClone(state), type: 'night-atlas-scene', version: 2,
    utc: selectedUtc(state.observing), models: modelsFor(state.scene), settings: settingsFor(state.scene), units: { ...units },
    methods: 'docs/methods/OBSERVING-MAP.md' };
  project.results = replayScene(readScene(project));
  return project;
}
