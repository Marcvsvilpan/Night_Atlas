import { incidentLight, transmission } from './planner-physics.js?v=95b15c103252';

// The receiver and all emitters use the same observer-relative frame.
// Intensity is in W/sr. Spectral weighting belongs to the calling bin.
export function receiverIrradiance(receiver, beta, visible) {
  const magnitude = Math.hypot(...receiver.normal);
  const normal = receiver.normal.map(v => v / magnitude);
  return (source, intensityAt) => {
    const d = receiver.positionM.map((v, i) => v - source[i]);
    const r = Math.hypot(...d);
    const projection = -(normal[0] * d[0] + normal[1] * d[1] + normal[2] * d[2]);
    if (r <= 1e-6 || projection <= 0 || !visible(source, d)) return 0;
    return incidentLight(intensityAt(d, r), projection / r, r) * transmission(beta, r);
  };
}
