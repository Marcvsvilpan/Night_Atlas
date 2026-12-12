# Scientific audit and scope

This audit is a starting point for the data-correctness research stage. It records what the public app currently computes, which claims are supported by tests, and which parts should be retained only as compatibility or archive material. Numerical convergence is not empirical validation. Any future accuracy claim requires traceable field measurements, calibrated instruments, documented spectra and uncertainty budgets.

## Retain in the public model

- Astronomy Engine 2.1.19, fixed-target and planet geometry, explicit UTC timestamps, topocentric coordinates, and the stated no-refraction convention.
- Lamp provenance and validated fixture inputs, including enabled state, dimming, efficacy, upward fraction, mounting height and units.
- Direct ground illuminance and the directional sky model with its explicit limits: target altitude at least 10 degrees, homogeneous 8 km single-scattering slab, 555 nm conversion, and no natural sky or lunar brightness.
- Saved ground and facade rectangles, finite occlusion, one diffuse reflection, power-budget checks, and unknown-building-height rejection.
- Planning diagnostics as independent statuses, with the aggregate withheld below 10 degrees.
- v1/v2 import and replay. These are required for reproducibility and must not be removed with the public UI.

## Keep, but label as heuristic or validation-only

- The naked-eye stellar-limit estimate is a hypothetical heuristic. It must remain explicitly naked-eye only; it is not a detector, a galaxy/planet visibility test, or evidence of human performance.
- The calibrated visual-limit path is an optional field-calibration transform. It is only meaningful when the same observer, equipment, sky-brightness units and reference conditions are recorded.
- Camera SNR, telescope optics, satellite VIIRS bins and total-background aggregation are supporting research/validation utilities. They are not interchangeable with the lamp radiance result and should not be presented as measured correctness.
- The map, satellite imagery and QGIS overlay provide spatial context only. VIIRS bins do not calibrate the directional 555 nm model.

## Surplus or archive-only candidates

- `archive/` code, old datasets and historical reports are not public-app dependencies. Keep them immutable for provenance and replay; do not add new public features on top of them.
- `js/model/stellar-detection.mjs`, `telescope.js`, `total-sky-background.js` and `satellite-class.js` are not required to compute the public lamp comparison. Retain them only while their tests, import compatibility or research protocol references remain active.
- The public regional-background editor feeds only the hypothetical stellar heuristic. It does not improve lamp-radiance correctness and should be removed from the primary observing workflow once a replacement research data-import contract exists.
- Historical Moscow district classifications and any unsupported “measured” defaults must stay withdrawn.

## Confirmed issues for the research stage

1. `npm test` currently fails before verification because `docs/maths/source-review.json` is stale. Hash review is an integrity gate, not scientific validation; regenerate it only after reviewing the changed equations.
2. The mathematical reference currently describes aperture/equipment gain for the automatic stellar limit, while the implementation intentionally uses a fixed naked-eye 6.5-mag baseline. The reference must be corrected or the feature must be redesigned; do not claim telescope scaling.
3. The public model has no empirical comparison against calibrated directional radiance or lux measurements. Treat every output as a model estimate until paired field data pass the protocol in `docs/field/README.md`.
4. The 555 nm conversion, upward fraction, reflectance, optical depth and facade geometry are high-sensitivity inputs. Research must measure or bound each one and propagate uncertainty rather than report only quadrature error.
5. Surface reflectance and building heights are scene assumptions. Unknown heights correctly disable supported transport; assumed heights must be reported as assumptions, not observations.

## Data-correctness research order

1. Freeze a versioned synthetic scene and reproduce the current numerical checks.
2. Measure lamp electrical power, spectrum/efficacy, angular photometry, mounting height and coordinates.
3. Measure directional sky radiance at the observing site with a calibrated instrument, recording bandpass, pointing cone, dark offset, time and uncertainty.
4. Measure ground/facade reflectance and geometry, then compare direct-only and inclusive model paths.
5. Use paired on/off exposures with blinded timestamps where possible; report bias, MAE, uncertainty correlation and exclusions.
6. Update model constants only when a documented dataset supports the change, then regenerate the math manifest and rerun all active checks.
