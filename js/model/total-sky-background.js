import { requireProvenance } from './transport-spectrum.js';
export const BACKGROUND_VERSION = 'total-sky-background/1';
export const REQUIRED_BACKGROUNDS = ['regional', 'airglow', 'starlight', 'lunar', 'twilight'];
// Components are already integrated through exactly the local result's passband.
// Context is an exact caller-provided observing-context key (UTC/site/pointing).
export function totalSkyBackground(local, external, contextId) {
  const base = { version: BACKGROUND_VERSION, units: 'W m^-2 sr^-1', contextId,
    components: { local, external: structuredClone(external) }, radianceWm2sr: null,
    empiricalAccuracy: 'unassessed', uncertainty: { inputSensitivity: null, calibratedPredictionInterval: null } };
  if (typeof contextId !== 'string' || !contextId.trim()) throw new Error('Observing context ID required');
  if (local.provenance?.scene?.contextId !== contextId) return { ...base, status: 'incompatible_component', reason: 'Local observing context mismatch' };
  if (local.status !== 'supported' || !Number.isFinite(local.radianceWm2sr) || local.radianceWm2sr < 0) return { ...base, status: 'unassessed', reason: 'Local component unavailable' };
  const missing = REQUIRED_BACKGROUNDS.filter(key => !external?.[key]);
  if (missing.length) return { ...base, status: 'missing_component', missing };
  let radianceWm2sr = local.radianceWm2sr;
  for (const key of REQUIRED_BACKGROUNDS) {
    const c = external[key];
    requireProvenance(c.provenance);
    if (c.status !== 'supported') return { ...base, status: 'unassessed', reason: key + ' is unassessed' };
    if (c.contextId !== contextId || c.units !== base.units || JSON.stringify(c.band) !== JSON.stringify(local.band)) return { ...base, status: 'incompatible_component', reason: key + ' context, units or passband mismatch' };
    if (!Number.isFinite(c.radianceWm2sr) || c.radianceWm2sr < 0) throw new Error('Invalid background radiance');
    // Require exclusive component scope, including explicit zero records.
    if (c.provenance.component !== key) return { ...base, status: 'unassessed', reason: key + ' must declare exclusive component scope' };
    if (key === 'regional' && c.provenance.includesLocalSources !== false) return { ...base,
      status: c.provenance.includesLocalSources === true ? 'double_counting_rejected' : 'unassessed',
      reason: 'Regional provenance must explicitly exclude modeled local sources' };
    radianceWm2sr += c.radianceWm2sr;
  }
  return { ...base, status: 'supported', radianceWm2sr };
}
