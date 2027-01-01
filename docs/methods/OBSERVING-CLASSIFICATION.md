# Observing opportunity contract, version 1

The [current visual forecast](OBSERVING-MAP.md#visual-forecast) uses the difference between a stellar limit and a target magnitude. The general classifier below supports separate studies with an explicit criterion, such as a minimum signal-to-noise ratio. Both use the same rule for the margin around the threshold. Satellite radiance and the three planning conditions do not enter either decision.

## Classifier inputs and outputs

Call classifyOpportunity with altitudeDeg, obstruction (the scene geometry result), prediction, criterion, missingInputs, unsupportedReason, and inputQualityFlags. Prediction is { value, units, modelVersion, range? }; criterion is { threshold, margin, units, basis }. Both threshold and nonnegative margin must be explicitly chosen for the equipment and object regime. Metrics must increase with detectability; `stellarSnr` supplies dimensionless SNR (units string SNR). Magnitude changes from compareBackgrounds alone cannot establish detection. Reject missing total background and incompatible instrument/passband/object regimes upstream using missingInputs or unsupportedReason. Never substitute lamp-only radiance for total background.

Optional range is { lower, upper, mode, provenance }. Mode is uncertainty-interval or sensitivity-range; finite bounds must contain the prediction. Provenance must document source and assumptions. An uncertainty interval must have a defensible derivation upstream; sensitivity envelopes are never confidence intervals. No probability or confidence percentage is returned.

Output always contains status, explanation, primaryLimitingFactor, limitingFactors, criterion, continuousMetric, metricUnits, uncertaintyMode, and modelVersion (observing-opportunity/1). Additional fields preserve predictionModelVersion and inputQualityFlags. Flags describe input quality separately and do not vote on status. Factor ordering is deterministic; the primary factor is the first, or null for Favorable.

Strict precedence:

1. Blocked: altitude at or below zero, or known building obstruction, even with missing/invalid predictions.
2. Unassessed: missing inputs, unsupported regime, unavailable obstruction assessment, invalid criterion or interval.
3. Unfavorable: upper bound (or point) strictly below threshold minus margin.
4. Borderline: remaining interval/point touches the closed margin band, including equality or criterion straddling.
5. Favorable: point and supplied lower bound strictly exceed threshold plus margin.

The margin takes precedence over a raw below-threshold comparison: a point just below threshold but inside the margin is Borderline. No interval means explicit point-estimate wording, not implied certainty. Sensitivity bounds classify conservatively but remain uncalibrated.

## Interpreting a saved forecast

In a new scene, read `results.forecast`. For Polaris and the point-source approximation to planets, subtract the target magnitude from the stellar limit. A margin above +0.5 mag gives **Within stellar limit**. Below −0.5 mag gives **Beyond stellar limit**. The interval between them, including both endpoints, gives **Near stellar limit**. This half-magnitude band is a planning choice. A detection probability would require independent observations.

Obstruction and the horizon take precedence. Unsupported conditions can leave a target unassessed. Messier objects get catalogue photometry only. Where both apparent axes are available, the planner also gives mean surface brightness for a uniform ellipse. A total magnitude cannot establish detection of an extended object.

Earlier files also report `target-visibility/1` as a separate moonless comparison. Its labels for Polaris are **Visible in model**, **Too faint in model** and **Borderline**. It leaves extended objects uncertain. The planner shows the forecast that includes supported moonlight.

## Retired labels

Section 2.3 of the [earlier Moscow study](../methods/SCIENTIFIC_CORRECTIONS.md) described these classes.

| Satellite radiance, nW cm^-2 sr^-1 | Retired label and claim |
| --- | --- |
| < 5 | Класс 1 (Низкий): natural background, suitable for astronomical observing |
| 5–15 | Класс 2 (Средний): noticeable horizon glow |
| 15–50 | Класс 3 (Высокий): strong glow, newspaper text readable |
| > 50 | Класс 4 (Экстремальный): dazzling brightness, complete night-vision disorientation |

These claims do not establish telescope visibility and must not map to opportunity statuses. Historical ranges do not specify shared-edge ownership. Retain satellite measurements only as contextual radiance with units and provenance. Historical district statistics remain withdrawn. The current forecast uses 6.5 mag as an assumed zenith reference, then adjusts it for sky brightness, differential extinction and effective aperture.

## Validation requirements

Synthetic regression fixtures in tests/astronomy/test_opportunity.mjs use altitude 40°, threshold SNR 5, margin 0.5, and synthetic provenance. No random seed is needed. Boundary comparisons are exact; fixtures establish deterministic logic, not physical accuracy. Run npm test and npm run test:astronomy.

Before empirical claims, collect matched equipment/passband/aperture/exposure, total sky background, source flux, image quality, geometry and time, detection decision protocol, and held-out detections/non-detections. Validate completeness and false positives separately across object regimes. Record selection effects, systematic errors and provenance for interval construction; never reinterpret parameter sensitivity as calibrated uncertainty. Visual and extended-object regimes require their own evidence. No universal magnitude cutoff is authorized by this contract.

## Optional calibrated visual limit

If a scene supplies `observing.visualCalibration`, replay also computes `results.visualLimit` using the observer's reference and total V-band sky brightness. This optional calculation assumes the threshold stellar flux scales with the square root of background and applies differential atmospheric extinction. Equipment, eyesight and adaptation must match the reference. Supply the measured sky for the actual pointing and time. Changing scene lamps does not change that measurement.

## Historical research comparison

The earlier star-limit panel used research-visual-limit/4 as a hypothetical naked-eye sensitivity calculation. It assumes a 21.7 mag/arcsec2 natural sky, a 6.5 mag zenith stellar reference, a 7 mm pupil, square-root background scaling and differential extinction. The lamp term is monochromatic 555 nm radiance. Optional regional input must be compatible 555 nm directional radiance in W m-2 sr-1, excluding local lamps. VIIRS DNB and broadband V-band values cannot be entered directly. With no input, the regional term is set to zero. Moonlight and twilight are unsupported. The result is not an object-detection classification; field validation and visual adaptation measurements are required.
