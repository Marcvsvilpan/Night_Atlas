# Author research guide · Night Atlas

The scientific question is whether two direct illuminance readings retain useful directional information at other distances. Your strongest evidence will be an independent explanation, a fair test that can contradict the claim and a reproducible record of what actually happened.

## Work to do personally, in order

1. Write a dated derivation without the code. State exactly when matching beats, ties or loses to averaging for two targets. Check all boundaries, swapped labels, equal references, equal targets, sign reversals and large common bias. Decide which statements survive averaging over two radii. Keep your work separate from the AI-generated calculations. **The proof is deliberately left open.**
2. Inspect the original photometry for one Signify and one Thorn product. Hand-compute a native-angle interpolation, one illuminance and one four-target score. Use [the probe](../research/v1/probe.py) only after predicting the result. Draw the DS50 and Avenue AESC pairs. Explain why a small directional benefit need not imply accurate absolute predictions.
3. Identify the actual meter and get its calibration, error model, low-light resolution, cosine response and spectral limitations. Establish practical significance for the intended observing decision. Practice one lamp and document drift, shadows, time interpolation, geometry and background removal. If the screen cannot isolate direct light, redesign the experiment before collecting the pilot.
4. Freeze the [pilot plan](../research/v1/FIELD.md) and collect six lamps across three locations. Log disagreements and failures. Decide whether to expand to 20–30 lamps from observed within-site and between-site variability. Adding independent sites may be more informative than adding lamps at the same site. Keep development lamps out of confirmation.
5. Write your own interpretation, including negative results. Ask an independent reviewer to replay the numbers and challenge the measurement design. Before sharing data, check consent, location privacy, file rights and the assistance disclosure. No external contact or publication has been made by this work.

## Concepts to defend on a whiteboard

| Topic | What to explain or derive |
| --- | --- |
| Units | Radiant watts, spectrum, photopic weighting and luminous efficacy. Distinguish lumen, candela, lux and radiance in W m⁻² sr⁻¹. A detector band and response are part of the observable. |
| Geometry | Point-source far field, receiver-normal projection, inverse square dilution, slant distance, vertical separation and the angular dependence of intensity. Derive the height correction for unequal elevations and check limiting cases. |
| Optics | Nadir angles, C planes, seam and mirror symmetries, IES multipliers, EULUMDAT normalization, absolute versus relative photometry, interpolation in native angles, solid-angle Jacobian, energy conservation and tilt rotations. |
| Model choice | Compare uniform intensity along a path with a cosine-power approximation and the tabulated source. Explain why a single reading fixes only one ray. Derive the normalized cosine-power coefficient independently. |
| Algorithms | Periodic interpolation, orientation averaging, the additive cost of angular gaps, a dynamic program with a fixed measurement budget, exhaustive finite checks and the limits of a discrete optimum. Explain why the 9 m finding depends on the targets. |
| Error metrics | Derive MAE, RMSE, signed bias, normalized scores, percentage points versus relative gain, expected loss versus loss of a mean, the weighted-median oracle and the significance of fitting on targets. Compare weighting by lux, ring, file, group and site. |
| Inference | Conditional versus population claims, reused samples, cluster dependence, near duplicates, block holdout, selection after inspection, uncertainty propagation with covariance, Monte Carlo standard error and the difference between sensitivity and inference. |
| Measurement | Time-bracket interpolation, residual background, shaded solid angle, upward rounding, saturation, negative differences, stabilization, geometry errors, leveling and shared calibration. Explain why more repeats do not remove systematic error. |
| Astronomy | Transmission and optical depth, angular scattering, atmospheric path integration and units, quadrature convergence, reflected and obstructed light, bandpass, natural sky background, magnitude logarithms, contrast and visual thresholds. Direct ground lux cannot validate the visibility model. |

Review the [maths reference](maths/REFERENCE.md) in the full repository. Start with equations 3, 5, 70 and 85. Explain the production logarithmic path quadrature, the independent Simpson comparison and why agreement under identical physical assumptions is insufficient. Revisit the single-scattering approximation, adopted spectrum, assumed surface reflectance, atmospheric uniformity and obstruction geometry before extending any assertion to the sky.

## Questions an examiner could ask

- What observation would cause you to abandon the same-path recommendation? How would you distinguish a failed hypothesis from an inadequate detector?
- Why does a common-intensity fit sometimes lose to a two-direction predictor despite seeing the targets? What fitting loss and parameters are permitted?
- What happens if a target lies between the calibration bearings, the fixture tilts, or the street slopes? Which of these uncertainties can a second reference resolve?
- How did you count optical designs? Could matching or mirrored products cross manufacturer boundaries? How would you change the similarity threshold without choosing it to improve the result?
- Why might a change in direction matter on average but become undetectable at a particular lamp? Which uncertainty term would you reduce first at 0° versus 45°?
- How would you compare distribution families at different light outputs without letting bright fixtures dominate? What are the consequences of normalizing a near-dark ring?
- Which measurements are direct, total, radiometric or inferred? Why is the older field agreement so different from a fresh run? What evidence is missing?
- What would three independent sites let you claim? Which sampling unit should be resampled? How do you keep a pilot from turning into the final evaluation?
- What did you derive, measure and implement independently? Which assistant contributions could you reproduce on a blank page?

## Transparent assistance record

Keep the original acknowledgments in both manuscripts. Earlier Codex work helped develop the directional comparison, derive mathematics, write analysis code and draft text. The averaging question and development brief came through the supplied review. Codex reproduced internal calculations, prepared the audit, retrieved and processed source files, selected and implemented grouping and evaluation rules, built the uncertainty simulations, numerical probe, field workflow and interface, and drafted the v1 documentation and interpretations. These activities are AI-assisted. They do not constitute independent human discovery, third-party validation, field observations or a completed author proof.

Maintain a dated log with columns for question, prior expectation, decision, assistance received, calculation or experiment completed personally, result, failed checks and next decision. Preserve drafts and raw records. Credit any subsequent collaborators precisely.
