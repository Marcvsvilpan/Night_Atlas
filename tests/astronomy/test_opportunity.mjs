import assert from 'node:assert/strict';
import { classifyOpportunity } from '../../js/model/observing-opportunity.js';
import { stellarSnr } from '../../js/model/stellar-detection.mjs';
const base = { altitudeDeg: 40, obstruction: { status: 'unobstructed' },
  prediction: { value: 5, units: 'SNR', modelVersion: 'synthetic-stellar/1' },
  criterion: { threshold: 5, margin: 0.5, units: 'SNR', basis: 'Synthetic equipment criterion' } };
const at = (value, range) => classifyOpportunity({ ...base, prediction: { ...base.prediction, value, range } });
for (const [value, status] of [[4.49, 'Unfavorable'], [4.5, 'Borderline'], [5, 'Borderline'], [5.5, 'Borderline'], [5.51, 'Favorable']]) assert.equal(at(value).status, status);
for (const mode of ['sensitivity-range', 'uncertainty-interval']) {
  const range = (lower, upper) => ({ lower, upper, mode, provenance: 'Synthetic boundary fixture' });
  assert.equal(at(4, range(3, 6)).status, 'Borderline');
  assert.equal(at(4, range(3, 4.4)).status, 'Unfavorable');
  assert.equal(at(7, range(6, 8)).status, 'Favorable');
  assert.equal(at(7, range(5, 8)).primaryLimitingFactor, 'criterion-straddled');
  assert.equal(at(7, range(8, 9)).status, 'Unassessed');
}
assert.match(at(6).explanation, /Point estimate only/);
assert.match(at(6, { lower: 5, upper: 7, mode: 'sensitivity-range', provenance: 'synthetic' }).explanation, /Uncalibrated sensitivity/);
assert.equal(classifyOpportunity({ ...base, missingInputs: ['total-background'] }).primaryLimitingFactor, 'total-background');
assert.equal(classifyOpportunity({ ...base, prediction: null }).status, 'Unassessed');
assert.equal(classifyOpportunity({ ...base, unsupportedReason: 'extended object' }).status, 'Unassessed');
assert.equal(classifyOpportunity({ ...base, altitudeDeg: 0, prediction: null }).status, 'Blocked');
assert.equal(classifyOpportunity({ ...base, obstruction: { status: 'building_blocked' }, missingInputs: ['total-background'] }).primaryLimitingFactor, 'building-occlusion');
assert.equal(classifyOpportunity({ ...base, inputQualityFlags: ['assumed'] }).status, 'Borderline');
assert.equal(at(stellarSnr(4, { aperturePixels: 10, skyRate: 0, exposureS: 100 })).status, 'Favorable');
assert.equal(classifyOpportunity({ ...base, criterion: { ...base.criterion, margin: 0 } }).status, 'Borderline');
console.log('Opportunity classification: precedence, boundaries, intervals, provenance, Task 4 SNR passed.');
