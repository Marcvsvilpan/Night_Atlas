import { transmission } from './planner-physics.js?v=95b15c103252';

// Krisciunas & Schaefer (1991), eqs. 3, 15, 20–21. Angles in degrees.
// Use only the wide-angle fit. A sightline inside the lunar aureole is
// outside this planner's model, not a zero-light result.
const rad = Math.PI / 180;
const scatteringMass = altitude => 1 / Math.sqrt(1 - .96 * Math.cos(altitude * rad) ** 2);

export function moonlightNL({ moon, target, moonIlluminatedFraction: fraction }, opticalDepth) {
  const alt = moon?.altitudeDeg;
  if (!Number.isFinite(alt) || Math.abs(alt) > 90) return null;
  if (alt < 0) return 0;
  const rho = target?.moonSeparationDeg;
  const elevation = target?.altitudeDeg;
  if (![rho, elevation, fraction, opticalDepth].every(Number.isFinite) ||
      rho < 10 || rho > 180 || fraction < 0 || fraction > 1 ||
      elevation < 10 || elevation > 90 || opticalDepth < 0 || opticalDepth > .3) return null;

  const phase = Math.acos(2 * fraction - 1) / rad;
  // Approximate the opposition surge by interpolating the published bounds.
  const opposition = 1 + .35 * Math.max(0, 1 - phase / 7);
  const incident = opposition * 10 ** (-.4 * (3.84 + .026 * phase + 4e-9 * phase ** 4));
  const scattering = 10 ** 5.36 * (1.06 + Math.cos(rho * rad) ** 2) + 10 ** (6.15 - rho / 40);
  const incoming = transmission(opticalDepth, scatteringMass(alt));
  // Stable evaluation of 1 - transmission, even for very small depths.
  const scattered = -Math.expm1(-opticalDepth * scatteringMass(elevation));
  return scattering * incident * incoming * scattered;
}

// K&S eq. 1. Refer lunar and lamp luminance to the same assumed dark sky.
export function skyBrightnessNL(magArcsec2) {
  return 34.08 * Math.exp(20.7233 - .92104 * magArcsec2);
}
