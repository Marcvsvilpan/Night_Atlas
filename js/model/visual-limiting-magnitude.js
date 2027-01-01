import { airmass } from './observing-model.js?v=95b15c103252';
import { extinctionMag } from './planner-physics.js?v=95b15c103252';
export const VISUAL_LIMIT_VERSION = 'visual-calibration/1';
export const visualLimitFields = {
  referenceMagnitude: { label: 'Faintest star you saw (mag)', min: -5, max: 25 },
  referenceSky: { label: 'Sky then (V mag/arcsec²)', min: 10, max: 25 },
  currentSky: { label: 'Total sky now, toward target (V mag/arcsec²)', min: 10, max: 25 },
  referenceAltitude: { label: 'Star altitude then (°)', min: 10, max: 90 },
  referenceDepth: { label: 'Optical depth then', min: 0, max: .3 }
};
export function validateVisualCalibration(input) {
  for (const [key, field] of Object.entries(visualLimitFields)) {
    if (!Number.isFinite(input?.[key]) || input[key] < field.min || input[key] > field.max) throw new Error('Enter a valid ' + field.label.toLowerCase() + '.');
  }
  if (typeof input.equipment !== 'string' || !input.equipment || typeof input.source !== 'string' || !input.source.trim()) throw new Error('Equipment and calibration notes are required.');
  return input;
}
export function visualLimitingMagnitude(input, { altitudeDeg, sunAltitudeDeg, opticalDepth, obstruction, equipment }) {
  const base = { modelVersion: VISUAL_LIMIT_VERSION, units: 'V mag', magnitude: null, status: 'unavailable' };
  if (!input) return { ...base, reason: 'Enter an observed reference star and total sky brightness.' };
  validateVisualCalibration(input);
  if (equipment !== input.equipment) return { ...base, reason: 'Equipment changed. Recalibrate for this setup.' };
  if (obstruction?.status !== 'unobstructed') return { ...base, reason: 'A clear modeled sightline is required.' };
  if (!(altitudeDeg >= 10 && altitudeDeg <= 90)) return { ...base, reason: 'Target must be at least 10° above the horizon.' };
  if (!(sunAltitudeDeg <= -18)) return { ...base, reason: 'This estimate requires astronomical darkness.' };
  if (!Number.isFinite(opticalDepth) || opticalDepth < 0 || opticalDepth > .3) return { ...base, reason: 'Unsupported optical depth.' };
  const extinction = extinctionMag(opticalDepth, airmass(altitudeDeg))
    - extinctionMag(input.referenceDepth, airmass(input.referenceAltitude));
  const magnitude = input.referenceMagnitude + .5 * (input.currentSky - input.referenceSky) - extinction;
  return { ...base, status: 'estimated', magnitude, reason: 'Calibrated stellar approximation; unchanged eyesight, adaptation and equipment. Not a galaxy or planet visibility test.' };
}

