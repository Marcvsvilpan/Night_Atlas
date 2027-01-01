# How well does one lamp reading predict light elsewhere?

This pilot tests **direct horizontal illuminance in lux** for a single lamp at stable full output, with an unobstructed view of the source. The question is whether one local reading improves predictions at other positions and whether the simpler beam shape helps. The same design can be used for a later evaluation on new sites. This document contains no new observations.

## First session

1. Copy [ground-pilot.csv](ground-pilot.csv) for one lamp and session. Use a location with permission, a known lamp height, stable surroundings and accessible positions. Leave a position unmeasured if inaccessible and record the reason. Avoid modifying public lights.
2. Assign a site, lamp and session ID. Save the scene JSON, code revision, meter identity, calibration record, range and resolution, lamp settings and their sources, output state, weather, obstructions, surface conditions and a sketch of the geometry. Keep a copy of the unedited meter records. Distinguish manufacturer specifications from Night Atlas defaults.
3. Set the meter horizontal at a fixed height, for example 1 m. Measure horizontal distances from the point directly below the emitting centre. Record lamp and meter elevations relative to the same local datum, including any slope. Record the actual azimuth of each transect. Try directions A and B roughly 90 degrees apart relative to the fixture to expose asymmetric beams.
4. Use the 5 m position on transect A as the only calibration position. Average its three valid repeats into one input. Predict at 3, 8, 12 and 20 m on both transects. These distances are starting points for the pilot. Adjust them before evaluation if the pilot shows that they exceed the meter range or available space. The sheet has space for 27 triplets, covering one reference and eight test positions.
5. Measure the position geometry first. After the reference reading, save all model predictions and the reference inputs with a timestamp before collecting or revealing the test readings. Keep the test positions out of every parameter fit. Alternate or randomize the order of test positions so movement away from the lamp does not always coincide with later times. Keep actual UTC times in the sheet.

## Measure the same quantity as the model

The meter reads light from many directions. A lamp-on minus lamp-off difference can still include reflections caused by that lamp. For this direct-only pilot, try a small matte screen between the source and meter, just large enough to shade the full sensing area from the entire lamp while leaving other directions as clear as possible. Keep the meter still and avoid casting additional shadows. The screen method is an adaptation of [IEA SHC guidance on direct and diffuse measurements](https://task50.iea-shc.org/Data/Sites/1/publications/Technical_Report_T50_D3_final.pdf#page=64).

Take an uncovered reading, then a shaded reading, then an uncovered reading at equal time intervals after the meter settles. One triplet estimates direct lux as

    y = (open_before_lx + open_after_lx) / 2 - shaded_lx

In the pilot, repeat with different screen sizes and check the signal when the screen is moved just beside the lamp direction. Record how much surrounding light the screen removes and how much the two open readings drift. If these effects are too large for the desired tolerance, improve the setup before evaluation. Do not use total light as a substitute for direct light. Keep signed differences, including negative values from noisy measurements.

Use the meter's calibration, angular and spectral response, repeatability, levelling, geometry, drift and screening effects to estimate uncertainty. Record shared errors separately. Three repeats do not reduce the same meter's calibration error. See [CIE guidance on illuminance meters](https://www.cie.co.at/publications/characterization-performance-illuminance-meters-and-luminance-meters) and [NIST guidance on measurement uncertainty](https://www.nist.gov/pml/nist-technical-note-1297/nist-tn-1297-appendix-d2-identification-uncertainty-components).

## Make three predictions

The original protocol uses exponent 1.7 for A and B. Choose the following version **before collecting the test readings** and preserve that choice with the prediction file. To test the current planner, pass `--planner` when saving predictions. This sets exponent 1 for A and B. C uses the same constant-intensity calibration in both versions.

Use the exact meter position and height for each prediction. The [ground photometry functions](../../js/model/ground-photometry.js) calculate the direct term. In the formulas below, r is horizontal distance, h is lamp elevation minus meter elevation, and R is the straight-line distance. Both h and R must be positive. The subscript 0 denotes the reference position. Use unrounded values throughout.

    R = sqrt(r² + h²)
    F = rated watts × efficacy in lm/W × (1 - nominal upward fraction)
    A = F × (n + 1) × (h/R)^(n + 1) / (2πR²)
    B = A × y₀ / A₀
    C = y₀ × (R₀/R)^3 × h/h₀

- **A, nominal lamp**, uses the chosen cosine-power beam and no meter data.
- **B, scaled beam**, uses the same reference as C while keeping the chosen angular profile. This comparison separates calibration from changing the beam shape.
- **C, uniform downward intensity**, uses the app's direct reading option. Enter the reference mean, horizontal distance and vertical gap in the lamp inspector. Preserve the original settings for A.

### Where do the two calibrated beams disagree most?

This adapts the distance comparison in the original research plan to the new cosine beam. For the same vertical gap at both points and $x=R/R_0>1$, both models start at $y_0$. The constant-intensity beam falls as $x^{-3}$ and the cosine beam as $x^{-4}$. Their difference is

$$
C-B=y_0\frac{x-1}{x^4},\qquad
\frac{d(C-B)}{dx}=y_0\frac{4-3x}{x^5}.
$$

The derivative changes from positive to negative at $x=4/3$. For a reference 5 m horizontally from the lamp and a 7 m vertical gap, the largest absolute difference occurs at a horizontal distance of $\sqrt{(5^2+7^2)(4/3)^2-7^2}=9.09$ m, rounded. The gap there is $27y_0/256$, about 10.5% of the reference. This is the prediction with `--planner`. The original exponent 1.7 gives 8.75 m for the same setup.

The maximum locates a useful comparison in an ideal level scene. Include measurement uncertainty and available positions in the actual plan. Preserve previously chosen test positions when scoring a session.

### Check the reference

Check that B and C reproduce the reference by construction. Exclude it from every score, including A. A nonpositive or unresolved reference, invalid geometry or rejected lamp calibration makes the comparison unavailable. Log these failures. Keep the same eligible positions for all three models.

## Run the pilot from the repository root

Use a copy of the CSV. Keep the original header, IDs and row order. For an inaccessible position without known geometry, record the reason in the session log and remove its rows before freezing. Preserve the original plan alongside the sheet.

1. Fill in the identification and geometry columns on **every** row. Record actual azimuth in degrees clockwise from north. Use the same measured geometry for the three repeats at each position. Keep phase set to `pilot`.
2. Fill the three UTC and three illuminance cells on the calibration rows only. Use UTC timestamps such as `2026-12-15T17:01:05Z`. Use plain decimal numbers with a period. Record exclusions in `exclusion_reason`. Complete the calibration metadata and leave all test readings and test times blank.
3. Save the predictions. The final three arguments are watts, lumens per watt and nominal upward fraction. These example values are app defaults. Use measured or documented settings when available and record their origin.

       node scripts/cli/ground-pilot.mjs predict session.csv predictions.json 120 130 0.14

   For a new test of the current planner, use the following command instead. The forecast records `inputs.lamp.downExponent` and the score reports `nominalExponent`.

       node scripts/cli/ground-pilot.mjs predict session.csv predictions.json 120 130 0.14 --planner

4. Archive the prediction file and the initial sheet. The tool refuses to overwrite a prediction file. Fill the test readings, UTC times, raw file references and any exclusions in the working sheet. Every missing test triplet needs a reason. Keep the calibration rows unchanged.
5. Generate the comparison, using a fresh output filename for each session.

       node scripts/cli/ground-pilot.mjs score session.csv predictions.json > pilot-results.json

The tool interpolates the two open readings to the shaded reading time. With equal intervals this gives the arithmetic mean shown above. It retains signed estimates and open-reading drift. It reports nominal, scaledCosine and uniform errors for the same positions. The pilot uses all available unexcluded repeats. The script does not enforce a drift limit or infer whether shading was adequate. Apply and log the prespecified quality checks yourself.

The fingerprint detects changes to the model code, scoring script, prediction data, reference rows and planned test geometry. Archive the code revision with the study. Local timestamps and hashes alone cannot establish that test results were unseen. This pilot tool covers one lamp session, with no site-level confidence interval or pass verdict.

## Decide what counts as accurate

Run the pilot first. Then write down these choices before opening a new evaluation dataset.

| Decision | Fill in before evaluation |
| --- | --- |
| Intended use and lamp types | ___ |
| Distances, directions, output state and lighting conditions | ___ |
| Practical maximum mean absolute error, T in lux, and why it matters | ___ |
| Meter uncertainty, drift limits and screening checks | ___ |
| Required sites, sessions, minimum valid repeats and missing-data rules | ___ |
| Prediction version, input sources, timestamp and archived file locations | ___ |
| Confidence interval method, sampling unit and treatment of shared errors | ___ |

Choose T from the smallest difference that matters to the intended observing decision. If the measurement uncertainty is comparable to T, improve the setup or narrow the claim. Use the pilot variation across sites to plan how many new sites are needed for a useful interval. The existing Moscow records and any sites used to choose the model or protocol belong to development.

For each test position average the valid triplets. For each model compute the signed error as prediction minus measurement. Report mean absolute error (MAE) in lux, mean signed error (bias), root mean square error (RMSE) and the fraction of positions within a prespecified absolute tolerance. Avoid percentage error near zero. Show errors by distance and direction so a good average cannot hide a weak region.

Average position errors within each session, then sessions within each site, then weight sites equally. Apply absolute value or squaring before averaging, and take the RMSE square root at the end. Compare models on matched sites using MAE(A) minus MAE(C) and MAE(B) minus MAE(C). Positive differences favor C.

For enough independent sites, resample whole sites together with their lamps, sessions and models for a 95% interval. Use the same sampled sites for each model in a comparison. Assess shared calibration and systematic effects separately and show if they change the conclusion. A single site yields a descriptive result only. Report the number of sites separately from repeat readings.

- Support the specified use when the upper uncertainty bound for MAE is at or below T.
- Report a miss when the lower bound exceeds T.
- Report an inconclusive result when the interval crosses T, uncertainty is unresolved, or independent replication is inadequate.

To claim C improved on B, the paired improvement interval should lie above zero. A model may improve on the other models and still miss T.

## Report the result

“Across ___ new sites, ___ lamps and ___ test positions, model ___ predicted direct horizontal illuminance at ___–___ m with MAE ___ lx (95% interval ___ to ___), bias ___ lx and RMSE ___ lx. The practical tolerance was ___ lx. We excluded ___ positions for ___.”

Plot measured versus predicted lux with a line of equality, and signed errors versus distance split by direction. Publish anonymized observations, exclusions and predictions together.

## Separate follow-up for sky radiance

The [sky field protocol](README.md) covers controlled lighting contrasts. That tool uses the earlier surface-glow/2-field calculation. Test surface-glow/5-rayleigh explicitly before attributing a field result to the current map. Compare changes at fixed pointing with matched spectrum, angular response, exposure and background treatment. Report radiance errors in W m⁻² sr⁻¹. The ground-light pilot cannot establish total-sky accuracy or astronomical visibility.
