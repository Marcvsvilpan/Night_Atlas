# When does calibration direction matter for streetlight illuminance?

Mark Vilpan  •  Moscow, Russia  •  16 December 2026

### Abstract

Given the geometry, one direct illuminance reading fixes the intensity of a point source along a single ray. How well does that reading predict illuminance along another ray? At two Moscow sites, readings fell sharply between 5 and 20 m. At Troparyovo the default Night Atlas model nearly reproduced the 20 m mean despite overestimating the 5 m mean more than fivefold. Neither field session sampled a second direction. To isolate direction, I used a published angular intensity table for one streetlight and compared predictions from a 5 m reference on the same or a perpendicular path. Across 144 path pairs at 8 and 12 m, matching the path reduced mean absolute error from 4.16 to 2.09 lx under a constant-intensity model. It increased error for 30 pairs. For a given path pair and radius, the gap between the two mean absolute errors equals the overlap length of the predicted and target illuminance intervals. When they overlap, matching helps only if the brighter path stays brighter. These results explain how a calibration can fail even with exact geometry and noiseless readings. They describe one fixture and leave the frequency of such failures in Moscow open.

*Keywords   illuminance, street lighting, photometry, angular distribution, calibration, light pollution*

### 1   Why one good prediction can mislead

At the edge of a park, an observer can move away from a streetlight or walk around it. A map that draws circular contours around the lamp treats the second movement as irrelevant. That assumption matters when someone uses a single meter reading to estimate the light reaching a nearby observing position.

Night Atlas is a tool for comparing urban observing sites. It grew out of a study of satellite imagery and light pollution in Moscow. At ground level, a puzzling result emerged. The default model predicted 0.645 lx at a station where the mean reading was 0.633 lx. Only 15 m closer to the lamp, the same model predicted 44.66 lx where the meter recorded 8.2 lx. What information had the apparently successful prediction missed?

Field comparisons have shown that discrepancies between lighting software and measured illuminance vary with fixture and location [1]. Spatial reconstruction can use several measured points [2]. Here the measurement budget is deliberately smaller. Each prediction uses just one calibration position. The question is how much it matters which position supplies that reading.

Consider two paths at right angles to each other. To predict the light 12 m along one path, should the observer calibrate at 5 m along that same path? This seems reasonable if the brighter side of a fixture stays brighter as distance increases. A beam aimed across a road could violate that assumption. I test it by exchanging the two calibration readings while keeping the target positions and the prediction rule fixed.

## 2   Two sites, six station comparisons

Each site contributed one evening of observations [3]. The 5 and 20 m stations lay on one line extending from an 8 m lamp. The horizontal sensor was 1 m above ground. In all three pairs per site, the near reading preceded the tree-shielded far reading by ten minutes.

**Table 1.  All recorded horizontal illuminances, in lux**

| Site and date | Quantity | Pair 1 | Pair 2 | Pair 3 | Means |
| --- | --- | --- | --- | --- | --- |
| Troparyovo, 29 Nov | Direct | 8.2 / 0.7 | 8.2 / 0.6 | 8.2 / 0.6 | 8.20 / 0.63 |
| Leninsky, 30 Nov | Total | 8.2 / 0.8 | 7.8 / 0.7 | 8.1 / 0.7 | 8.03 / 0.73 |

*Each cell lists 5 m / 20 m. Both dates are in 2026. Pairs began at 17:00, 17:25 and 17:50 in Coordinated Universal Time. The displayed means retain an extra decimal for comparison.*

The mean drop was 7.57 lx at Troparyovo and 7.30 lx at Leninsky. Troparyovo reports direct light, although the transcription does not describe how the lamp was isolated. Leninsky reports total light, which includes any reflections and other sources. Only the Troparyovo readings enter the single-lamp comparison.

### 2.1   What can one calibration correct?

I recalculated the Troparyovo predictions using the Night Atlas 2.7.0 equations [4]. The default model assumes a downward flux of 13,416 lumens and a cosine-power beam with exponent 1.7. Those defaults describe an assumed source. The two calibrated alternatives use the same 5 m mean, allowing the shape of the beam to vary while holding the reference reading fixed.

**Table 2.  Retrospective predictions at Troparyovo**

| Model | 5 m (lx) | 20 m (lx) | 20 m error (lx) |
| --- | --- | --- | --- |
| Default cosine beam | 44.656 | 0.645 | +0.012 |
| Scaled cosine beam | 8.200 | 0.119 | −0.515 |
| Uniform intensity | 8.200 | 0.549 | −0.085 |

*Signed error equals prediction minus the mean of the displayed 20 m readings. The calibrated models match 5 m by construction. Both stations were known when these models were compared.*

### 2.2   How much can rounding explain?

The record rounds upward to 0.1 lx. A displayed value d therefore places the unrounded value above d − 0.1 and at most d. Applying these limits to the station means puts the far-to-near ratio between approximately 6.50% and 7.82%. The uniform model gives 6.69% and the cosine model 1.45%. Rounding alone cannot reconcile the cosine prediction with this ratio.

This range describes display rounding only. The log also lists standard uncertainties of 0.3 and 0.1 lx at the near and far stations. The original instrument files were unavailable. Time, shielding and position changed together, so this comparison cannot identify the actual beam shape.

## 3   Separating distance from direction

For an unobstructed point source, let r be horizontal distance, h the vertical gap, R the slant distance and θ the angle from downward vertical. Let φ denote azimuth around the lamp. The photometric distance law [5] gives the illuminance E on a horizontal surface for luminous intensity I in the receiver’s direction.

> `E = I(θ, φ) cos θ / R² = I(θ, φ) h / R³,     R = √(r² + h²)`   (1)

One reading determines I along one ray. Predicting along a second ray requires an assumption about the source. If intensity varies as cosⁿ θ along a path and h is fixed, the prediction P at radius r from a 5 m reference is

> `P(r) = E(5) × [R(5) / R(r)]^(3 + n)`   (2)

The primary model assumes constant intensity (n = 0). The sensitivity analysis sets n = 1.7. Both scale factors are positive and equal across paths at matched geometry. They preserve the ordering of the two 5 m readings, even if the actual ordering changes farther away.

### 3.1   A lower bound for a circular prediction

At equal radius and height, an azimuth-independent model using a common calibration must give the same prediction p for two illuminances x and y. The triangle inequality gives a sharp lower bound on its mean absolute error.

> `(|p − x| + |p − y|) / 2  ≥  |x − y| / 2.`   (3)

Every p between x and y attains this bound. More precise calibration of a shared intensity cannot remove the discrepancy between the two directions.

### 3.2   When does matching the path help?

Let a and b be predictions from the two 5 m references and x and y the corresponding target values. Matching assigns a to x and b to y. Crossing swaps them. Define gain G as crossed minus matched mean absolute error at a given radius.

> `G = (|b − x| + |a − y| − |a − x| − |b − y|) / 2.`   (4)

Suppose a ≥ b. The function f(t) = (|b − t| − |a − t|) / 2 is constant below b and above a, with slope 1 between them. Thus G = f(x) − f(y) is the signed length of the overlap between the prediction interval and the target interval. Relabeling the paths covers a < b. When the overlap has positive length, matching helps if the orderings agree and hurts if they differ. Zero overlap gives a tie.

## 4   A streetlight with a changing beam

To examine direction with geometry held fixed, I used the manufacturer’s angular intensity table for one Signify DigiStreet streetlight [6]. This asymmetric fixture serves as a case study. The Moscow lamps were not identified by model. All values in Sections 4 and 5 are calculated.

### 4.1   Calculation and comparison

I set h = 7 m, assumed zero tilt and excluded reflections and obstructions. For each horizontal direction in the file, I interpolated linearly between neighboring candela values at θ = arctan(r/h), then applied Equation 1. I used the 5 m value to predict at 8 and 12 m. Neither target entered the calibration. Both radii come from the pilot design.

Along the 0° and 90° planes, labeled X and Y, X is brighter at 5 and 8 m. At 12 m, Y is brighter. Both models in Equation 2 still put X first.

![Figure 1.  The brighter path switches between 8 and 12 m.](direction-switch.png)

**Figure 1.  The brighter path switches between 8 and 12 m.**

*The lines connect three sampled radii. They do not locate the exact crossing. The X and Y paths share a vertical gap of 7 m. Values are rounded for display.*

**Table 3.  Error from matching or crossing the two 5 m references, n = 0**

| Radius | Prediction X / Y | Matched error | Crossed error | Gain |
| --- | --- | --- | --- | --- |
| 8 m | 13.842 / 11.439 | 0.734 | 1.669 | +0.935 |
| 12 m | 6.201 / 5.125 | 2.858 | 2.345 | −0.513 |
| Both radii | — | 1.796 | 2.007 | +0.211 |

*All entries after radius are in lux. Each error is the average absolute error across the two paths. The final row weights the two radii equally.*

At 12 m the target interval runs from 0.999 to 5.638 lx. The predictions span 5.125 to 6.201 lx. Their overlap is 0.513 lx, and the ordering is reversed. Matching therefore costs 0.513 lx. A single shared prediction would face a minimum error of 2.320 lx at this radius, by Equation 3.

## 5   Does the choice of axes drive the result?

The 0° and 90° example could be unusual. I therefore rotated the path pair through the full horizontal grid in 2.5° steps. Each starting azimuth φ was paired with φ + 90° modulo 360°. Omitting the duplicate 360° plane left 144 pairs. Each direction appears twice, once in each role. The sweep describes one optical design, so the cases are dependent.

For each pair I averaged the two directional errors at each radius, then weighted 8 and 12 m equally. Positive gain favors matching. Absolute gains no larger than 0.0000000001 lx count as numerical ties. The comparison uses unrounded values throughout.

**Table 4.  Mean absolute errors and directional comparisons across the angular grid**

| Beam | Radius | Matched (lx) | Crossed (lx) | Gain (lx) | Better / tie / worse |
| --- | --- | --- | --- | --- | --- |
| Uniform | 8 m | 1.983 | 5.139 | 3.156 | 104 / 30 / 10 |
| Uniform | 12 m | 2.204 | 3.177 | 0.973 | 66 / 40 / 38 |
| Uniform | Both | 2.094 | 4.158 | 2.064 | 100 / 14 / 30 |
| Cosine 1.7 | Both | 2.974 | 4.150 | 1.176 | 84 / 20 / 40 |

*Counts refer to matched predictions relative to crossed predictions. Each row sums to 144. The last row changes only the assumed angular decay in Equation 2.*

![Figure 2.  Matching the path helps at some starting azimuths and hurts at others.](orientation-sweep.png)

**Figure 2.  Matching the path helps at some starting azimuths and hurts at others.**

*Each curve shows gain averaged over 8 and 12 m. The horizontal axis is the first path’s azimuth in the fixture coordinate system. The point at 360° repeats 0° only to close the plot.*

For the uniform model, the brighter path reversed relative to 5 m in 30 pairs at 8 m and 56 pairs at 12 m. Only 10 and 38 pairs, respectively, suffered a strict loss from matching. The remaining reversals produced ties because the prediction and target intervals did not overlap in positive length.

Matching improved average accuracy under both exponents. For the paths in Figure 1, the result depended on the exponent. With n = 1.7, its two-radius gain changed from +0.211 to −0.238 lx. One conveniently oriented test could therefore support the wrong conclusion about the fixture as a whole.

## 6   What one measurement can support

What if the observer chooses either 5 m reference with equal probability? The expected error is the midpoint of the matched and crossed errors. For the uniform model this gives 3.126 lx. Matching lowers that expectation by 1.032 lx, half the gain against deliberately crossing paths.

For this fixture, the preferable path on average is the one leading to the target. For a map of an entire park, however, a single reading cannot reveal a reversal. Measuring a second bearing at the same radius gives a direct check on circular contours. Equation 3 quantifies what they must miss.

### 6.1   A field test that could overturn the result

A follow-up could sample two new lamps per site along perpendicular paths at 5, 8 and 12 m. At each position, three sequences would bracket a shaded reading with two open readings. Subtracting the shaded value from the interpolated open value estimates direct light. A pilot would check screen size, drift and meter response.

The observer would save predictions before measuring the four targets and reverse visit order across lamps. Consistently negative gains would challenge the same-path recommendation. If plausible measurement errors change the sign, the result would remain inconclusive.

### 6.2   Scope and reproducibility

The angular analysis covers one fixture in idealized conditions. The field records cannot separate the effects of trees, source output and time. Horizontal lux also cannot determine how faint a star is visible. The accompanying code reproduces the field arithmetic, the angular sweep and the interval identity from the included data.

### References

[1] J. C. Medina, K. A. Avrenli and R. F. Benekohal. Field and software evaluation of illuminance from LED luminaires for roadway applications. Transportation Research Record, 2384, 55–64 (2013). [doi.org/10.3141/2384-07](https://doi.org/10.3141/2384-07)

[2] Q. Yao, H. Wang, J. Uttley and X. Zhuang. Illuminance reconstruction of road lighting in urban areas for efficient and healthy lighting performance evaluation. Applied Sciences, 8(9), 1646 (2018). [doi.org/10.3390/app8091646](https://doi.org/10.3390/app8091646)

[3] M. Vilpan. Night Atlas field record, Troparyovo and Leninsky, 29–30 November 2026, Tables 1 and 3b. Transcribed observations. Ground readings are reproduced in Table 1 and observations.json.

[4] M. Vilpan. Night Atlas, version 2.7.0 (2026). Ground photometry module and conditional field comparison. Numerical inputs and calculations are included in reproduce.mjs.

[5] International Commission on Illumination. Photometric distance law. International Lighting Vocabulary. [cie.co.at/eilv/912](https://cie.co.at/eilv/912)

[6] Signify. Philips DigiStreet BGP761 LED84-4S/740 I DM10 DGR 62 S. Product 910925866496, test LVE1603230, issued 18 December 2017. Type C intensity data retrieved 15 December 2026. [Manufacturer photometry archive](https://api.microservices.signify.com/api/configurator/v2/getPhotometricAssets/ies?id=910925866496&locale=en_AA)

*Assistance disclosure. OpenAI Codex helped develop the directional comparison, derive and check the mathematics, write the analysis code, and draft and format this manuscript. The November readings come from the author’s field record.*
