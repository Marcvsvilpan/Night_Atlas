// Type C vertical angles are measured from nadir. The solver uses sin(elevation).
const rad = degrees => degrees * Math.PI / 180;

function requireIes(condition, message) {
  if (!condition) throw new RangeError(message);
}

// Integrate linear interpolation weights on source angle intervals. The vertical
// integral uses sin(theta) dtheta; the horizontal integral uses uniform azimuth.
function weights(axis, low, high, vertical = false) {
  const result = new Float64Array(axis.length);
  if (axis.length === 1) return [high - low];
  for (let i = 1; i < axis.length; i++) {
    const a = axis[i - 1], b = axis[i];
    const start = Math.max(low, a), end = Math.min(high, b);
    if (start >= end) continue;
    const width = vertical ? Math.cos(start) - Math.cos(end) : end - start;
    const primitive = x => Math.sin(x) - (x - a) * Math.cos(x);
    const right = vertical ? (primitive(end) - primitive(start)) / (b - a) :
      width * ((start + end) / 2 - a) / (b - a);
    result[i - 1] += width - right;
    result[i] += right;
  }
  return result;
}

export function parseIes(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const edition = lines[0].trim();
  requireIes(/^(?:IESNA91|IESNA:LM-63-(?:1995|2002)|IES:LM-63-(?:1995|2002|2019))$/i.test(edition),
    'Unsupported LM-63 header; export LM-63-1991, 1995, 2002 or 2019 photometry.');
  const tilt = lines.findIndex(line => /^\s*TILT\s*=/i.test(line));
  requireIes(tilt > 0 && /^\s*TILT\s*=\s*NONE\s*$/i.test(lines[tilt]),
    'Only TILT=NONE is supported; supply a Type C photometry file without a tilt table.');
  const tokens = lines.slice(tilt + 1).join(' ').trim().split(/[\s,]+/);
  requireIes(tokens.every(token => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token)),
    'LM-63 contains a malformed numeric token.');
  const values = tokens.map(Number);
  requireIes(values.length >= 13 && values.every(Number.isFinite), 'LM-63 numeric data are missing or non-finite.');
  const [lamps, ratedLumens, multiplier, nv, nh, type, units] = values;
  requireIes(type === 1, 'Only Type C LM-63 photometry is supported; export Type C data.');
  requireIes(Number.isInteger(lamps) && lamps > 0 && (ratedLumens === -1 || ratedLumens >= 0) &&
    multiplier > 0 && [1, 2].includes(units), 'Invalid LM-63 lamp count, lumens, multiplier, or units.');
  requireIes(Number.isInteger(nv) && nv >= 2 && Number.isInteger(nh) && nh >= 1 &&
    nv * nh <= 1000000 && values.length === 13 + nv + nh + nv * nh, 'LM-63 angle counts do not match its candela table.');
  const vertical = values.slice(13, 13 + nv);
  const horizontal = values.slice(13 + nv, 13 + nv + nh);
  const increasing = axis => axis.every((value, i) => i === 0 || value > axis[i - 1]);
  requireIes(increasing(vertical) && [[0, 180], [0, 90], [90, 180]]
    .some(([first, last]) => vertical[0] === first && vertical.at(-1) === last),
  'Type C vertical angles must increase and cover 0–180°, 0–90°, or 90–180°.');
  const last = horizontal.at(-1);
  requireIes(increasing(horizontal) && horizontal[0] === 0 && (nh === 1 || [90, 180, 360].includes(last)),
    'Type C horizontal angles must start at 0° and end at 0°, 90°, 180°, or 360°.');
  const source = Array.from({ length: nh }, (_, i) => values.slice(13 + nv + nh + i * nv, 13 + nv + nh + (i + 1) * nv)
    .map(value => value * multiplier));
  requireIes(source.every(row => row.every(value => Number.isFinite(value) && value >= 0)),
    'Candela values must be finite and nonnegative.');
  requireIes(last !== 360 || source[0].every((value, i) =>
    Math.abs(value - source.at(-1)[i]) <= 1e-6 * Math.max(1, value, source.at(-1)[i])),
  'The 0° and 360° candela columns must agree at the seam.');

  const columns = horizontal.map((angle, index) => ({ angle, index }));
  if (last === 90) {
    for (let i = nh - 2; i >= 0; i--) columns.push({ angle: 180 - horizontal[i], index: i });
  }
  if (last === 90 || last === 180) {
    for (const column of columns.slice(0, -1).reverse()) columns.push({ angle: 360 - column.angle, index: column.index });
  }
  const rows = 72, azimuths = 72;
  const dMu = 2 / rows, dAzimuth = 2 * Math.PI / azimuths;
  const vAxis = vertical.map(rad), hAxis = columns.map(column => rad(column.angle));
  const hWeights = Array.from({ length: azimuths }, (_, i) => weights(hAxis, i * dAzimuth, (i + 1) * dAzimuth));
  const candela = Array.from({ length: rows }, (_, row) => {
    const low = Math.acos(1 - row * dMu), high = Math.acos(1 - (row + 1) * dMu);
    const vWeights = weights(vAxis, low, high, true);
    const verticalIntegrals = source.map(samples => samples.reduce((sum, value, i) => sum + value * vWeights[i], 0));
    return hWeights.map(weightsForBin => Math.max(0, weightsForBin.reduce((sum, weight, i) =>
      sum + weight * verticalIntegrals[columns[i].index], 0) / (dMu * dAzimuth)));
  });
  const integratedLumens = candela.reduce((sum, row) => sum + row.reduce((total, value) => total + value, 0), 0) * dMu * dAzimuth;
  requireIes(Number.isFinite(integratedLumens) && integratedLumens > 0, 'Photometry must integrate to positive finite flux.');
  return { photometry: { candela }, metadata: { edition, multiplier, ratedLumens, integratedLumens, rows, azimuths } };
}
