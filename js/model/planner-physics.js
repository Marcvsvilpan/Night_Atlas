// The planner's equations, independent of map coordinates, sampling and UI.
// Use lumens for ground lux and radiant watts for sky radiance. At 555 nm
// the same directional laws apply to both, with 683 lm per radiant watt.
export const PLANNER_SKY = 'surface-glow/5-rayleigh';
export const COSINE_BEAM = 1;
export const UNIFORM_BEAM = 0;
export const LM_PER_W_555 = 683;
export const SLAB_HEIGHT_M = 8000;

// The cosine integrates to π over a hemisphere. A constant integrates to 2π.
// n = 1 for a diffuse emitter, n = 0 for uniform intensity. Older scenes
// and the field comparison can also supply their original exponent.
export function cosinePowerIntensity(flux, exponent, cosine) {
  return flux * (exponent + 1) / (2 * Math.PI) * cosine ** exponent;
}

// One inverse square and one projection, whether receiving light at a
// meter, a patch of pavement or a wall. Use unit area for light per m².
export function incidentLight(intensity, incidenceCosine, distanceM, areaM2 = 1, throughput = 1) {
  return intensity * Math.max(0, incidenceCosine) * areaM2 * throughput / distanceM ** 2;
}

export function diffuseIntensity(reflectedPower, outwardCosine) {
  return reflectedPower * Math.max(0, outwardCosine) / Math.PI;
}

// Rayleigh phase density per steradian. Its integral over the sphere is 1.
export function rayleighPhase(cosine) {
  return 3 * (1 + cosine ** 2) / (16 * Math.PI);
}

export function transmission(opticalDepth, airMass) {
  return Math.exp(-opticalDepth * airMass);
}

// At a point s metres along the sightline, r is the distance from the
// emitter. Attenuation applies on both legs. The result is per metre.
export function scatteredRadiancePerMetre(intensity, r, s, beta, phase) {
  return intensity / (r * r) * beta * phase * transmission(beta, r + s);
}

// Magnitudes use a logarithm. Add brightness in linear units first.
export const DARK_SKY_MAG = 21.7;
export const ZENITH_LIMIT_MAG = 6.5;
export const PUPIL_MM = 7;
export const STELLAR_MARGIN_MAG = .5;
const darkSkyCdM2 = 108000 * 10 ** (-.4 * DARK_SKY_MAG);

export function apertureGain(diameterMm, magnification) {
  const effectiveApertureMm = Math.min(diameterMm, PUPIL_MM * magnification);
  const gain = 5 * Math.log10(effectiveApertureMm / PUPIL_MM);
  return { effectiveApertureMm, magnification, gain };
}

export function extinctionMag(opticalDepth, airMass) {
  return 2.5 * Math.LOG10E * opticalDepth * airMass;
}

export function stellarBudget(lampRadiance, regionalRadiance, moonRatio, gainMag, airLossMag) {
  const lampRatio = LM_PER_W_555 * lampRadiance / darkSkyCdM2;
  const regionalRatio = LM_PER_W_555 * regionalRadiance / darkSkyCdM2;
  const skyRatio = 1 + moonRatio + lampRatio + regionalRatio;
  const brighteningMag = 2.5 * Math.log10(skyRatio);
  // Assume a threshold flux proportional to the square root of background.
  const skyLossMag = brighteningMag / 2;
  return { lampRatio, regionalRatio, moonRatio, skyRatio, gainMag, airLossMag, skyLossMag,
    skyMagArcsec2: DARK_SKY_MAG - brighteningMag,
    limitMag: ZENITH_LIMIT_MAG + gainMag - skyLossMag - airLossMag };
}
