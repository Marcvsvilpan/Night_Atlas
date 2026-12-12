// Instrumental aperture-photometry model. Rates are detected electrons/s.
// Assumes independent noise, a fixed aperture, and a locally uniform background.
function finite(name, value, minimum, strict = false) {
  if (!Number.isFinite(value) || (strict ? value <= minimum : value < minimum)) {
    throw new RangeError(`${name} must be finite and ${strict ? 'greater than' : 'at least'} ${minimum}`);
  }
  return value;
}

function noiseModel(options) {
  const aperturePixels = finite('aperturePixels', options.aperturePixels, 0, true);
  const skyRate = finite('skyRate', options.skyRate, 0);
  const darkRate = finite('darkRate', options.darkRate ?? 0, 0);
  const readNoise = finite('readNoise', options.readNoise ?? 0, 0);
  const exposureS = finite('exposureS', options.exposureS, 0, true);
  // null means an effectively known background level. Otherwise this is the
  // effective number of independent pixels used to estimate its mean.
  const backgroundPixels = options.backgroundPixels ?? null;
  if (backgroundPixels !== null) finite('backgroundPixels', backgroundPixels, 0, true);
  const area = aperturePixels * (1 + (backgroundPixels === null ? 0 : aperturePixels / backgroundPixels));
  const noiseVariance = area * ((skyRate + darkRate) * exposureS + readNoise ** 2);
  if (!Number.isFinite(noiseVariance)) throw new RangeError('Noise variance overflow');
  return { exposureS, noiseVariance };
}

export function stellarSnr(sourceRate, options) {
  finite('sourceRate', sourceRate, 0);
  const { exposureS, noiseVariance } = noiseModel(options);
  const signal = sourceRate * exposureS;
  if (!Number.isFinite(signal)) throw new RangeError('Source signal overflow');
  return signal === 0 ? 0 : signal / Math.sqrt(signal + noiseVariance);
}

// sourceRate refers to flux enclosed by the chosen aperture, not total star flux.
export function limitingSourceRate(targetSnr, options) {
  finite('targetSnr', targetSnr, 0, true);
  const { exposureS, noiseVariance } = noiseModel(options);
  const signal = targetSnr * (targetSnr + Math.hypot(targetSnr, 2 * Math.sqrt(noiseVariance))) / 2;
  const rate = signal / exposureS;
  if (!Number.isFinite(rate)) throw new RangeError('Limiting source rate overflow');
  return rate;
}

// Same instrument, passband, throughput, aperture, and source encircled energy.
// skyRate must represent total measured background, not just artificial light.
export function compareBackgrounds({ referenceSkyRate, comparisonSkyRate, referenceExposureS, comparisonExposureS = referenceExposureS }) {
  finite('referenceSkyRate', referenceSkyRate, 0, true);
  finite('comparisonSkyRate', comparisonSkyRate, 0, true);
  finite('referenceExposureS', referenceExposureS, 0, true);
  finite('comparisonExposureS', comparisonExposureS, 0, true);
  const logBackgroundRatio = Math.log10(comparisonSkyRate) - Math.log10(referenceSkyRate);
  const logExposureRatio = Math.log10(comparisonExposureS) - Math.log10(referenceExposureS);
  const matchedDepthExposureS = referenceExposureS * 10 ** logBackgroundRatio;
  if (!Number.isFinite(matchedDepthExposureS) || matchedDepthExposureS <= 0) {
    throw new RangeError('Matched exposure outside representable range');
  }
  return {
    limitingMagnitudeChange: 1.25 * (logExposureRatio - logBackgroundRatio),
    matchedDepthExposureS,
    regime: 'sky-background-dominated',
    interpretation: 'Prediction under fixed instrument and image-quality assumptions; not measured completeness or attribution to artificial light.'
  };
}
