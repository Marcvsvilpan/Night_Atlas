# Night Atlas: A Field Evaluation of Prediction Accuracy

## 1. Introduction and Related Research

This applied study investigates how local artificial lighting and astronomical conditions affect visual observation planning at Troparyovo. Its main task is to measure the accuracy of Night Atlas predictions against independent field measurements. Telescope and binocular observations provide supporting evidence about practical observing conditions.

Artificial sky brightness depends on upward emission, surface reflection and atmospheric scattering (Aubé, 2015). Regional studies combine calculations with calibrated ground observations (Falchi et al., 2016; Duriscoe et al., 2018). The same principle guides this study: agreement must be tested using measurements of the quantity the application predicts.

Visual detection depends on contrast, angular size, equipment and observer adaptation (Crumey, 2014). Visibility notes therefore cannot establish radiance error. Radiance validation requires compatible spectral response, viewing direction and calibration (Hänel et al., 2018).

## 2. Aim and Research Questions

The aim is to quantify Night Atlas’s error in predicting changes in directional lamp sky radiance under documented conditions at Troparyovo. Direct ground illuminance is a separate, secondary validation endpoint when suitable measurements are available.

1. What bias and typical absolute error occur between predicted and measured lighting changes?
2. Does including saved ground and façade reflections reduce radiance error compared with the direct component alone?
3. Under which tested conditions are predictions sufficiently accurate for the intended use?

The primary outcome is an error estimate with measurement error bounds and a clearly stated range of applicability. It will not be a single percentage for the entire application. Planning preferences and telescope visibility are supporting information, not radiance validation endpoints.

## 3. Site and Equipment

**Site:** Troparyovo. **Supplied date:** “11.29,” provisionally 29 November. **Year:** ______. **Exact coordinates:** ______. **Observing times and UTC offset:** ______.

**Telescope:** aperture 150 mm; model, focal length, mount, eyepieces, magnifications and accessories: ______. **Binoculars:** model, aperture, magnification, field of view and support: ______. **Observer:** ______.

Radiance validation requires a calibrated directional spectroradiometer or an equivalently calibrated system. Its model, calibration record, spectral and angular responses, detection limit and error budget remain: ______. For ground validation, lux-meter model, calibration, cosine response and error budget remain: ______. No measurement equipment beyond the supplied telescope and binoculars is assumed to be available.

**Compatibility requirement.** The current sky calculation places all source power at 555 nm. Its field protocol supports line-integrated radiance only when independent source spectra establish a dominant 555 nm line within the stated measurement error budget. A narrow filter alone does not establish this match. Ordinary broadband lamps require a wavelength-dependent prediction integrated against the instrument response before their radiance can validate the application. Broadband camera, sky-meter or V-band values cannot be substituted directly.

If compatible radiance measurements cannot be obtained, sky-radiance accuracy remains unestablished. Valid lux measurements could still evaluate ground illumination separately.

## 4. Night Atlas Model and Methods

### 4.1 Scene and astronomy

This method follows the active code and documentation reviewed on 9 December 2026 (Night Atlas project, 2026). **Observing site** sets calculation coordinates; **Jump to place** moves the camera. The site, target and UTC instant determine the viewing direction and Sun and Moon positions. Altitude is measured above the geometric horizon; azimuth runs clockwise from true north.

Astronomy Engine 2.1.19 converts fixed J2000 catalogue directions to the equator of date and uses topocentric ephemerides for solar-system bodies. Refraction, fixed-target proper motion and stellar parallax are omitted. Saved astronomical elevation is zero; optional scene ground and observer heights are separate inputs.

The scene stores lamp positions, heights, power, efficacy, upward fractions, output fractions and switch states. Ground and façade rectangles store position, dimensions, bearing, reflectance at 555 nm and provenance. They remain geographically fixed when the observer moves. Ground is horizontal; façades are vertical, with bearing defining the outward normal. The bundled example is hypothetical and requires local survey inputs before site-specific interpretation.

Save a version 2 scene with its exact UTC instant, units, model versions and settings; reload to reproduce outputs. Legacy paired imports use the saved active configuration. The interface uses ten-minute steps from noon to noon UTC, so retain actual observation times separately and record their difference from the selected instant.

### 4.2 Lamp emission and reflection

For an enabled lamp, luminous flux and radiant power are

\[
\Phi_v=P\eta d_{\mathrm{lamp}}d_{\mathrm{configuration}}.
\]

\[
Q=\frac{\Phi_v}{683\ \mathrm{lm\,W^{-1}}}.
\]

P is electrical power (W), η is efficacy (lm W⁻¹), and each d is an output fraction applied once. Flux Φᵥ is in lm; radiant power Q is in W. Disabled lamps emit zero and retain their settings. Conversion assumes all light is at 555 nm; colour temperature does not alter it.

Upward emission is uniform over a hemisphere; downward emission follows a cosine-power distribution:

\[
I_{\uparrow}=\frac{Qu}{2\pi},\qquad
I_{\downarrow}(\theta)=\frac{Q(1-u)(n+1)}{2\pi}\cos^n\theta,\qquad n=1.7.
\]

Here u is the upward fraction and θ is measured from the downward vertical. Intensity is in W sr⁻¹. These profiles are assumptions, not measured fixture photometry.

Each surface has 4 × 4 equal-area cells. Incident power F and reflected intensity J are

\[
F=I(\boldsymbol{\ell})\max(0,-\mathbf N\cdot\boldsymbol{\ell})\frac{A}{R^2}e^{-\beta R}.
\]

\[
J(\boldsymbol{\omega})=\frac{\rho F}{\pi}\max(0,\mathbf N\cdot\boldsymbol{\omega})\quad[\mathrm{W\,sr^{-1}}].
\]

A is cell area (m²), R is lamp–cell distance (m), N is the unit surface normal, ℓ points from lamp to cell, and ω is the outgoing direction; both directions are unit vectors. Reflectance ρ gives reflected power ρF (W). Lambertian reflection decreases with angle from the normal.

Only one reflection is included. Saved façades block either side and reflect from the front. Optional saved buildings add obstruction without automatically adding reflection. An empty surface list represents no reflectors; older files without a surface field use the historical direct-only calculation.

### 4.3 Scattering and sky radiance

The atmosphere is a uniform 8,000 m slab with extinction coefficient β = τ / (8,000 m), in m⁻¹. Vertical optical depth τ is dimensionless; the public presets, 0.05 and 0.10, are assumptions unless supported by atmospheric evidence. Light from each lamp or reflecting cell scatters once toward the observer:

\[
L=\int_0^{s_{\max}}\frac{I_e(\mathbf d)}{r^2}\beta p(\mu)e^{-\beta(r+s)}V\,ds.
\]

The scattering point is s metres along viewing unit vector v and r metres from the emitter. Iₑ is emitted intensity, d is the unit emitter-to-scatterer direction, and μ = −d·v. V is one for a clear path and zero for a blocked path. Integration stops at the slab boundary or the first saved sightline obstruction.

The normalized scattering function combines 70% Rayleigh and 30% Henyey–Greenstein scattering:

\[
p(\mu)=0.7\frac{3(1+\mu^2)}{16\pi}
+0.3\frac{1-g^2}{4\pi(1+g^2-2g\mu)^{3/2}},\qquad g=0.6.
\]

The function has units sr⁻¹; its weights and g are fixed assumptions. Extinction is conservative scattering, with no separate absorption. Integration uses deterministic two-node Gaussian quadrature over 256 intervals in a logarithmic distance coordinate. The output is

\[
L_{\mathrm{lamps}}=L_{\mathrm{direct}}+L_{\mathrm{ground}}+L_{\mathrm{facade}}
\quad[\mathrm{W\,m^{-2}\,sr^{-1}}].
\]

This is the saved lamps’ contribution along the viewing direction. It excludes natural sky, lunar and twilight brightness, unsaved regional lights, clouds, terrain, unrepresented objects, repeated reflections and multiple atmospheric scattering. Satellite imagery provides context only.

Radiance requires target altitude ≥ 10°. Sources have no distance cutoff, although local geometry limits interpretation over long distances. A supported all-off scene gives zero; an empty lamp list or unsupported inputs give an unavailable result. Overlapping or poorly resolved patches can distort intercepted power; calculations exceeding a lamp’s emitted power are rejected.

### 4.4 Transmission and planning

For altitude h, Kasten–Young airmass X and transmission T are (Kasten & Young, 1989):

\[
X(h)=\left[\sin h+0.50572(h+6.07995)^{-1.6364}\right]^{-1},\qquad
T=e^{-\tau X(h)}.
\]

Use h in degrees, with the corresponding sine conversion. X and T are dimensionless. T describes atmospheric attenuation of target light and is reported only at h ≥ 10°; it is not a detection probability.

The interface checks three conditions independently: Sun altitude ≤ −18°, transmission ≥ 0.80, and Moon altitude < 0° or target–Moon separation ≥ 60°.

Export/replay retains a 0–3 score, awarding one point per condition:

\[
S=\mathbf1(h_{\mathrm{Sun}}\leq-18^\circ)
+\mathbf1(T\geq0.80)
+\mathbf1(h_{\mathrm{Moon}}<0^\circ\ \mathrm{or}\ \psi\geq60^\circ).
\]

The indicator is one when a condition is met; ψ is target–Moon separation. Lamp output does not affect the score. Below 10° the aggregate is withheld, distinguishing a target at or below the horizon from one above it but outside the supported range. These preferences do not guarantee visibility or absence of moonlight.

### 4.5 Ground illuminance and limits

Direct horizontal illuminance is calculated at the **first baseline lamp’s ground position for paired comparisons**, which may differ from the observer’s location. Each lamp contributes

\[
E_h=\frac{\Phi_v(1-u)(n+1)}{2\pi}\frac{\cos^{n+1}\theta}{R^2}\quad[\mathrm{lx}],
\]

R is lamp–receiver distance and cos θ = H/R, where H is mounting height. Sum all contributions. This open-ground reference excludes shadows and reflection; keep its position fixed across comparisons. The separate map preview can include building shadows and one diffuse façade bounce with assumed reflectance 0.4.

Surface transport uses mounting height; the historical direct-only reference places lamps at ground level. Isolate reflection using components of the same surface calculation. The separate provisional naked-eye estimate does not establish telescope or binocular detection. Numerical checks assess computation for specified cases; field accuracy requires compatible measurements.

### 4.6 Independent validation and error analysis

Use paired physical lighting states: baseline B and alternative A. Observe the same fixed sky direction with the same instrument response while documenting stable background, atmosphere and surface conditions. Compare alternative minus baseline to isolate the changed lamps’ contribution. Differencing removes only background that remains stable; unrelated lighting changes or drifting sky brightness invalidate the attribution.

Freeze the scene inputs, code version and predictions before examining evaluation measurements. If parameters are adjusted using observations, reserve separate sessions for evaluation. Repeated exposures within a session do not constitute independent sites or nights. Set the practical tolerance before evaluation: radiance ______ W m⁻² sr⁻¹; ground illuminance, if tested, ______ lx. The tolerance should reflect the intended use and instrument capability.

For pair i, let P denote prediction and Y calibrated measurement:

    Predicted change:  ΔPᵢ = P_A,i − P_B,i
    Measured change:   ΔYᵢ = Y_A,i − Y_B,i
    Residual:          eᵢ = ΔPᵢ − ΔYᵢ
    Bias:              mean(eᵢ)
    MAE:               mean(|eᵢ|)

Positive residuals mean the predicted change is more positive than the measured change. Bias describes systematic direction; mean absolute error (MAE) describes typical error magnitude. Calculate these separately for radiance and illuminance in their original units. Never pool them. A residual is the observed discrepancy, not proof that all error comes from the physical model.

Record each state’s standard measurement error u, meaning one standard deviation, and paired error correlation r. The error of the measured difference is

    u_Δ² = u_A² + u_B² − 2r u_A u_B.

Shared calibration errors may be correlated; do not assume r = 0 without justification. Include calibration, repeatability, background subtraction and alignment contributions. Propagate any spectral conversion error. Retain negative paired changes. Avoid percentage errors when the measured change is zero or near the measurement limit; percentage lighting changes require a positive baseline.

The existing field CLI reports eligible-pair residuals, bias, MAE and counts for separate tuning and evaluation sets. It does not supply session-level confidence intervals or a complete model-error budget. Report variation between independent sessions; estimate 95% confidence intervals by resampling whole sessions only when their number supports it, documenting the method and seed. With one session, report that session’s discrepancy and repeatability without claiming general accuracy.

Compare direct-only and reflection-inclusive MAE on the same eligible pairs, with identical mounting heights, obstruction and instrument averaging. A lower inclusive MAE supports including reflection for those cases. Examine residuals against altitude, lamp state and surface conditions; any identified cause requires a separate controlled test. Numerical refinement checks should establish that discretization is small relative to the field discrepancy.

## 5. Observation Procedure

1. **Check compatibility.** Confirm the year, site, instrument calibration and source spectrum. Survey lamps and reflecting surfaces, distinguishing measurements from estimates. Save the scene and its input provenance; agree feasible lamp-state changes with the operator.
2. **Freeze the comparison.** Select independent evaluation sessions and a practical error tolerance. Save predictions before viewing evaluation readings. Archive scene files, model versions, checksums, calibration and raw data. Keep detailed lamp and surface inventories in these files rather than duplicating them in tables.
3. **Match the measurement.** Fix the radiometer’s horizontal pointing and record field diameter and angular response. Compare with predictions averaged over that response and the exposure interval. The current CLI supports a uniform circular field and steady states; its entire field must remain at or above 10°. Its very strict saved-axis matching rule is a software consistency check, not achievable pointing accuracy. Record actual alignment error.
4. **Measure paired states.** Alternate baseline and alternative order between pairs, allow output to settle, and use non-overlapping exposure intervals. Record UTC start/end, lamp-state logs, optical depth evidence, cloud, haze, Moon conditions and surface wetness or snow. Use background checks before and after pairs. Repeat across independent sessions and flag changes that prevent a fair comparison.
5. **Measure ground light if feasible.** Place the lux sensor horizontally at the fixed first baseline lamp’s ground position and at the represented receiver height. Record exact position and any direct-light separation or background correction. The app predicts direct open-ground illuminance: a total reading containing reflections or obstruction effects is not a compatible direct measurement without a justified correction.
6. **Record visual observations separately.** Plan 20–30 minutes of dark adaptation and log actual duration. At fixed settings, repeat telescope and binocular assessments, alternating instrument order. Record magnification, direct or averted vision, visibility, detail and conditions. These records describe observing usefulness and do not determine radiance error.
7. **Evaluate.** Match every exposure to a saved prediction and retain actual timestamps. Record offsets from the app’s ten-minute time grid; use a matching exposure calculation or exclude materially mismatched cases. Report eligible and excluded pairs with reasons, then compute errors on the independent evaluation set.

## 6. Results

*Awaiting measurements.* Retain only the following collection tables. Use session, pair and exposure IDs to connect records; A and B identify alternative and baseline states. Record each state separately. Scene exports hold lamp and surface settings, coordinates, model versions and provenance. Calibration files hold response curves and error-budget details. Leave missing entries blank; a zero measurement is not a missing value.

**Table 1 · Exposure and scene record — inputs and field metadata.** Coordinates refer to the observer. File references also identify calibration, lamp-state logs, raw readings and background checks.

| Session / pair / exposure ID | State A or B | Target | Site latitude, longitude (°N, °E) | Actual UTC start–end | Prediction UTC / time offset (s) | Scene and measurement file references | Conditions / eligibility reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | |
| | | | | | | | |

**Table 2 · Application geometry and planning — outputs, except optical depth.** These diagnose observing conditions; they are not independent measurements. Actual beam direction and response remain in the exposure record.

| Exposure ID | Optical depth τ (input) | Target altitude / azimuth (°) | Sun / Moon altitude (°) | Target–Moon separation (°) | Transmission (0–1) | Planning score (0–3) / status |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |
| | | | | | | |

**Table 3a · Radiance validation — primary endpoint.** All radiances and u are in W m⁻² sr⁻¹. Predictions must match the spectral and angular response. Measured sky readings can contain stable background, which is removed by paired differencing; do not compare their absolute values directly with local-lamp predictions. Retain raw and corrected readings in the referenced files.

| Exposure ID | Predicted lamp radiance, including reflection | Predicted direct component | Calibrated measured sky radiance | Standard measurement error u | Pair correlation r / justification record |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
| | | | | | |

**Table 3b · Ground validation — complete only if compatible lux measurements are obtained.** E and u are in lx. Keep the reference fixed within each pair.

| Exposure ID | Reference lamp ID / coordinates / receiver height (m) | Predicted direct E | Measured compatible direct E | Standard measurement error u | Pair correlation r / correction record |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
| | | | | | |

**Table 4 · Supporting telescope and binocular observations.** Each row describes an actual visual assessment.

| Observation / linked exposure ID | Instrument / target | Actual UTC time | Magnification (×) / eyepiece | Visibility / direct or averted vision | Visible detail | Conditions, adaptation and notes |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |
| | | | | | | |

**Derived findings — calculate after data collection:**

- Independent sessions and eligible/excluded pairs:
- Radiance bias, MAE and measurement error bounds:
- Difference between direct-only and reflection-inclusive MAE:
- Ground-illuminance errors, if evaluated:
- Agreement with the predefined tolerance:

## 7. Discussion

Interpret errors alongside calibration, background stability, pointing, atmospheric evidence and scene completeness. Distinguish numerical integration effects from input errors and limitations of the physical assumptions. The fixed wavelength, uniform atmosphere and finite diffuse surfaces simplify real light propagation (Aubé, 2015). A mismatch alone does not identify its cause.

Paired agreement establishes accuracy for changes in the tested lamp contribution, not absolute total sky brightness or all observing sites. A successful ground comparison does not validate sky radiance. Likewise, visibility through a telescope cannot validate the planning score or establish a radiance percentage error. Instrument-dependent contrast remains a separate question (Crumey, 2014).

Compare both bias and MAE with the predefined tolerance and measured error bounds. If the instruments cannot resolve the predicted changes, report that accuracy could not be determined at that scale. State which spectra, viewing directions, lighting states, surface conditions and sessions the findings cover.

**Interpretation awaiting data:** accuracy achieved ______; conditions of agreement ______; unexplained discrepancies ______; practical implications ______.

## 8. Conclusion

*Complete only after independent evaluation.*

The conclusion will state the measured bias and MAE, their units and error bounds, whether the predefined tolerance was met, and the tested conditions. It will separately report whether reflection improved predictions and whether ground illuminance was evaluated. No accuracy value or positive conclusion is assigned in advance.

**Final accuracy statement:** ______.

## 9. References

References use author–date citations; identifiers are listed here only. Live publication checks remain pending, as documented in verification-notes.md.

Aubé, M. (2015). Physical behaviour of anthropogenic light propagation into the nocturnal environment. *Philosophical Transactions of the Royal Society B*. DOI: 10.1098/rstb.2014.0117.

Crumey, A. (2014). Human contrast threshold and astronomical visibility. *Monthly Notices of the Royal Astronomical Society*. DOI: 10.1093/mnras/stu992.

Duriscoe, D. M., et al. (2018). A simplified model of all-sky artificial sky glow derived from VIIRS Day/Night band data. *Journal of Quantitative Spectroscopy and Radiative Transfer*. DOI: 10.1016/j.jqsrt.2018.04.028.

Falchi, F., et al. (2016). The new world atlas of artificial night sky brightness. *Science Advances*. DOI: 10.1126/sciadv.1600377.

Hänel, A., et al. (2018). Measuring night sky brightness: methods and challenges. *Journal of Quantitative Spectroscopy and Radiative Transfer*. Author manuscript: arXiv:1709.09558 (posted 2017).

Kasten, F., & Young, A. T. (1989). Revised optical air mass tables and approximation formula. *Applied Optics*. DOI: 10.1364/AO.28.004735.

Night Atlas project. (2026). *Active implementation, observing-map methods and paired field protocol*. Local sources: docs/methods/OBSERVING-MAP.md; docs/field/README.md; scripts/field-comparison.mjs.

**Please provide:** the year, coordinates and times; telescope and binocular specifications; available radiance/lux equipment and calibration records; source spectra and feasible lamp-state changes; saved scenes, paired measurements and visual observation logs.
