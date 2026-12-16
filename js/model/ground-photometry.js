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

// A background-subtracted reading at full output fixes one intensity, in cd.
// Assume constant intensity over the lower hemisphere. The independently
// specified upward output is left alone. Never derive sky brightness from lux.
export function referenceIntensityCd(reference) {
  const { lux, radiusM, separationM } = reference ?? {};
  if (![lux, radiusM, separationM].every(Number.isFinite) || lux <= 0 || radiusM < 0 || separationM <= 0)
    throw new RangeError('Use positive direct lux and vertical separation, and a nonnegative horizontal distance.');
  const cd = lux * Math.hypot(radiusM, separationM) ** 3 / separationM;
  if (!(cd > 0 && Number.isFinite(cd * TAU))) throw new RangeError('Check the reading and distances.');
  return cd;
}

// Convert once at solver boundaries. Keep nominal electrical inputs and the
// raw observation intact in the saved scene for editing and replay.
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
