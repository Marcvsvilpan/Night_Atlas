export const LEGACY_555 = { mode: '555nm', id: 'delta-555nm', wavelengthsNm: [555],
  photopic: [1], transmission: [1], opticalDepth: [.05], singleScatteringAlbedo: [1],
  provenance: { kind: 'assumed', source: 'Legacy monochromatic conservative atmosphere.' } };
export const SYNTHETIC_SPECTRUM = { fractions: [.2, .5, .3],
  provenance: { kind: 'template', source: 'Synthetic bins; not inferred from CCT.' } };
export function requireProvenance(value) {
  if (!value || !['measured', 'template', 'assumed', 'modeled'].includes(value.kind) ||
    typeof value.source !== 'string' || !value.source.trim()) throw new Error('Explicit provenance required');
}
export function validateBand(input = LEGACY_555) {
  const band = structuredClone(input);
  requireProvenance(band.provenance);
  if (!['555nm', 'spectral'].includes(band.mode) || typeof band.id !== 'string' || !band.id.trim()) throw new Error('Invalid spectral mode/passband ID');
  const n = band.wavelengthsNm?.length;
  if (!n || n > 256 || !band.wavelengthsNm.every((v, i, a) => Number.isFinite(v) && v >= 380 && v <= 780 && (!i || v > a[i - 1]))) throw new Error('Expected ordered visible wavelength bins');
  for (const key of ['photopic', 'transmission', 'opticalDepth', 'singleScatteringAlbedo']) {
    const upper = key === 'opticalDepth' ? .3 : 1;
    if (band[key]?.length !== n || !band[key].every(v => Number.isFinite(v) && v >= 0 && v <= upper)) throw new Error('Invalid band ' + key);
  }
  if (!band.photopic.some(v => v > 0)) throw new Error('Photopic normalization is zero');
  if (band.mode === '555nm' && (n !== 1 || band.wavelengthsNm[0] !== 555 || band.photopic[0] !== 1)) throw new Error('555nm requires the delta-line convention');
  return band;
}
// Relative weights need not sum to one. Their scale cancels against
// the photopic normalization in both the scene and research solvers.
export function spectralPower(lumens, weights, response) {
  const norm = 683 * weights.reduce((s, w, i) => s + w * response[i], 0);
  if (!(norm > 0 && Number.isFinite(norm))) return null;
  return weights.map(w => lumens * w / norm);
}

export function lampBinPower(lumens, spectrum, band) {
  if (band.mode === '555nm') return [lumens / 683];
  requireProvenance(spectrum?.provenance);
  const f = spectrum?.fractions;
  if (f?.length !== band.wavelengthsNm.length || !f.every(v => Number.isFinite(v) && v >= 0) || Math.abs(f.reduce((a, b) => a + b, 0) - 1) > 1e-10) throw new Error('Radiant bin fractions must sum to one');
  const power = spectralPower(lumens, f, band.photopic);
  if (!power) throw new Error('Spectrum has zero luminous efficacy');
  return power;
}
export function surfaceBinReflectance(surface, band) {
  if (band.mode === '555nm') return [surface.reflectance];
  requireProvenance(surface.spectralReflectance?.provenance);
  const values = surface.spectralReflectance?.values;
  if (values?.length !== band.wavelengthsNm.length || !values.every(v => Number.isFinite(v) && v >= 0 && v <= 1)) throw new Error('Invalid spectral reflectance');
  return values;
}
export const integratePassband = (values, band) => values.reduce((sum, value, i) => sum + value * band.transmission[i], 0);
