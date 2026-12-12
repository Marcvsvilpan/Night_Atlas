# Conditional field comparison

These predictions execute the current production model against the existing observation records. Lamp output and missing scene properties use the documented assumptions in [conditional-results.json](conditional-results.json); they are not measured field inputs. No parameters were fitted to the readings.

| Site | Endpoint | Bias (lx) | MAE (lx) | RMSE (lx) | Station-change MAE (lx) |
| --- | --- | --- | --- | --- | --- |
| Troparyovo | direct illuminance | 18.234 | 18.252 | 25.778 | 36.444 |
| Leninsky | total illuminance | 18.267 | 18.355 | 25.896 | 36.710 |



These errors do not demonstrate close agreement under the assumed inputs. They cannot isolate model error from incorrect lamp assumptions, missing light sources or unrecorded shielding. Historical table predictions are not fresh predictions from this run.

Sky radiance remains unvalidated: the modeled local-lamp contribution at 555 nm and the measured total sky radiance over 500–600 nm are different observables. No total-sky accuracy percentage is calculated.

## Assumptions and remaining evidence

- These are conditional predictions using default lamp photometry, not recovered field scene files.

- Tree shielding and additional luminaires have no quantitative input geometry.

- Leninsky predicted total includes direct light and modeled ground reflection only; omitted surrounding light remains part of the measurement residual.

- Total-sky error cannot be calculated without compatible spectral and independently specified background inputs.

- Field records and historical prediction columns remain unchanged.



To replace the assumptions, retain original measurement files, instrument calibration and spectral/angular response, actual lamp photometry and operating state, saved building and surface geometry, receiver positions and timestamps. Resolve the recorded Leninsky celestial-geometry discrepancy before using that geometry for validation.

Run `npm run research:field` to regenerate this report and its JSON, or `npm run research:field -- --check` to verify both without rewriting them. Numerical convergence is checked separately from field agreement.
