// Measurement contrasts only. No model-dependent correction or error-based filtering.
export function contrastWeights(exposures) {
  if (exposures.length === 2 && new Set(exposures.map(e => e.state)).size === 2) {
    return exposures.map(e => e.state === 'alternative' ? 1 : -1);
  }
  if (exposures.length !== 3 || exposures[0].state !== exposures[2].state || exposures[0].state === exposures[1].state) {
    throw new Error('Use an A/B pair or a chronological B–A–B / A–B–A bracket');
  }
  const times = exposures.map(e => (Date.parse(e.startUtc) + Date.parse(e.endUtc)) / 2);
  const weight = (times[2] - times[1]) / (times[2] - times[0]);
  if (!(weight > 0 && weight < 1)) throw new Error('Bracket midpoints must be strictly ordered');
  const sign = exposures[1].state === 'alternative' ? 1 : -1;
  return [-sign * weight, sign, -sign * (1 - weight)];
}

export function contrastUncertainty(weights, uncertainties, correlations) {
  const n = weights.length;
  if (uncertainties.length !== n || !uncertainties.every(u => Number.isFinite(u) && u > 0) ||
    correlations?.length !== n || !correlations.every(row => Array.isArray(row) && row.length === n)) throw new Error('Invalid uncertainty matrix dimensions');
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const r = correlations[i][j];
    if (!Number.isFinite(r) || Math.abs(r) > 1 || (i === j && r !== 1) || Math.abs(r - correlations[j][i]) > 1e-12) throw new Error('Invalid symmetric correlation matrix');
  }
  // LDL factorization permits semidefinite covariance (including shared calibration).
  const lower = Array.from({ length: n }, () => Array(n).fill(0)), diagonal = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      let value = correlations[i][j];
      for (let k = 0; k < j; k++) value -= lower[i][k] * diagonal[k] * lower[j][k];
      if (diagonal[j] <= 1e-12) {
        if (Math.abs(value) > 1e-10) throw new Error('Correlation matrix is not positive semidefinite');
      } else lower[i][j] = value / diagonal[j];
    }
    let value = 1;
    for (let k = 0; k < i; k++) value -= lower[i][k] ** 2 * diagonal[k];
    if (value < -1e-10) throw new Error('Correlation matrix is not positive semidefinite');
    diagonal[i] = Math.max(0, value);
    lower[i][i] = 1;
  }
  let variance = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) variance += weights[i] * weights[j] * uncertainties[i] * uncertainties[j] * correlations[i][j];
  return Math.sqrt(Math.max(0, variance));
}

export function summarizeSessions(rows) {
  const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const sessions = [...new Set(rows.map(row => row.session))].map(session => {
    const group = rows.filter(row => row.session === session);
    return { session, pairs: group.length, bias: mean(group.map(r => r.residual)),
      meanAbsoluteError: mean(group.map(r => Math.abs(r.residual))),
      directBias: mean(group.map(r => r.directResidual)),
      directMeanAbsoluteError: mean(group.map(r => Math.abs(r.directResidual))),
      reflectionImprovement: mean(group.map(r => Math.abs(r.directResidual) - Math.abs(r.residual))) };
  });
  return { weighting: 'equal sessions; equal contrasts within session', sessions,
    bias: mean(sessions.map(s => s.bias)), meanAbsoluteError: mean(sessions.map(s => s.meanAbsoluteError)),
    directBias: mean(sessions.map(s => s.directBias)), directMeanAbsoluteError: mean(sessions.map(s => s.directMeanAbsoluteError)),
    reflectionImprovement: mean(sessions.map(s => s.reflectionImprovement)), uncertaintyInterval: null };
}
