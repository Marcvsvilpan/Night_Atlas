import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { compareInstallation, modelsFor, readProject, replay } from '../../js/model/installation.js';
import { instant } from '../../js/model/observation-astronomy.js';
import { surfaceGlow } from '../../js/model/surface-sky.js';
import { contrastWeights, contrastUncertainty, summarizeSessions } from '../../js/model/field-statistics.js';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
function requireMatch(condition, message) {
  if (!condition) throw new Error(message);
}
const documented = value => typeof value === 'string' && value.trim().length > 0;
const positive = value => Number.isFinite(value) && value > 0;

// Equal-solid-angle midpoint bins within a circular, uniform-response cone.
function coneMean(state, pointing, diameterDeg, name, protocol) {
  const { rings = 4, sectors = 16, cells = 4, subdivisions = 256 } = protocol.numerical ?? {};
  requireMatch([rings, sectors, cells, subdivisions].every(Number.isInteger) && rings >= 1 && rings <= 32 && sectors >= 4 && sectors <= 128 && cells >= 1 && cells <= 128 && subdivisions >= 16 && subdivisions <= 16384, 'Invalid field quadrature settings');
  const rad = Math.PI / 180;
  const el = pointing.altitudeDeg * rad, az = pointing.azimuthDeg * rad;
  const cap = 2 * Math.sin(diameterDeg * rad / 4) ** 2;
  let total = 0, direct = 0;
  for (let ring = 0; ring < rings; ring++) {
    const mu = 1 - cap * (ring + .5) / rings, transverse = Math.sqrt(1 - mu ** 2);
    for (let sector = 0; sector < sectors; sector++) {
      const phi = 2 * Math.PI * (sector + .5) / sectors;
      const along = mu * Math.cos(el) - transverse * Math.cos(phi) * Math.sin(el);
      const side = transverse * Math.sin(phi);
      const altitudeDeg = Math.asin(Math.min(1, Math.max(-1, mu * Math.sin(el) + transverse * Math.cos(phi) * Math.cos(el)))) / rad;
      const azimuthDeg = (az + Math.atan2(side, along)) / rad;
      if (protocol.protocolVersion === 'field-comparison/2') {
        const installation = state.installation, scene = installation[name];
        const result = surfaceGlow(scene.fixtures, state.observing, altitudeDeg, azimuthDeg,
          installation.geometry?.rectangles ?? installation.surfaces ?? [],
          { dim: scene.dim, opticalDepth: state.observing.opticalDepth, cells, subdivisions,
            sceneGeometry: installation.geometry, transportVersion: 'surface-glow/2-field' });
        requireMatch(!result.reason && Number.isFinite(result.radianceWm2sr), result.reason ?? 'Nonfinite field prediction');
        total += result.radianceWm2sr;
        direct += result.paths.direct;
      } else {
        const result = compareInstallation(state.installation, state.observing, { altitudeDeg, azimuthDeg }, state.observing.opticalDepth);
        requireMatch(result.skyWm2sr[name] !== null, result.skyReasons[name === 'baseline' ? 0 : 1]);
        total += result.skyWm2sr[name];
        direct += result.pathsWm2sr.direct[name];
      }
    }
  }
  return { total: total / (rings * sectors), direct: direct / (rings * sectors) };
}
function predict(name, exposure, state, target, freezing, protocol) {
  const e = exposure;
  requireMatch(e?.state === name && documented(e.stateLog), 'Missing matching lighting state and operating log');
  requireMatch(e.quantity === 'line-integrated radiance' && e.units === 'W m⁻² sr⁻¹', 'Requires line-integrated directional radiance in W m⁻² sr⁻¹');
  requireMatch(e.sourceSpectrum === '555 nm line' && documented(e.spectrumEvidence), '555 nm source spectrum requires independent documentation');
  requireMatch(e.spectralResponse === 'calibrated 555 nm line' && documented(e.calibration) && documented(e.instrument), 'Requires calibrated instrument response to the 555 nm line');
  requireMatch(e.angularResponse === 'uniform circular' && positive(e.fovDiameterDeg) && e.fovDiameterDeg <= 180, 'Requires a calibrated uniform circular field of view');
  const fieldV2 = protocol.protocolVersion === 'field-comparison/2';
  requireMatch(e.tracking === 'fixed horizontal' && Number.isFinite(e.altitudeDeg) && e.altitudeDeg <= 90 && Number.isFinite(e.azimuthDeg) && e.azimuthDeg >= 0 && e.azimuthDeg < 360, 'Invalid fixed horizontal pointing');
  if (!fieldV2) requireMatch(Math.abs(e.altitudeDeg - target.altitudeDeg) < 1e-6 && Math.abs(((e.azimuthDeg - target.azimuthDeg + 540) % 360) - 180) < 1e-6, 'Fixed pointing must match the scenario sightline within 1e-6 degree');
  requireMatch(e.altitudeDeg - e.fovDiameterDeg / 2 >= 10, 'Part of the field lies below the 10° model limit');
  requireMatch(e.latitudeDeg === state.observing.latitudeDeg && e.longitudeDeg === state.observing.longitudeDeg && e.elevationM === state.observing.elevationM, 'Observer site differs from scenario');
  if (fieldV2) requireMatch(e.z_ground === (state.observing.z_ground ?? 0) && e.h_observer === (state.observing.h_observer ?? 0), 'Explicit instrument height must match the scenario');
  requireMatch(e.opticalDepth === state.observing.opticalDepth && e.steadyDuringExposure === true, 'Requires steady lamp state, fixed pointing and matching clear-air optical depth throughout exposure');
  const duration = (+instant(e.endUtc) - +instant(e.startUtc)) / 1000;
  requireMatch(positive(duration) && duration === e.exposureS, 'Exposure interval must match exposure seconds');
  requireMatch(documented(e.responseEvidence), 'Missing instrument response evidence');
  if (freezing) return coneMean(state, fieldV2 ? e : target, e.fovDiameterDeg, name, protocol);
  requireMatch(documented(e.rawRef) && documented(e.calibratedRef) && documented(e.responseEvidence), 'Missing observation or instrument response reference');
  requireMatch(Number.isFinite(e.radiance) && positive(e.standardUncertainty), 'Invalid radiance or standard uncertainty');
  return coneMean(state, fieldV2 ? e : target, e.fovDiameterDeg, name, protocol);
}
function compare(file, freezing) {
  const input = read(file);
  const bytes = readFileSync(resolve(dirname(file), input.scenario));
  const scenarioSha256 = createHash('sha256').update(bytes).digest('hex');
  requireMatch(input.scenarioSha256 === scenarioSha256, 'Scenario SHA-256 differs from the frozen session record');
  const project = JSON.parse(bytes);
  if (input.protocolVersion === 'field-comparison/2' && project.installation?.geometry && project.installation.surfaces) {
    requireMatch(JSON.stringify(project.installation.surfaces) === JSON.stringify(project.installation.geometry.rectangles), 'Conflicting legacy and shared rectangles');
  }
  const models = modelsFor(project.installation);
  requireMatch(input.scenarioVersion === project.version && input.skyModel === models.sky, 'Session scenario or prediction model version differs');
  const state = readProject(project), target = replay(state).targetDirection;
  requireMatch(['synthetic','field'].includes(input.dataKind) && Array.isArray(input.sessions), 'Declare data kind and sessions');
  requireMatch(input.protocolVersion === undefined || input.protocolVersion === 'field-comparison/2', 'Unsupported field protocol version');
  if (input.dataKind === 'field') {
    requireMatch(input.protocolVersion === 'field-comparison/2', 'Field data require field-comparison/2 and a new prediction freeze');
    requireMatch(documented(input.protocolRecord) && documented(input.uncertaintyRecord), 'Reference the pilot-frozen protocol and uncertainty budget');
  }
  const frozenRows = [];
  const ids = new Set(), pairs = [], excluded = [];
  if (!freezing && input.frozenPredictions) {
    const declared = input.sessions.flatMap(s => s.pairs.map(p => JSON.stringify([s.id, p.id]))).sort();
    const frozenIds = input.frozenPredictions.map(p => JSON.stringify([p.session, p.pair])).sort();
    requireMatch(new Set(frozenIds).size === frozenIds.length && frozenIds.every(id => declared.includes(id)), 'Frozen observation inventory was removed or duplicated');
  }
  for (const session of input.sessions) {
    const { id, role } = session;
    requireMatch(documented(id) && !ids.has(id) && ['pilot','tuning','evaluation'].includes(role), 'Unique session IDs and explicit pilot/tuning/evaluation roles required');
    ids.add(id);
    const pairIds = new Set();
    for (const pair of session.pairs) {
      try {
        requireMatch(documented(pair.id) && !pairIds.has(pair.id), 'Duplicate or missing pair ID');
        pairIds.add(pair.id);
        requireMatch(pair.backgroundStable === true, 'Paired background stability unconfirmed');
        requireMatch(!pair.exposures || (!pair.baseline && !pair.alternative), 'Use exposures or baseline/alternative, not both');
        const exposures = pair.exposures ?? [pair.baseline, pair.alternative];
        requireMatch(Array.isArray(exposures) && exposures.every(e => ['baseline','alternative'].includes(e?.state)), 'Missing lighting exposures');
        const weights = contrastWeights(exposures);
        const b = exposures.find(e => e.state === 'baseline'), a = exposures.find(e => e.state === 'alternative');
        if (input.dataKind === 'field') {
          requireMatch(Array.isArray(state.installation.geometry?.rectangles ?? state.installation.surfaces), 'Declare surveyed surfaces or an explicit empty list');
          requireMatch(exposures.every(e => documented(e.surfaceConditions) && documented(e.atmosphereConditions)), 'Document surface and atmospheric conditions for each exposure');
          requireMatch(documented(pair.backgroundEvidence) && documented(pair.eligibilityRecord), 'Document background diagnostics and frozen eligibility assessment');
        }
        requireMatch(['fovDiameterDeg','instrument','calibration','responseEvidence','altitudeDeg','azimuthDeg'].every(key => exposures.every(e => b[key] === e[key])), 'Instrument response, calibration or angular field differs between exposures');
        const chronological = [...exposures].sort((a,b) => +instant(a.startUtc) - +instant(b.startUtc));
        requireMatch(chronological.every((e,i) => !i || +instant(chronological[i-1].endUtc) <= +instant(e.startUtc)), 'Lighting-state exposure intervals overlap');
        const predictions = exposures.map(e => predict(e.state, e, state, target, freezing, input));
        const weighted = (values, positive) => values.reduce((s, v, i) => s + (positive === undefined ? weights[i] : positive ? Math.max(0, weights[i]) : Math.max(0, -weights[i])) * v, 0);
        const baseline = Object.fromEntries(['total','direct'].map(k => [k, weighted(predictions.map(p => p[k]), false)]));
        const alternative = Object.fromEntries(['total','direct'].map(k => [k, weighted(predictions.map(p => p[k]), true)]));
        const metadata = exposures.map(({ radiance, standardUncertainty, rawRef, calibratedRef, ...rest }) => rest);
        const forecast = { session: id, pair: pair.id, scenarioSha256, model: models.sky, baseline, alternative, fovDiameterDeg: b.fovDiameterDeg,
          instrument: b.instrument, calibration: b.calibration, responseEvidence: b.responseEvidence,
          role, weights, metadata, protocolVersion: input.protocolVersion ?? 'legacy',
          predictionVersion: input.protocolVersion ? 'surface-glow/2-field' : models.sky,
          numerical: input.numerical ?? { rings: 4, sectors: 16, cells: 4, subdivisions: 256 },
          protocolRecord: input.protocolRecord ?? null, uncertaintyRecord: input.uncertaintyRecord ?? null };
        forecast.backgroundEvidence = pair.backgroundEvidence ?? null;
        forecast.eligibilityRecord = pair.eligibilityRecord ?? null;
        if (freezing) { frozenRows.push(forecast); continue; }
        if (input.dataKind === 'field' || input.frozenPredictions) {
          const frozen = input.frozenPredictions?.find(row => row.session === id && row.pair === pair.id);
          requireMatch(frozen && Object.keys(forecast).every(k => JSON.stringify(forecast[k]) === JSON.stringify(frozen[k])), 'Frozen predictions or instrument settings differ');
        }
        const correlations = pair.errorCorrelations ?? (exposures.length === 2 ? [[1, pair.errorCorrelation], [pair.errorCorrelation, 1]] : null);
        const predicted = alternative.total - baseline.total, directOnly = alternative.direct - baseline.direct, measured = weighted(exposures.map(e => e.radiance));
        const standardUncertainty = contrastUncertainty(weights, exposures.map(e => e.standardUncertainty), correlations);
        pairs.push({ session: id, role, pair: pair.id, predicted, directOnly, measured, directResidual: directOnly - measured, residual: predicted - measured, standardUncertainty,
          reflectionImprovement: Math.abs(directOnly - measured) - Math.abs(predicted - measured), weights, conditions: { baseline: b, alternative: a }, exposures });
      } catch (error) { excluded.push({ session: id, pair: pair.id, reason: error.message }); }
    }
  }
  if (freezing) return { ...input, frozenPredictions: frozenRows, excluded };
  const statistics = {}, directStatistics = {}, sessionStatistics = {};
  for (const role of ['pilot','tuning','evaluation']) {
    const rows = pairs.filter(row => row.role === role);
    const mean = (absolute, key = 'residual') => rows.length ? rows.reduce((sum, row) => sum + (absolute ? Math.abs(row[key]) : row[key]), 0) / rows.length : null;
    statistics[role] = { pairs: rows.length, sessions: new Set(rows.map(row => row.session)).size, bias: mean(false), meanAbsoluteError: mean(true) };
    directStatistics[role] = { independentSiteCount: rows.length ? 1 : 0, sessions: statistics[role].sessions,
      bias: mean(false, 'directResidual'), meanAbsoluteError: mean(true, 'directResidual'),
      reductionInMaeWithReflections: rows.length ? mean(true, 'directResidual') - mean(true) : null };
    sessionStatistics[role] = summarizeSessions(rows);
  }
  return { dataKind: input.dataKind, scenario: input.scenario, scenarioSha256, installation: state.installation, observing: state.observing, schemaVersion: project.version, storedModels: project.models, models,
    analysisVersion: 'field-comparison/2', predictionVersion: input.protocolVersion ? 'surface-glow/2-field' : models.sky,
    units: 'W m⁻² sr⁻¹', statisticsWeighting: 'equal pairs (legacy descriptive summary)',
    statistics, directStatistics, sessionStatistics, pairs, excluded };
}
try { console.log(JSON.stringify(compare(process.argv[2], process.argv[3] === '--freeze'), null, 2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
