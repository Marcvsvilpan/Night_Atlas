const TAU = 2 * Math.PI;
export const SYNTHETIC_DOWN_EXPONENT = 1.7;
export const DIRECT_GROUND_FIELD_VERSION = 'direct-ground/2-field';

export function cosinePowerIntensity(flux, exponent, cosine) {
  return flux * (exponent + 1) / TAU * cosine ** exponent;
}

export function horizontalIlluminance(fluxLm, normalizedIntensity, incidenceCosine, distanceSquaredM) {
  return fluxLm * normalizedIntensity * incidenceCosine / distanceSquaredM;
}
export function circularGroundLux(radiusM, separationM, downwardLm, exponent = SYNTHETIC_DOWN_EXPONENT) {
  const distanceSquaredM = radiusM ** 2 + separationM ** 2;
  const cosine = separationM / Math.sqrt(distanceSquaredM);
  // The receiving plane contributes one more cosine than the emitting beam.
  return downwardLm * ((exponent + 1) / TAU) * cosine ** (exponent + 1) / distanceSquaredM;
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
  if (![radiusM, lampHeightM, receiverHeightM, downwardLm, exponent].every(Number.isFinite) || radiusM < 0 || downwardLm < 0 || exponent < 0) throw new Error('Invalid direct illuminance geometry or output');
  const separationM = lampHeightM - receiverHeightM;
  if (radiusM === 0 && separationM === 0) throw new Error('Receiver coincides with point emitter');
  if (separationM <= 0) return 0;
  return circularGroundLux(radiusM, separationM, downwardLm, exponent);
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

export function resolvePhotometry(fixture) {
  if (fixture.directReference === undefined) return fixture;
  const { directReference, ...lamp } = fixture;
  const downwardLm = TAU * referenceIntensityCd(directReference);
  const upwardLm = lamp.wattage * lamp.efficacyLmW * lamp.ufr;
  const flux = downwardLm + upwardLm;
  const efficacyLmW = flux / lamp.wattage;
  if (!(efficacyLmW > 0 && efficacyLmW <= 683 && upwardLm / flux < 1))
    throw new RangeError('Reference implies inconsistent output. Check lamp power, direct lux and distances.');
  return { ...lamp, efficacyLmW, ufr: upwardLm / flux, downExponent: 0 };
}
