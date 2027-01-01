export const OPPORTUNITY_VERSION = 'observing-opportunity/1';
// Both a detection interval and a single stellar margin use inclusive edges.
export function meetsCriterion(lower, upper, threshold, margin) {
  if (upper < threshold - margin) return false;
  if (lower > threshold + margin) return true;
  return null;
}

export function classifyOpportunity({ altitudeDeg, obstruction, prediction, criterion,
  missingInputs = [], unsupportedReason = null, inputQualityFlags = [] } = {}) {
  const metric = prediction?.value, range = prediction?.range;
  const mode = range?.mode ?? 'point-estimate';
  const result = { status: 'Unassessed', explanation: '', primaryLimitingFactor: null, limitingFactors: [],
    criterion: criterion ?? null, continuousMetric: Number.isFinite(metric) ? metric : null,
    metricUnits: prediction?.units ?? null, uncertaintyMode: prediction ? mode : 'unavailable',
    modelVersion: OPPORTUNITY_VERSION, predictionModelVersion: prediction?.modelVersion ?? null,
    inputQualityFlags: [...inputQualityFlags] };
  const finish = (status, factors, explanation) => ({ ...result, status, explanation,
    primaryLimitingFactor: factors[0] ?? null, limitingFactors: factors });
  const blocked = [];
  if (Number.isFinite(altitudeDeg) && altitudeDeg <= 0 || obstruction?.status === 'below_horizon') blocked.push('below-horizon');
  if (obstruction?.status === 'building_blocked') blocked.push('building-occlusion');
  if (blocked.length) return finish('Blocked', blocked, blocked.map(f => f === 'below-horizon' ? 'Target at or below the horizon.' : 'Target sightline blocked by a building.').join(' '));
  const missing = [...missingInputs];
  if (!Number.isFinite(altitudeDeg) || altitudeDeg > 90) missing.push('target-geometry');
  if (!obstruction || obstruction.status !== 'unobstructed') missing.push('obstruction-assessment');
  if (unsupportedReason) missing.push('unsupported-regime');
  if (!prediction || !Number.isFinite(metric) || !prediction.units || !prediction.modelVersion) missing.push('detection-prediction');
  if (!criterion || !Number.isFinite(criterion.threshold) || !Number.isFinite(criterion.margin) || criterion.margin < 0 || !criterion.basis || criterion.units !== prediction?.units) missing.push('declared-criterion');
  if (range && (!['uncertainty-interval', 'sensitivity-range'].includes(mode) || !range.provenance || !Number.isFinite(range.lower) || !Number.isFinite(range.upper) || range.lower > metric || range.upper < metric)) missing.push('invalid-range');
  if (missing.length) return finish('Unassessed', [...new Set(missing)], 'Assessment unavailable: ' + [...new Set(missing)].join(', ') + '. ' + (unsupportedReason ?? 'Supply compatible equipment, total background, and detection inputs.'));
  const lower = range?.lower ?? metric, upper = range?.upper ?? metric;
  const passes = meetsCriterion(lower, upper, criterion.threshold, criterion.margin);
  const limitation = mode === 'point-estimate' ? 'Point estimate only; uncertainty is not quantified.' : mode === 'sensitivity-range' ? 'Uncalibrated sensitivity range; it is not a confidence interval.' : 'Uncertainty interval supplied with provenance; no detection probability is inferred.';
  if (passes === false) return finish('Unfavorable', ['below-detection-criterion'], 'Prediction and supplied range lie below the declared criterion margin. ' + limitation);
  if (passes === null) return finish('Borderline', [lower <= criterion.threshold && upper >= criterion.threshold ? 'criterion-straddled' : 'criterion-margin'], 'Prediction or supplied range touches the criterion margin or straddles the criterion. ' + limitation);
  return finish('Favorable', [], 'Prediction and any supplied lower bound exceed the declared criterion margin. ' + limitation);
}
