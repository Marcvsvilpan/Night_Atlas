# Field comparison: pilot, freeze and evaluation

The [current station-study manuscript](../research/2026-12-10-station-study/research.md) examines the supplied observations and Night Atlas’s planning workflow. The [controlled-installation protocol](../research/troparyovo-draft/research-draft.md) describes a separate prospective validation design; its decision gates must be satisfied before that evaluation. The [current Troparyovo and Leninsky record](observations/2026-11-troparyovo-leninsky/README.md) contains user-supplied station observations from 29–30 November 2026 and is the sole retained observation dataset for those sessions. Referenced raw files and calibration records have not been supplied; controlled installation validation eligibility has not been established. A spectroradiometer is not mandatory: a characterized camera or directional photometer can be used when the calibrated observable matches the model. Telescope/binocular notes alone cannot estimate radiance error.

## Supported endpoint and versions

`field-comparison/2` evaluates lighting-induced changes in **555 nm line-integrated radiance, W m⁻² sr⁻¹**, under steady lighting and atmospheric conditions with a fixed horizontal uniform circular response. It uses `surface-glow/2-field`: mounting and instrument heights, shared geometry, all saved rectangles as occluders, and the slab boundary relative to the observer. The 8 km conservative homogeneous atmosphere and fixed phase mixture are unchanged. This is a geometry correction, not a spectral extension. The report identifies both the saved public model and actual field prediction version. Old synthetic sessions still replay with their legacy model. Real field sessions require v2 and a fresh freeze; old frozen predictions are not silently reused.

A measured source spectrum must establish compatibility with the delta-555 nm source within the pilot's spectral mismatch budget. Total broadband lumens/683 is not actual radiant power. A narrow filter alone is insufficient. Do not select `555 nm line` merely to bypass validation. Existing spectral transport is experimental and is not accepted by this CLI. Ground lux and absolute total sky brightness are separate endpoints.

## Prepare the pilot

1. Establish site, dates, instrument availability, source spectra and authorized/documented physical B/A states. Survey lamp emitting-centre positions/heights, effective output, reflectors and obstructions. Record uncertainty and distinguish measured inputs from assumptions.
2. Confirm calibration, dark/flat processing, linearity, response, stray light, pointing and UTC timing. Document a standard-uncertainty budget, including common calibration terms. Select a preliminary practical MAE tolerance in W m⁻² sr⁻¹.
3. Use no-change intervals and trial B–A–B / A–B–A sequences to determine exposure duration, settling time, drift bounds, pointing sensitivity, signal resolution and session structure. Control directions are diagnostics unless a separately validated transfer rule exists. Keep pilot records as `role: "pilot"`.
4. Determine session count from pilot between-session variability and desired precision; repeats within a night are not independent nights. Freeze eligibility, scope, tolerance, numerical settings, uncertainty treatment and sampling plan before evaluation. Do not screen observations by measured signal or residual size.

## Prepare a session file

Copy [session-template.json](session-template.json) to a fresh study directory. It is intentionally incomplete and cannot be executed as field evidence until its null entries are filled. The scenario must be a paired `night-atlas-installation` v1/v2 file. Public single-scene exports must be explicitly assembled into named baseline/alternative configurations and validated; the CLI does not invent the second physical state. Store the exact scenario bytes and SHA-256, schema version, saved sky model, and references to the pilot-frozen protocol and uncertainty record. Retain these referenced artifacts with checksums; nonempty strings alone do not authenticate evidence.

Use unique session IDs across the study, with role `pilot`, `tuning` or `evaluation`. Keep both partitions in the same file where possible; the CLI detects ID reuse only within one file. A session represents an independent episode/night, not an arbitrary group of exposures. One file has one scene/site and fixed atmospheric preset; use additional files for other scenes and aggregate at the actual session level without duplicating a night.

Each contrast can use either legacy `baseline`/`alternative` objects or an `exposures` array in chronological B–A–B or A–B–A order. Do not provide conflicting forms. Exposures record actual UTC start/end/duration, physical position, `z_ground` and `h_observer`, fixed pointing, FOV, instrument/calibration/response, state logs, surface/atmosphere conditions and raw/calibrated references. Heights are metres in the scene's datum; the sensor's physical height is not astronomical `elevationM`, which remains zero in the public schema. Lamp `z_ground` is now preserved on import/export. Reflecting ground rectangles remain z=0; a saved building does not create reflecting walls automatically.

The field beam is declared by exposure altitude/azimuth; it need not equal the saved celestial target. Match the nominal fixed beam across exposures and quantify actual pointing uncertainty in the pilot. The entire cone must lie above 10°. `steadyDuringExposure` is an evidence-backed declaration, not a prediction. The serializer still admits only τ=0.05 or 0.10; evaluate this preset-based workflow honestly, or implement/version an independently justified atmospheric-input extension before evaluating it.

`backgroundStable: true` means that background mismatch is within the pilot-frozen budget **after the declared contrast**, not that all raw readings are identical. `backgroundEvidence` and `eligibilityRecord` point to independent diagnostics and the eligibility decision. The software does not infer stability from agreement with its prediction.

For two exposures supply `errorCorrelation` in [−1,1]. For three supply `errorCorrelations`, a symmetric positive-semidefinite 3×3 matrix with diagonal 1, in exposure order. Each exposure's `standardUncertainty` is positive and in radiance units. The CLI computes u²=aᵀCa; it does not determine the correlations. Shared calibration across contrasts/sessions must remain in the external uncertainty analysis. Preserve exposure IDs and avoid reuse across brackets unless downstream covariance is modeled.

For B–A–B midpoint times t1<t2<t3, w=(t3−t2)/(t3−t1), and weights are (−w,1,−(1−w)). For A–B–A they are (w,−1,1−w). Apply the same weights to predictions and measured radiances. This cancels a linear common drift; it does not remove arbitrary background changes. The [synthetic bracket](../examples/synthetic-bracket.json) demonstrates unequal spacing and correlation; every reading and evidence reference in it is invented.

## Numerical preparation

From the repository root, using Node 20+:

```sh
node scripts/field/field-convergence.mjs docs/examples/synthetic-bracket.json > /tmp/night-atlas-synthetic-convergence.json
```

For real pilot metadata, replace the path with the pilot file and use a fresh output path. This command does not need calibrated Y values. It independently refines LOS intervals, surface cells and angular rings/sectors at ×2 and ×4, then all settings at ×2. It reports changes in state radiances and contrasts; no automatic empirical pass is assigned. For settings already near the implementation caps, reduce the starting settings or perform a documented manual refinement; exceeding a cap fails explicitly.

Use the protocol's b_num ≤0.1 min(u_design, ε) budget and check successive differences, both model components and states. Review near-source/near-cell singularities and occlusion edges independently; small differences can miss a narrow unresolved feature. Freeze the chosen `numerical` object. Default `{rings:4,sectors:16,cells:4,subdivisions:256}` is not automatically adequate for a new scene. Ground/surface reflectance, phase profile, output and geometry sensitivity are distinct from quadrature convergence.

## Freeze and evaluate

After actual exposure metadata are known, but while calibrated evaluation readings are blinded:

```sh
node scripts/field/field-comparison.mjs /absolute/study/session.json --freeze > /absolute/study/frozen.json
```

Check `excluded` and verify that every intended contrast has a `frozenPredictions` row. Archive the file with timestamp, source manifest, protocol and scenario checksums in an external record. A local hash cannot establish blinding. Copy it to `measured.json` in the same directory; fill calibrated signed radiance, standard uncertainty, covariance and observation references. Do not edit fixed exposure metadata, roles, scene, protocol or numerical settings after unblinding. Prediction timing need not coincide with the app's target-grid UTC for steady fixed horizontal measurements.

```sh
node scripts/field/field-comparison.mjs /absolute/study/measured.json > /absolute/study/results.json
```

The CLI checks scene digest, model versions, frozen metadata and predictions, nonoverlap and compatibility. It rejects removal of frozen observation inventory; it lists per-contrast exclusions even when the process succeeds. Preserve these exclusions and any original attempted records. Local files cannot enforce honest disclosure or authenticate calibration.

Use `sessionStatistics.evaluation` for the primary equally weighted session summaries. `statistics` and `directStatistics` retain equal-pair descriptive summaries for backward compatibility. Per-contrast `reflectionImprovement` is |direct residual|−|inclusive residual|; the session summary averages those same contrasts. Positive values favor the inclusive predictions. Signed changes and negative calibrated estimates are retained. Empty sets have null statistics. No confidence intervals, calibrated prediction intervals or success verdict are fabricated; downstream analysis must handle independent-session sampling and shared systematic uncertainty as specified in the manuscript.

Use [RESULTS.md](RESULTS.md) to report endpoint, applicability, omissions, uncertainty and the frozen MAE tolerance. No field result has yet been established.
