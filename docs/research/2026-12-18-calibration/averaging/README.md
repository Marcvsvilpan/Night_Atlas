# Does keeping both directions help?

This exploratory supplement uses the [December 18 sample](../README.md) to compare predictions on two perpendicular paths. The original paper evaluates performance around whole circles. Here the four targets lie on the two measured paths, at 8 and 12 m. The two experiments answer different questions.

**At the original 7 m lamp-to-meter gap, keeping each 5 m reading on its own path reduced normalized mean absolute error from 52.71% to 37.97%.** Individual pairs sometimes favored averaging. All 51 files are from Signify. The sample contains 27 test identifiers and 12 optical blocks. It provides no comparison between manufacturers and no new field measurements.

## Run the checks

From this directory, Node.js 20 or later can reproduce the tables without a network connection or packages.

    node compare.mjs
    node verify.mjs

The first command rebuilds the results in memory and checks the saved tables. The second uses the field prediction and error functions to recalculate every clean file score, checks the block weights and checks that every block and geometry with a loss has an example. In the repository, run `npm run research:averaging` for both commands. The [field kit](field/README.md) is a separate workflow.

For a source audit, run `python3 rings.py /path/to/ies-cache` with the 51 original files named by order ID. See [source retrieval](../README.md#origins-and-exclusions). This standard-library reader supports the sampled Type C grids. It checks manufacturer and test labels, reports changed file hashes and compares every lux value within 10⁻⁹ lx. It uses linear interpolation in vertical angle and reflects half-plane tables. A deliberate refresh with `--write` requires the original file hashes. Run `node compare.mjs --write` only to regenerate this supplement’s four CSVs and run metadata.

## Results by vertical gap and calibration radius

The entries below are normalized MAE for Signify, averaged with equal block weights. The reduction in each pair of columns is relative to averaging at that same radius. A vertical gap is the lamp elevation minus meter elevation. The extra 7 m row connects the five requested gaps to the earlier experiments.

| Gap | 5 m matched | 5 m averaged | Reduction | 9 m matched | 9 m averaged | Reduction |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 4 m | 49.72% | 78.86% | 36.96% | 15.47% | 63.27% | 75.54% |
| 6 m | 41.65% | 59.31% | 29.77% | 13.96% | 47.54% | 70.64% |
| 7 m | 37.97% | 52.71% | 27.96% | 13.64% | 42.41% | 67.84% |
| 8 m | 33.77% | 46.41% | 27.22% | 13.11% | 37.60% | 65.12% |
| 10 m | 27.35% | 37.05% | 26.18% | 11.92% | 30.63% | 61.07% |
| 12 m | 23.19% | 31.00% | 25.20% | 10.26% | 25.82% | 60.24% |

Each clean comparison favored matching in 11 block means. Both DS50 files tied at every orientation. The 9 m calibration positions are close to the 8 m targets. The results do not establish an optimal radius for other target sets.

### A failure on the original DigiStreet

For order 910925866496, 7 m gap and 5 m calibration, the full sweep produced MAEs of 2.094 lx matched, 4.158 lx crossed, 3.126 lx random and 3.054 lx averaged. Matching won 92 pairs, tied 18 and lost 34. At bearings 277.5° and 7.5°, **averaging gave 1.526 lx and matching gave 2.098 lx**. The first path was dimmer at 5 m and brighter at both target radii. See [counterexamples.csv](counterexamples.csv) for the largest normalized loss in each of the 73 block and geometry combinations that contained a loss. These are selected extremes.

## Comparison and weighting

- A zero-tilt Type C luminaire illuminates a level receiver. The stored rings cover 144 bearings spaced by 2.5°. Pair each bearing with the one 90° ahead. The same directions occur repeatedly. The 88,128 comparisons include both reference radii and all six gaps. They are dependent calculations.
- The [original uniform-intensity transfer](../model.mjs) scales each reference to each target distance. Matched predictions use the reference on the target path. Crossed predictions use the other path. Averaged predictions use the mean of the two transferred predictions. Random reports expected absolute error when either path is equally likely. The same two references serve every method.
- Take absolute errors before averaging equally over the four targets. Classify each pair by averaged MAE minus matched MAE. Differences within 10⁻¹⁰ lx count as ties. Percentages divide file MAE by the clean mean target illuminance over both rings and multiply by 100. Lux columns retain the absolute scale.
- Use the original blocks defined by distribution code, test identifier and similarity at 5 m with a 7 m gap. Keep those labels fixed across conditions. Average files equally inside each block, then blocks equally within each manufacturer. A block difference within 10⁻⁸ percentage points counts as a numerical tie. Neither tolerance represents practical equivalence.

## Measurement uncertainty

The stress tests use assumed bounds on errors in **direct lux at a position**. They do not estimate the accuracy of a particular meter. Each of the 144 origins per file has 32 paired draws. The same perturbations enter competing methods and repeat across radii and gaps. Inputs remain signed. The additive terms are independent uniform draws at each position. One common uniform gain multiplies the readings before additive errors. The clean mean target lux remains the denominator. The reference-only run scores predictions against clean targets. The other perturbed runs compare against the corresponding meter readings, including target error.

| Scenario | Perturbation | Reduction at 5 m | Reduction at 9 m |
| --- | --- | ---: | ---: |
| clean | None | 27.96% | 67.84% |
| referenceNoise | ±0.1 lx at the two references | 27.95% | 67.58% |
| sharedGain | ±5% gain at all six positions | 27.96% | 67.84% |
| combined | ±5% gain and ±0.1 lx at all positions | 27.92% | 67.34% |
| largeNoise | ±5% gain and ±0.5 lx at all positions | 26.81% | 61.07% |

This table uses the 7 m gap. With 9 m calibration, the fraction of cases favoring averaging rose from 2.09% clean to 7.77% under the larger perturbation. At a 12 m gap and 9 m calibration the DS50 mean under that perturbation favored averaging, 14.24% versus 14.55% matched. Small differences near ties can vary with the random draws. No population interval is implied. Position error, screen bias, time drift and changing beam orientation remain outside these scenarios.

## Files and units

- [manufacturers.csv](manufacturers.csv) and [blocks.csv](blocks.csv) contain every scenario by gap and radius. The four method columns ending in Lx and Pct give MAE and normalized MAE. Positive gainPoints favors matching. reductionPct is 100 times the gain divided by averagedPct. The win, tie and loss percentages refer to matching. flipPct is the share of **all** draws that changed a clean win into a loss or vice versa. decisiveCleanPct is the share starting with a win or loss.
- [products.csv](products.csv) gives clean file scores and pair counts. [counterexamples.csv](counterexamples.csv) includes both references and all four targets. excessPct gives the excess matched error in percentage points of the file’s mean target lux.
- [rings.json](rings.json) stores derived lux to ten decimal places by order, gap, radius and bearing index. The original [profiles](../profiles.json) supply the optical groups. Both interleaved original grids are checked at 7 m. [run.json](run.json) records input hashes, geometry and seed. CSV values are rounded after scoring.

Codex implemented this exploratory comparison, sensitivity analysis, checks and field tools from the supplied research plan. The supplement makes no claim of an independently derived theorem or field validation.
