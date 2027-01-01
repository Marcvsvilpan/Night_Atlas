import { Illumination } from '../vendor/astronomy-engine.js?v=95b15c103252';
import { MESSIER_TARGETS } from './messier-catalogue.js?v=95b15c103252';
import { moonlightNL, skyBrightnessNL } from './moonlight.js?v=95b15c103252';
import { meetsCriterion } from './observing-opportunity.js?v=95b15c103252';
import { airmass } from './observing-model.js?v=95b15c103252';
import { telescopeOptics } from './telescope.js?v=95b15c103252';
import { visualTargets } from './visual-targets.js?v=95b15c103252';
import { DARK_SKY_MAG, ZENITH_LIMIT_MAG, PUPIL_MM, STELLAR_MARGIN_MAG as stellarMargin,
  apertureGain, extinctionMag, stellarBudget } from './planner-physics.js?v=95b15c103252';
export const RESEARCH_LIMIT_VERSION = 'research-visual-limit/5';
export const VISUAL_ASSUMPTIONS = Object.freeze({ darkSkyMagArcsec2: DARK_SKY_MAG, nakedEyeZenithMagnitude: ZENITH_LIMIT_MAG, pupilMm: PUPIL_MM, throughput: 1, unmodeledRegionalRadianceWm2sr: 0, backgroundExponent: .5, empiricalError: null });
const zenithAirmass = airmass(90);
const backgroundNL = skyBrightnessNL(DARK_SKY_MAG);

export function validateRegionalBackground(value) {
  if (value == null) return value;
  if (!Number.isFinite(value.radianceWm2sr) || value.radianceWm2sr < 0 || value.units !== 'W m⁻² sr⁻¹' || (value.wavelengthNm !== undefined && value.wavelengthNm !== 555) || (value.source !== undefined && typeof value.source !== 'string') || value.includesLocalSources !== false) throw new Error('Regional background must be non-negative 555 nm radiance and exclude local lamps.');
  return value;
}
export function researchVisualLimit(inputs) {
  return stellarLimit(inputs, true);
}

export function stellarLimit({ geometry, observing, lampResult }, requireMoonlessNight) {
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
  let optics = apertureGain(PUPIL_MM, 1);
  if (instrument === 'binoculars') {
    optics = apertureGain(50, 10);
  } else if (instrument === 'telescope') {
    try {
      const { magnification } = telescopeOptics(observing.telescope);
      optics = apertureGain(observing.telescope.apertureMm, magnification);
    } catch (error) { return unavailable(error.message); }
  } else if (instrument !== 'eye') return unavailable('Unsupported observing equipment.');
  const { effectiveApertureMm, magnification, gain } = optics;
  base.assumptions = { ...base.assumptions, instrument, effectiveApertureMm, magnification,
    equipmentModel: 'Ideal collecting-area gain; no binocular summation or magnification contrast benefit.' };
  const lunarNL = requireMoonlessNight ? 0 : moonlightNL(geometry, tau);
  if (lunarNL === null) return unavailable('Moon geometry outside model.');
  const regionalRadianceWm2sr = regional?.radianceWm2sr ?? 0;
  const lampRadianceWm2sr = hasLampRadiance ? lampResult.skyWm2sr : 0;
  const airLoss = extinctionMag(tau, airmass(geometry.target.altitudeDeg) - zenithAirmass);
  const budget = stellarBudget(lampRadianceWm2sr, regionalRadianceWm2sr, lunarNL / backgroundNL, gain, airLoss);
  if (!Number.isFinite(budget.limitMag)) return unavailable('Brightness outside the supported range.');
  return { ...base, status: 'hypothetical', magnitude: budget.limitMag, wavelengthNm: 555,
    lampRadianceWm2sr, regionalRadianceWm2sr, modeledSkyMagArcsec2: budget.skyMagArcsec2,
    extinctionMag: airLoss, equipmentGainMag: gain, budget };
}

function meanSurfaceBrightness(magnitude, axes) {
  return axes?.length === 2 && axes.every(v => Number.isFinite(v) && v > 0)
    ? magnitude + 2.5 * Math.log10(900 * Math.PI * axes[0] * axes[1]) : null;
}

export function targetVisibility({ targetId, target, geometry, lampResult, limit }) {
  const base = { modelVersion: 'target-visibility/1', status: 'unavailable', label: 'Visibility unavailable',
    magnitudeV: null, marginMag: null, criterionMarginMag: stellarMargin, meanSurfaceBrightnessMagArcsec2: null,
    empiricalAccuracy: 'unassessed' };
  const finish = (status, label, reason, extra = {}) => ({ ...base, ...extra, status, label, reason });
  if (geometry?.target?.altitudeDeg <= 0 || lampResult?.obstruction?.status === 'below_horizon') return finish('blocked', 'Not visible · below horizon', 'The target is at or below the geometric horizon.');
  if (lampResult?.obstruction?.status === 'building_blocked') return finish('blocked', 'Not visible · obstructed', 'The saved scene geometry obstructs the target sightline.');
  const manual = target?.kind === 'planet' ? geometry?.planetOverride?.magnitude : undefined;
  const magnitudeV = manual ?? (target?.kind === 'messier' ? target.magnitudeV : visualTargets[targetId]?.magnitude);
  if (!Number.isFinite(magnitudeV)) return finish('unavailable', 'Visibility unavailable', 'No compatible catalogue V magnitude is available.');
  const axes = target?.axesArcmin ?? visualTargets[targetId]?.axes;
  const meanSurfaceBrightnessMagArcsec2 = meanSurfaceBrightness(magnitudeV, axes);
  const photometry = { magnitudeV, meanSurfaceBrightnessMagArcsec2 };
  if (!Number.isFinite(limit?.magnitude)) return finish('unavailable', 'Visibility unavailable', limit?.reason ?? 'A supported sky-background estimate is required.', photometry);
  const marginMag = limit.magnitude - magnitudeV;
  const extra = { ...photometry, marginMag, limitingMagnitude: limit.magnitude, predictionModelVersion: limit.modelVersion };
  const comparison = (manual === undefined ? 'Catalogue V ' : 'Manual V ') + magnitudeV.toFixed(2) + ' versus modeled stellar limit ' + limit.magnitude.toFixed(2) + '. ';
  if (targetId !== 'polaris') return finish('uncertain', 'Visibility uncertain · extended object', comparison +
    'Integrated object magnitude does not establish visual detection. Assessment requires an extended-object model of angular size, brightness profile and visual contrast.', extra);
  const visible = meetsCriterion(marginMag, marginMag, 0, stellarMargin);
  if (visible === true) return finish('visible', 'Visible in model', comparison + 'Brighter than the limit by ' + marginMag.toFixed(2) + ' mag. This is a hypothetical stellar estimate.', extra);
  if (visible === false) return finish('too-faint', 'Too faint in model', comparison + 'Fainter than the limit by ' + (-marginMag).toFixed(2) + ' mag. This is a hypothetical stellar estimate.', extra);
  return finish('borderline', 'Borderline in model', comparison + 'The difference falls within the provisional 0.5-mag decision margin, which does not represent measured uncertainty.', extra);
}


const supplementaryMagnitudes = { m22: 5.1, m35: 5.3, m62: 6.5, m69: 7.6, m70: 7.9, m71: 8.2, m107: 7.9 };
export function planningPhotometry(id, target, timestamp, planetOverride) {
  if (target.kind === 'planet') {
    if (Number.isFinite(planetOverride?.magnitude)) return { magnitude: planetOverride.magnitude, source: 'Manual' };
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
  const unavailable = (label, reason = '') => ({ visible: null, label, reason });
  if (geometry.target.altitudeDeg <= 0) return { visible: false, label: 'Below horizon', reason: '' };
  if (lampResult.obstruction?.status === 'building_blocked') return { visible: false, label: 'Obstructed', reason: lampResult.obstruction.reason || 'Building in sightline.' };
  if (observing.target === 'm102') return unavailable('Coordinates only', 'M102 shares M101’s catalogue position.');
  if (geometry.target.altitudeDeg < 10) return unavailable('Below 10° cutoff');
  if (!(geometry.sun.altitudeDeg <= -18)) return unavailable('Outside astronomical night', 'Requires Sun ≤ −18°.');
  if (geometry.moon.altitudeDeg >= 0 && geometry.target.moonSeparationDeg < 10) return unavailable('Within 10° of Moon');
  if (lampResult.obstruction?.status !== 'unobstructed') return unavailable('Sightline unavailable', lampResult.obstruction?.reason);
  if (!Number.isFinite(lampResult.skyWm2sr)) {
    if (lampResult.contributions?.length === 0 && !observing.regionalBackground) return unavailable('Sky data', 'No lamps configured.');
    if (lampResult.contributions?.length) return unavailable('Sky estimate unavailable', lampResult.reason);
  }
  const limit = stellarLimit({ geometry, observing, lampResult }, false);
  if (!Number.isFinite(limit.magnitude)) return unavailable('No estimate', limit.reason);
  const { magnitude, axes } = planningPhotometry(observing.target, target, geometry.timestamp, observing.planetOverride);
  if (!Number.isFinite(magnitude)) return unavailable('No magnitude');
  const skyMagArcsec2 = limit.modeledSkyMagArcsec2;
  // Integrated flux alone cannot establish visibility of a resolved object.
  if (target.kind !== 'planet' && observing.target !== 'polaris') {
    const mean = meanSurfaceBrightness(magnitude, axes);
    return { ...unavailable('Photometry only', mean === null ? 'Integrated magnitude only.' :
      'Mean ' + mean.toFixed(1) + ' mag/arcsec² · catalogue'), skyMagArcsec2, meanSurfaceBrightnessMagArcsec2: mean };
  }
  const margin = limit.magnitude - magnitude;
  const visible = meetsCriterion(margin, margin, 0, stellarMargin);
  const label = visible === null ? 'Near stellar limit' : visible ? 'Within stellar limit' : 'Beyond stellar limit';
  const reason = 'Magnitude ' + magnitude.toFixed(2) + ' · limit ' + limit.magnitude.toFixed(1);
  return { visible, label, reason, skyMagArcsec2, limitingMagnitude: limit.magnitude,
    targetMagnitude: magnitude, marginMag: margin, budget: limit.budget };
}
