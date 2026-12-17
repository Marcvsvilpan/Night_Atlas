import { Illumination } from '../vendor/astronomy-engine.js';
import { MESSIER_TARGETS } from './messier-catalogue.js';
import { airmass } from './observing-model.js';
import { telescopeOptics } from './telescope.js';
import { visualTargets } from './visual-targets.js';
export const RESEARCH_LIMIT_VERSION = 'research-visual-limit/5';
export const VISUAL_ASSUMPTIONS = Object.freeze({ darkSkyMagArcsec2: 21.7, nakedEyeZenithMagnitude: 6.5, pupilMm: 7, throughput: 1, unmodeledRegionalRadianceWm2sr: 0, backgroundExponent: .5, empiricalError: null });
export function validateRegionalBackground(value) {
  if (value == null) return value;
  if (!Number.isFinite(value.radianceWm2sr) || value.radianceWm2sr < 0 || value.units !== 'W m⁻² sr⁻¹' || (value.wavelengthNm !== undefined && value.wavelengthNm !== 555) || (value.source !== undefined && typeof value.source !== 'string') || value.includesLocalSources !== false) throw new Error('Regional background must be non-negative 555 nm radiance and exclude local lamps.');
  return value;
}
// Explicit hypothetical model, not a measured site assessment or calibrated vision law.
export function researchVisualLimit(inputs) {
  return stellarLimit(inputs, true);
}

function stellarLimit({ geometry, observing, lampResult }, requireMoonlessNight) {
  const base = { modelVersion: RESEARCH_LIMIT_VERSION, units: 'V mag', magnitude: null, assumptions: { ...VISUAL_ASSUMPTIONS }, status: 'unavailable' };
  const unavailable = reason => ({ ...base, reason });
  if (!geometry || !observing) return unavailable('Select an observing site.');
  const instrument = observing.visualInstrument ?? 'eye';
  if (lampResult?.obstruction?.status !== 'unobstructed') return unavailable('An unobstructed sightline is required.');
  if (!(geometry.target.altitudeDeg >= 10)) return unavailable('Select a target at least 10° above the horizon.');
  if (requireMoonlessNight && !(geometry.sun.altitudeDeg <= -18)) return unavailable('Select a time during astronomical night.');
  if (requireMoonlessNight && !(geometry.moon.altitudeDeg < 0)) return unavailable('The model excludes moonlight; select a time when the Moon is below the horizon.');
  const regional = observing.regionalBackground;
  try { validateRegionalBackground(regional); } catch (error) { return unavailable(error.message); }
  const hasLampRadiance = Number.isFinite(lampResult?.skyWm2sr) && lampResult.skyWm2sr >= 0;
  if (!hasLampRadiance && regional == null) return unavailable(lampResult?.reason || 'Lamp radiance or documented regional background is required.');
  const tau = observing.opticalDepth;
  if (!Number.isFinite(tau) || tau < 0 || tau > .3) return unavailable('Unsupported atmosphere.');
  let effectiveApertureMm = 7;
  let magnification = 1;
  if (instrument === 'binoculars') {
    effectiveApertureMm = 50;
    magnification = 10;
  } else if (instrument === 'telescope') {
    try {
      magnification = telescopeOptics(observing.telescope).magnification;
      effectiveApertureMm = Math.min(observing.telescope.apertureMm, 7 * magnification);
    } catch (error) { return unavailable(error.message); }
  } else if (instrument !== 'eye') return unavailable('Unsupported observing equipment.');
  const gain = 5 * Math.log10(effectiveApertureMm / 7);
  base.assumptions = { ...base.assumptions, instrument, effectiveApertureMm, magnification,
    equipmentModel: 'Ideal collecting-area gain; no binocular summation or magnification contrast benefit.' };
  const backgroundCdm2 = 108000 * 10 ** (-.4 * 21.7);
  const regionalRadianceWm2sr = regional?.radianceWm2sr ?? 0;
  const lampRadianceWm2sr = hasLampRadiance ? lampResult.skyWm2sr : 0;
  const ratio = 1 + 683 * (lampRadianceWm2sr + regionalRadianceWm2sr) / backgroundCdm2;
  const extinctionMag = 2.5 * Math.LOG10E * tau * (airmass(geometry.target.altitudeDeg) - airmass(90));
  const skyPenaltyMag = 2.5 * Math.log10(ratio);
  const magnitude = 6.5 + gain - skyPenaltyMag / 2 - extinctionMag;
  return { ...base, status: 'hypothetical', magnitude, wavelengthNm: 555, lampRadianceWm2sr, regionalRadianceWm2sr, modeledSkyMagArcsec2: 21.7 - skyPenaltyMag, extinctionMag, equipmentGainMag: gain };
}

// A magnitude comparison is a hypothetical point-source criterion, not a
// calibrated detection probability. Extended objects require another criterion.
export function targetVisibility({ targetId, target, geometry, lampResult, limit }) {
  const base = { modelVersion: 'target-visibility/1', status: 'unavailable', label: 'Visibility unavailable',
    magnitudeV: null, marginMag: null, criterionMarginMag: .5, meanSurfaceBrightnessMagArcsec2: null,
    empiricalAccuracy: 'unassessed' };
  const finish = (status, label, reason, extra = {}) => ({ ...base, ...extra, status, label, reason });
  if (geometry?.target?.altitudeDeg <= 0 || lampResult?.obstruction?.status === 'below_horizon') return finish('blocked', 'Not visible · below horizon', 'The target is at or below the geometric horizon.');
  if (lampResult?.obstruction?.status === 'building_blocked') return finish('blocked', 'Not visible · obstructed', 'The saved scene geometry obstructs the target sightline.');
  const magnitudeV = target?.kind === 'messier' ? target.magnitudeV : visualTargets[targetId]?.magnitude;
  if (!Number.isFinite(magnitudeV)) return finish('unavailable', 'Visibility unavailable', 'No compatible catalogue V magnitude is available.');
  const axes = target?.axesArcmin ?? visualTargets[targetId]?.axes;
  const meanSurfaceBrightnessMagArcsec2 = axes?.length === 2 && axes.every(v => Number.isFinite(v) && v > 0)
    ? magnitudeV + 2.5 * Math.log10(900 * Math.PI * axes[0] * axes[1]) : null;
  const photometry = { magnitudeV, meanSurfaceBrightnessMagArcsec2 };
  if (!Number.isFinite(limit?.magnitude)) return finish('unavailable', 'Visibility unavailable', limit?.reason ?? 'A supported sky-background estimate is required.', photometry);
  const marginMag = limit.magnitude - magnitudeV;
  const extra = { ...photometry, marginMag, limitingMagnitude: limit.magnitude, predictionModelVersion: limit.modelVersion };
  const comparison = 'Catalogue V ' + magnitudeV.toFixed(2) + ' versus modeled stellar limit ' + limit.magnitude.toFixed(2) + '. ';
  // Only Polaris is represented here by an individual stellar magnitude.
  if (targetId !== 'polaris') return finish('uncertain', 'Visibility uncertain · extended object', comparison +
    'Integrated object magnitude does not establish visual detection. Assessment requires an extended-object model of angular size, brightness profile and visual contrast.', extra);
  if (marginMag > .5) return finish('visible', 'Visible in model', comparison + 'Brighter than the limit by ' + marginMag.toFixed(2) + ' mag. This is a hypothetical stellar estimate.', extra);
  if (marginMag < -.5) return finish('too-faint', 'Too faint in model', comparison + 'Fainter than the limit by ' + (-marginMag).toFixed(2) + ' mag. This is a hypothetical stellar estimate.', extra);
  return finish('borderline', 'Borderline in model', comparison + 'The difference falls within the provisional 0.5-mag decision margin, which does not represent measured uncertainty.', extra);
}


// Planning heuristics, separate from the moonless research classification.
// Apparent visual magnitudes for planning only, from https://messier.lamost.org/seds/seds.org/messier/en/dataMag.html
const supplementaryMagnitudes = { m22: 5.1, m35: 5.3, m62: 6.5, m69: 7.6, m70: 7.9, m71: 8.2, m107: 7.9 };
// The planner and picker must agree, including for saved target aliases.
// Keep the original OpenNGC fields intact for scientific replay.
export function planningPhotometry(id, target, timestamp) {
  if (target.kind === 'planet') {
    const magnitude = timestamp ? Illumination(target.body, new Date(timestamp)).mag : null;
    return { magnitude, source: 'Astronomy Engine' };
  }
  const alias = { andromeda: 'm31', orion: 'm42', pleiades: 'm45' };
  const entry = MESSIER_TARGETS[alias[id] ?? id];
  if (entry) {
    if (Number.isFinite(entry.magnitudeV)) return { magnitude: entry.magnitudeV, axes: entry.axesArcmin, source: 'OpenNGC' };
    if (Object.hasOwn(supplementaryMagnitudes, id)) {
      return { magnitude: supplementaryMagnitudes[id], axes: entry.axesArcmin, source: 'SEDS' };
    }
    return { magnitude: null, source: null };
  }
  return { magnitude: visualTargets[id]?.magnitude ?? null, source: 'Reference star' };
}

export function forecastVisibility({ geometry, observing, lampResult, target }) {
  const no = reason => ({ visible: false, reason });
  if (observing.target === 'm102') return { visible: null, reason: 'The catalogue lists M102 at the coordinates of M101. Select M101 to estimate its brightness.' };
  if (geometry.target.altitudeDeg <= 0) return no('Below the horizon.');
  if (lampResult.obstruction?.status === 'building_blocked') return no('Blocked by a building.');
  if (geometry.sun.altitudeDeg >= 0) return no('Daylight. This forecast covers nighttime observing.');
  if (geometry.target.altitudeDeg < 10) return no('Below the 10° observing cutoff.');
  const limit = stellarLimit({ geometry, observing, lampResult }, false);
  if (!Number.isFinite(limit.magnitude)) return { visible: null, reason: limit.reason };
  const { magnitude, axes } = planningPhotometry(observing.target, target, geometry.timestamp);
  if (!Number.isFinite(magnitude)) return { visible: null, reason: 'Choose a target with a visual magnitude for a brightness estimate.' };
  const twilight = Math.max(0, geometry.sun.altitudeDeg + 18) * 0.45;
  const moonlight = 2 * geometry.moonIlluminatedFraction * Math.max(0, Math.sin(geometry.moon.altitudeDeg * Math.PI / 180));
  const sky = limit.modeledSkyMagArcsec2 - 2 * (twilight + moonlight);
  if (axes?.every(axis => axis > 0) && axes.length === 2) {
    const surfaceBrightness = magnitude + 2.5 * Math.log10(900 * Math.PI * axes[0] * axes[1]);
    if (surfaceBrightness + limit.extinctionMag > sky + 3) return no('Low average contrast against the sky.');
  }
  const threshold = limit.magnitude - twilight - moonlight;
  const visible = magnitude <= threshold;
  const reason = 'Magnitude ' + magnitude.toFixed(2) + ' compared with a modeled limit of ' + threshold.toFixed(2) + '.';
  return { visible, reason };
}
