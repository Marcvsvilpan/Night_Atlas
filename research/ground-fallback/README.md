# Ground light when the fixture is unidentified

The default lamp predicts **44.66 lx at 5 m**. The November means were **8.20 lx** and **8.03 lx**. This one station accounts for 99.87% and 99.76% of each site's absolute error. The 20 m estimates were already much closer.

## Which estimate to use

- For one uncalibrated lamp at full output, expand **Catalogue** under **Light at the observer**. This secondary estimate uses the lamp and receiver geometry. Use it when the actual lamp output and directional distribution are unavailable. It does not update the configured lamp, map, sky estimate or exported scene results.
- For Troparyovo, open **Scene files → Import JSON** with the [5 m scene](Troparyovo-5m.json) or [20 m scene](Troparyovo-20m.json). Both use the same direct 5 m reference of 8.2 lx. The 5 m result reproduces its input. Only the 20 m result tests transfer in these files. The locations use reconstructed eastward offsets from the site reference. The displayed clock uses exposure start times. Interpret only ground lux.
- For Leninsky, the readings include all light. They cannot identify the direct output of LEN-01. The comparison below treats a single lamp as the entire scene, just as the [existing replay](../../docs/research/2026-12-11-field-engine/REPORT.md) does. In that geometry the upward-facing sensor receives zero reflected light directly from pavement below it. A luminaire model number, dimming schedule, original project file or matching IES/LDT file could narrow the assumptions without another field visit.

## November comparison

Each row represents three [transcribed readings](../../docs/field/observations/2026-11-troparyovo-leninsky/record.md) from Table 3b. All illuminances below are lux. MAE averages absolute errors over individual readings.

| Site and quantity | Radius | Mean reading | Default | Catalogue median | Default MAE | Catalogue MAE |
|---|---:|---:|---:|---:|---:|---:|
| Troparyovo direct | 5 m | 8.200 | 44.656 | 10.733 | 36.456 | 2.533 |
| Troparyovo direct | 20 m | 0.633 | 0.645 | 0.290 | 0.048 | 0.343 |
| Leninsky total | 5 m | 8.033 | 44.656 | 10.733 | 36.622 | 2.700 |
| Leninsky total | 20 m | 0.733 | 0.645 | 0.290 | 0.088 | 0.443 |

Normalized MAE equals 100 times the sum of absolute errors divided by the sum of readings. It has no upper bound. At Troparyovo, mean absolute error of 18.252 lx divided by mean measured light of 4.417 lx yields 413.25%. Under the catalogue estimate MAE falls to 1.438 lx (32.57%). At Leninsky MAE falls from 18.355 lx (418.75%) to 1.572 lx (35.85%). The near station drives the gains. The catalogue estimate **increases** error at 20 m at both sites.

The assumed lamp emits 120 × 130 × (1 − 0.14) = 13,416 lm downward. Its cosine exponent of 1.7 concentrates light near the vertical. With a 7 m lamp-to-meter height difference, the default near-to-far ratio is 69.2. The direct observations give 12.9. Dimming the default to match 8.2 lx leaves just 0.119 lx at 20 m. A single multiplier preserves this ratio, so the discrepancy involves the distance pattern as well as overall scale. The record cannot separate beam shape, operating state, shielding, geometry and measurement effects.

## Existing direct-light calibration

At Troparyovo, fit the mean at one station and predict all three readings at the other. Reverse the roles and pool the six out-of-station errors. The model assumes uniform downward intensity and uses the existing direct-reference solver. The predictor scales the reference by the cube of the reference-to-target slant distance ratio at fixed height gap.

| Calibration → test | Predicted lux | Default MAE | Rescaled default MAE | Uniform MAE |
|---|---:|---:|---:|---:|
| 5 → 20 m | 0.549 | 0.048 | 0.515 | 0.085 |
| 20 → 5 m | 9.466 | 36.456 | 35.624 | 1.266 |

The pooled uniform MAE is 0.675 lx (15.29%). This score combines **two different fits**. It does not describe the performance of a single saved scene. Both stations were already visible during development. Three repeats per station, upward rounding to 0.1 lx, descriptive tree shielding and one direct-light site limit interpretation. These results establish neither accuracy at new sites nor sky brightness accuracy.

## An independent source of lamp estimates

The [v1 inventory](../v1/inventory.json) supplies 133 manufacturer profiles in 58 optical groups from four manufacturers. At each polar angle, take the weighted median of luminous intensity across the original products and 144 evenly spaced bearings. Weight manufacturers equally, then groups equally within manufacturer, files equally within group and bearings equally within file. These weights describe the sample. Actual installed product frequencies are unknown. No November readings, archived predictions or selected fixture power enter the catalogue estimator.

For horizontal radius r, positive height gap h and slant range R, evaluate intensity at arctan(r/h). Multiply candela by h/R³ to obtain horizontal lux. The browser linearly interpolates the 10th, 50th and 90th percentiles over 2° to 85° from downward vertical, at half-degree steps plus the exact four benchmark angles. Outside this domain the comparison is unavailable. The percentiles describe sample variation. They do not form a confidence interval or a flux-conserving beam for a particular lamp.

For each manufacturer in turn, form the median from the other three. Compare it with the original ratings and beam patterns of the excluded manufacturer at 144 bearings and 7 m height gap. Average the absolute lux errors with the same hierarchical weights and give the four distances equal weight.

| Radius | Default MAE (lx) | Catalogue MAE (lx) |
|---|---:|---:|
| 5 m | 29.940 | 11.843 |
| 8 m | 10.719 | 6.826 |
| 12 m | 3.684 | 2.998 |
| 20 m | 0.645 | 0.542 |
| Equal-weight mean | 11.247 | 5.552 |

The middle 80% catalogue range covered 76.8% of weighted excluded values. This exploratory comparison tests a missing-specification scenario using manufacturer photometry. It cannot establish the accuracy of predictions for installed lamps with known specifications. In particular, the larger 5 m errors have more influence on MAE in lux.

## Reproduce

From the repository root, run `node research/ground-fallback/check.mjs` to check the estimates, November source fingerprint, detailed [results](results.json), and both scene replays offline. Run `npm run research:check` to verify the parent conditional comparison. [Manufacturer results](catalogue.json) include each split and radius.

For the full derivation with a [v1 source cache](../v1/README.md), run `python3 -B research/ground-fallback/catalogue.py CACHE`. This verifies the original profile hashes and rebuilds the summary in memory. Add `--write` to the Python command and then to the Node check only to intentionally refresh the derived files.
