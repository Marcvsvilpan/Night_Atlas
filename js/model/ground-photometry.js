const TAU = 2 * Math.PI;
export const SYNTHETIC_DOWN_EXPONENT = 1.7;
export const DIRECT_GROUND_FIELD_VERSION = 'direct-ground/2-field';

export function cosinePowerIntensity(fraction, exponent, cosine) {
  return fraction * (exponent + 1) * cosine ** exponent / TAU;
}

export function horizontalIlluminance(fluxLm, normalizedIntensity, incidenceCosine, distanceSquaredM) {
  return fluxLm * normalizedIntensity * incidenceCosine / distanceSquaredM;
}
// Horizontal receiver under a vertical cosine-power emitter in open space.
export function circularGroundLux(radiusM, separationM, downwardLm, exponent = SYNTHETIC_DOWN_EXPONENT) {
  const distanceSquaredM = radiusM ** 2 + separationM ** 2;
  const cosine = separationM / Math.sqrt(distanceSquaredM);
  return horizontalIlluminance(downwardLm, cosinePowerIntensity(1, exponent, cosine), cosine, distanceSquaredM);
}

// Field receiver: heights are in one documented vertical datum, not mounting
// height substituted for lamp-to-sensor separation. Direct light only.
export function directHorizontalLuxAt({ radiusM, lampHeightM, receiverHeightM, downwardLm, exponent = SYNTHETIC_DOWN_EXPONENT }) {
  if (![radiusM, lampHeightM, receiverHeightM, downwardLm, exponent].every(Number.isFinite) || radiusM < 0 || downwardLm < 0 || exponent < 0) throw new Error('Invalid direct illuminance geometry or output');
  const separationM = lampHeightM - receiverHeightM;
  if (radiusM === 0 && separationM === 0) throw new Error('Receiver coincides with point emitter');
  if (separationM <= 0) return 0;
  return circularGroundLux(radiusM, separationM, downwardLm, exponent);
}

export const radians = degrees => degrees * Math.PI / 180;
