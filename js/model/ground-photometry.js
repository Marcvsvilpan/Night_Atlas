import { cosinePowerIntensity, incidentLight, LM_PER_W_555, PLANNER_SKY, COSINE_BEAM, UNIFORM_BEAM } from './planner-physics.js?v=95b15c103252';
export { cosinePowerIntensity };
const TAU = 2 * Math.PI;
// Historical synthetic fixtures and the original field hypothesis.
export const SYNTHETIC_DOWN_EXPONENT = 1.7;
export const DIRECT_GROUND_FIELD_VERSION = 'direct-ground/2-field';

// Existing photometry tables give intensity per lumen and squared distance.
export function horizontalIlluminance(fluxLm, normalizedIntensity, incidenceCosine, distanceSquaredM) {
  return fluxLm * normalizedIntensity * incidenceCosine / distanceSquaredM;
}

export function groundRay(radiusM, separationM, downwardLm, exponent) {
  if (![radiusM, separationM, downwardLm, exponent].every(Number.isFinite) ||
      radiusM < 0 || downwardLm < 0 || exponent < 0) throw new Error('Invalid direct illuminance geometry or output');
  const distanceM = Math.sqrt(radiusM ** 2 + separationM ** 2);
  if (!distanceM) throw new Error('Receiver coincides with point emitter');
  const cosine = Math.max(0, separationM / distanceM);
  const intensityCd = cosine > 0 ? cosinePowerIntensity(downwardLm, exponent, cosine) : 0;
  return { distanceM, cosine, intensityCd, groundLux: incidentLight(intensityCd, cosine, distanceM) };
}

export function circularGroundLux(radiusM, separationM, downwardLm, exponent = SYNTHETIC_DOWN_EXPONENT) {
  return groundRay(radiusM, separationM, downwardLm, exponent).groundLux;
}

// Fraction of downward flux in an unobstructed annulus. Evaluate the difference
// of the two tails as a ratio to retain precision for narrow rings and tiny disks.
export function annularFluxFraction(innerM, outerM, heightM, exponent) {
  const range2 = heightM ** 2 + innerM ** 2;
  const tail = (heightM / Math.sqrt(range2)) ** (exponent + 1);
  if (outerM === Infinity) return tail;
  const change = (outerM - innerM) * (outerM + innerM) / range2;
  return -tail * Math.expm1(-0.5 * (exponent + 1) * Math.log1p(change));
}

export function directHorizontalLuxAt({ radiusM, lampHeightM, receiverHeightM, downwardLm, exponent = SYNTHETIC_DOWN_EXPONENT }) {
  if (![lampHeightM, receiverHeightM].every(Number.isFinite)) throw new Error('Invalid direct illuminance geometry or output');
  return circularGroundLux(radiusM, lampHeightM - receiverHeightM, downwardLm, exponent);
}

export const radians = degrees => degrees * Math.PI / 180;

export function referenceIntensityCd(reference) {
  const { lux, radiusM, separationM } = reference ?? {};
  if (![lux, radiusM, separationM].every(Number.isFinite) || lux <= 0 || radiusM < 0 || separationM <= 0)
    throw new RangeError('Use positive direct lux and vertical separation, and a nonnegative horizontal distance.');
  const cd = lux * Math.hypot(radiusM, separationM) ** 3 / separationM;
  if (!(cd > 0 && Number.isFinite(cd * TAU))) throw new RangeError('Check the reading and distances.');
  return cd;
}

export function resolvePhotometry(fixture, skyModel) {
  if (fixture.directReference === undefined) {
    return skyModel === PLANNER_SKY ? { ...fixture, downExponent: COSINE_BEAM } : fixture;
  }
  const { directReference, ...lamp } = fixture;
  const downwardLm = TAU * referenceIntensityCd(directReference);
  const upwardLm = lamp.wattage * lamp.efficacyLmW * lamp.ufr;
  const flux = downwardLm + upwardLm;
  const efficacyLmW = flux / lamp.wattage;
  if (!(efficacyLmW > 0 && efficacyLmW <= LM_PER_W_555 && upwardLm / flux < 1))
    throw new RangeError('Reference implies inconsistent output. Check lamp power, direct lux and distances.');
  return { ...lamp, efficacyLmW, ufr: upwardLm / flux, downExponent: UNIFORM_BEAM };
}
