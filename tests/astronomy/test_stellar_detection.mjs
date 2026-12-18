import assert from 'node:assert/strict';
import { stellarSnr, limitingSourceRate, compareBackgrounds } from '../../js/model/stellar-detection.mjs';

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

const noiseless = { aperturePixels: 10, skyRate: 0, exposureS: 100 };
near(stellarSnr(4, noiseless), 20); // Pure source Poisson noise: sqrt(400).
near(limitingSourceRate(5, noiseless), 0.25);
const detector = { aperturePixels: 9, skyRate: 3, darkRate: 0.02, readNoise: 4, exposureS: 60 };
for (const target of [1, 5, 10, 100]) {
  near(stellarSnr(limitingSourceRate(target, detector), detector), target);
}
assert.ok(stellarSnr(2, { ...detector, backgroundPixels: 9 }) < stellarSnr(2, detector));
assert.ok(limitingSourceRate(5, { ...detector, skyRate: 30 }) > limitingSourceRate(5, detector));
near(stellarSnr(0, noiseless), 0);

const brighter = compareBackgrounds({ referenceSkyRate: 10, comparisonSkyRate: 40, referenceExposureS: 60 });
near(brighter.limitingMagnitudeChange, -0.752574989159953);
near(brighter.matchedDepthExposureS, 240);
near(compareBackgrounds({ referenceSkyRate: 10, comparisonSkyRate: 40, referenceExposureS: 60, comparisonExposureS: 240 }).limitingMagnitudeChange, 0);
// Artificial background quadruples (10 -> 40), but natural background is 90.
near(compareBackgrounds({ referenceSkyRate: 100, comparisonSkyRate: 130, referenceExposureS: 60 }).matchedDepthExposureS, 78);
for (const invalid of [NaN, Infinity, -1, '3']) {
  assert.throws(() => stellarSnr(invalid, detector), RangeError);
  assert.throws(() => limitingSourceRate(5, { ...detector, skyRate: invalid }), RangeError);
}
assert.throws(() => limitingSourceRate(0, detector), RangeError);
assert.throws(() => stellarSnr(2, { ...detector, backgroundPixels: 0 }), RangeError);
assert.throws(() => compareBackgrounds({ referenceSkyRate: 0, comparisonSkyRate: 40, referenceExposureS: 60 }), RangeError);
console.log('Stellar detection: analytical limits, inversion, background estimation, scaling, and validation passed.');

const { visualLimitingMagnitude } = await import('../../js/model/visual-limiting-magnitude.js');
const calibration = { referenceMagnitude: 6, referenceSky: 21, currentSky: 21, referenceAltitude: 60, referenceDepth: .05, equipment: '["eye",null]', source: 'Synthetic calibration' };
const context = { altitudeDeg: 60, sunAltitudeDeg: -25, opticalDepth: .05, equipment: calibration.equipment, obstruction: { status: 'unobstructed' } };
assert.equal(visualLimitingMagnitude(calibration, context).magnitude, 6);
assert.equal(visualLimitingMagnitude({ ...calibration, currentSky: 19 }, context).magnitude, 5);
assert.ok(visualLimitingMagnitude(calibration, { ...context, altitudeDeg: 15 }).magnitude < 6);
for (const changed of [{ altitudeDeg: 9 }, { sunAltitudeDeg: -10 }, { equipment: 'other' }, { obstruction: { status: 'building_blocked' } }]) assert.equal(visualLimitingMagnitude(calibration, { ...context, ...changed }).magnitude, null);
assert.throws(() => visualLimitingMagnitude({ ...calibration, currentSky: NaN }, context));
console.log('Visual calibration: reference identity, background/extinction response and domain gates passed.');

const { researchVisualLimit } = await import('../../js/model/research-visual-limit.js');
const researchInput = { geometry: { target: { altitudeDeg: 90 }, sun: { altitudeDeg: -25 }, moon: { altitudeDeg: -5 } }, observing: { opticalDepth: .05, visualInstrument: 'eye' }, lampResult: { skyWm2sr: 0, obstruction: { status: 'unobstructed' } } };
assert.equal(researchVisualLimit(researchInput).magnitude, 6.5);
const researchBrighter = researchVisualLimit({ ...researchInput, lampResult: { ...researchInput.lampResult, skyWm2sr: 1e-6 } });
assert.ok(researchBrighter.magnitude < 6.5);
const regionalBrighter = researchVisualLimit({ ...researchInput, observing: { ...researchInput.observing, regionalBackground: { radianceWm2sr: 1e-7, units: 'W m⁻² sr⁻¹', source: 'Synthetic meter record', includesLocalSources: false } } });
assert.ok(regionalBrighter.magnitude < 6.5);
assert.equal(regionalBrighter.regionalRadianceWm2sr, 1e-7);
assert.ok(researchVisualLimit({ ...researchInput, observing: { ...researchInput.observing, regionalBackground: { radianceWm2sr: 1e-7, units: 'W m⁻² sr⁻¹', includesLocalSources: false } } }).magnitude < 6.5);
assert.ok(researchVisualLimit({ ...researchInput, lampResult: { skyWm2sr: null }, observing: { ...researchInput.observing, regionalBackground: { radianceWm2sr: 1e-7, units: 'W m⁻² sr⁻¹', source: 'Synthetic meter record', includesLocalSources: false } } }).magnitude < 6.5);
assert.equal(researchVisualLimit({ ...researchInput, observing: { ...researchInput.observing, regionalBackground: { radianceWm2sr: 1e-7, units: 'W m⁻² sr⁻¹', source: 'Bad double-count record', includesLocalSources: true } } }).magnitude, null);
assert.equal(researchVisualLimit({ ...researchInput, observing: { ...researchInput.observing, visualInstrument: 'telescope' } }).magnitude, null);
assert.equal(researchVisualLimit({ ...researchInput, geometry: { ...researchInput.geometry, moon: { altitudeDeg: 1 } } }).magnitude, null);
assert.equal(researchVisualLimit({ ...researchInput, lampResult: { ...researchInput.lampResult, skyWm2sr: null } }).magnitude, null);
console.log('Research visual limit: synthetic dark reference, lamp response, aperture scaling and unavailable cases passed.');

const { targetVisibility } = await import('../../js/model/research-visual-limit.js');
const { TARGETS } = await import('../../js/model/observing-model.js');
const assess = (targetId, input = researchInput) => targetVisibility({ targetId, target: TARGETS[targetId],
  geometry: input.geometry, lampResult: input.lampResult, limit: researchVisualLimit(input) });
assert.equal(assess('polaris').status, 'visible');
assert.equal(assess('polaris', { ...researchInput, lampResult: { ...researchInput.lampResult, skyWm2sr: .01 } }).status, 'too-faint');
for (const [magnitude, status] of [[1.49, 'too-faint'], [1.5, 'borderline'], [2.5, 'borderline'], [2.51, 'visible']]) {
  assert.equal(targetVisibility({ targetId: 'polaris', target: TARGETS.polaris, ...researchInput, limit: { magnitude } }).status, status);
}
assert.equal(assess('m31').status, 'uncertain');
assert.ok(Number.isFinite(assess('m31').meanSurfaceBrightnessMagArcsec2));
assert.equal(assess('m102').status, 'unavailable');
assert.equal(assess('polaris', { ...researchInput, geometry: { ...researchInput.geometry, moon: { altitudeDeg: 20 } } }).status, 'unavailable');
assert.equal(assess('m102', { ...researchInput, geometry: { ...researchInput.geometry, target: { altitudeDeg: 0 } } }).status, 'blocked');
assert.equal(assess('polaris', { ...researchInput, lampResult: { skyWm2sr: null, obstruction: { status: 'building_blocked' } } }).status, 'blocked');
console.log('Target comparison: lamp-driven visibility, boundaries, extended objects, missing data and obstruction precedence passed.');

// Synthetic zenith, moonless scene; analytical collecting-area gain, tolerance 1e-12 mag.
const telescopeInput = { ...researchInput, observing: { ...researchInput.observing,
  visualInstrument: 'telescope', telescope: { apertureMm: 100, focalLengthMm: 1000, eyepieceFocalLengthMm: 25 } } };
const telescopeLimit = researchVisualLimit(telescopeInput);
assert.ok(Math.abs(telescopeLimit.magnitude - (6.5 + 5 * Math.log10(100 / 7))) < 1e-12);
assert.ok(researchVisualLimit({ ...telescopeInput, lampResult: { ...researchInput.lampResult, skyWm2sr: 1e-6 } }).magnitude < telescopeLimit.magnitude);
const cappedInput = { ...telescopeInput, observing: { ...telescopeInput.observing,
  telescope: { apertureMm: 200, focalLengthMm: 100, eyepieceFocalLengthMm: 100 } } };
assert.equal(researchVisualLimit(cappedInput).magnitude, 6.5);
const binocularLimit = researchVisualLimit({ ...researchInput, observing: { ...researchInput.observing, visualInstrument: 'binoculars' } });
assert.ok(Math.abs(binocularLimit.equipmentGainMag - 5 * Math.log10(50 / 7)) < 1e-12);
assert.equal(researchVisualLimit({ ...telescopeInput, geometry: { ...researchInput.geometry, moon: { altitudeDeg: 1 } } }).magnitude, null);
assert.equal(assess('m31', telescopeInput).status, 'uncertain');
console.log('Synthetic equipment visibility: ideal gain, pupil cap, pollution response and domain gates passed (1e-12 mag).');
