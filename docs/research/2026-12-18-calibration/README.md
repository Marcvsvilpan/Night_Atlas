# Where should you measure light around a streetlamp?

[Read the paper](paper.pdf) · [Evidence review](LITERATURE.md) · [Results](results.json) · [PaperOrchestra record](orchestra/README.md)

Four evenly spaced simulated readings at 9 m gave less error than twelve at 5 m on average, **32.86% versus 38.90%**. That comparison favored the four-reading design in nine of twelve optical blocks. With a fixed budget of four, moving from 5 to 9 m improved all twelve block means. With just one reading it increased the overall error. The results apply to the stated 8 m and 12 m targets, a 7 m lamp-to-meter height difference, a particular interpolation rule and this sample of one manufacturer's profiles.

This exploratory study collected **no new observations**. The baseline uses the geometry of the earlier directional study. The additional radii were explored after seeing the initial results. No held-out block supplied calibration-design training costs for itself. There is no independent field test, population confidence interval, claim of priority or prediction of total sky brightness.

## Supplement on directional calibration

The [averaging comparison](averaging/README.md) tests whether keeping two perpendicular readings separate improves predictions on those same paths. It includes a [blank field kit](averaging/field/README.md). The supplement has separate outputs and leaves the paper and its original results unchanged. Run `node averaging/compare.mjs` and `node averaging/verify.mjs` here to check it offline. The repository command `npm run research:calibration` also runs these checks.

## Reproduce the study

Run the following from the directory containing this file with Node.js 20 or later. No package installation, network access or model keys are needed. In the Night Atlas repository the first three checks are also available as `npm run research:calibration`.

    node study.mjs
    node verify.mjs
    node figures.mjs
    python3 audit.py

The optional last step uses only Python's standard library. It implements periodic interpolation independently and evaluates all 18 distinct orientations of the four-station square. It reads the saved block labels and rechecks the headline means. The JavaScript suite independently rebuilds the blocks. It also checks the assignment identity, a synthetic constant-intensity control, reversal behavior, direct interpolation against gap costs, disjoint holdouts and the effect of replacing held-out targets. All selected layouts are compared with exhaustive enumeration. Use `node study.mjs --write` and `node figures.mjs --write` only to intentionally replace derived results after a change. Rebuild paper.tex with Tectonic and check the prose and tables against results.json when changing the analysis.

## Try a layout

    node plan.mjs 4 9
    node plan.mjs 4 9 10 8 6 9

The first command returns four offsets relative to any starting bearing. The second uses illustrative direct horizontal lux values in clockwise order. It returns predictions at 72 clockwise bearings on each target ring. Budgets are 1, 2, 3, 4, 6 or 12 evenly spaced stations at either 5 or 9 m. The 7 m vertical gap is fixed. Angles here are relative to the first station. The benchmark uses the manufacturer's C planes. The benchmark error displayed by this tool is an average over simulated profiles. It cannot provide an accuracy guarantee for a particular lamp.

## Read the data

| File | Contents |
| --- | --- |
| [catalog.csv](catalog.csv) and [sample.json](sample.json) | Frozen listing, distribution labels, and selected family/order pairs. The label “unknown” means the order name lacked the code pattern. |
| [profiles.json](profiles.json) | Derived lux at 5° intervals, zero tilt, with product, test ID, file digest, angle information and exclusions. Arrays h5, h7, h9 contain 5, 8 and 12 m rings in that order. The shift grid starts at 2.5°. References cover all candidate radii at h = 7 m. Inner and outer rings support interpolation over ±0.25 m. |
| [direction.csv](direction.csv) | Per-file mean errors in lux and counts for the earlier same versus perpendicular bearing comparison using 72 origins. Counts are dependent. |
| [errors.csv](errors.csv) | Per-product and budget scores at 5 m. The lux column is regular spacing MAE. The other scores are percentages. Selected optimizes gaps only. Fitted uses the training mean of target-ring to reference-ring mean ratios, one factor per target radius. |
| [orientations.csv](orientations.csv) | Four stations, 18 distinct offsets per file. Near and far scores normalize each target ring by its own mean. Pooled scores divide total absolute error by summed target illuminance. |
| [results.json](results.json) | Block means, sensitivity, design folds, Monte Carlo summaries and candidate-radius comparisons. The fixed arrays in radius.summary follow radius.radii. Gaps are in units of 30°. Deployment is the in-sample 5 m gap optimum, separate from held-out scores. |

The primary score is 100 × MAE / mean target lux within each file. A value above 100% is possible. Files have equal weight within each block and blocks have equal weight. The same 51 files correspond to 27 test identifiers and 12 connected blocks. The data cannot establish 51 independent replications. Monte Carlo summaries use 4,096 draws from the stated distributions and empirical order statistics at indices floor(p × 4096), zero-based. The 5 and 9 m runs use common random numbers to isolate placement effects. This pairing is a simulation choice. The position, reading and gain tolerances are assumed stress levels.

## Origins and exclusions

Signify catalogue snapshot, 18 December 2026 Moscow time. The five lists contained 304 entries across 25 family and distribution groups. We sampled the lowest, upper middle and highest distinct order IDs per group, plus the original DigiStreet case. We deduplicated IDs across listings. Of 70 unique codes, 15 returned HTTP 400 and four archives had multiple IES variants. All 51 unique, readable tables were retained. Raw archives stay with the manufacturer. The included numerical data are derived simulations. No field logs enter the fit.

- [DigiStreet](https://www.signify.com/global/prof/outdoor-luminaires/road-and-street/signify-digistreet/LP_CF_BGP760_EU/family) supplied 30 usable files.
- [ClearWay](https://www.signify.com/global/prof/outdoor-luminaires/road-and-street/philips-clearway-gen2/LP_CF_BGP307_EU/family) supplied nine.
- [LumiStreet](https://www.signify.com/global/prof/outdoor-luminaires/road-and-street/philips-lumistreet-gen2/LP_CF_BGP291_EU/family) and [UniStreet](https://www.signify.com/global/prof/outdoor-luminaires/road-and-street/signify-unistreet-gen2/LP_CF_BGP281_EU/family) supplied seven and three exclusive files respectively, with two more listed by both.
- [RoadFlair](https://www.signify.com/global/prof/outdoor-luminaires/road-and-street/philips-roadflair-gen2/LP_CF_BRP49X_EU/family) supplied no usable file in the sample.

To verify the frozen selection, run `python3 sample.py` and compare with sample.json. For optional source verification choose a fresh cache directory outside the project. Python 3 and curl are required. The manufacturer can change availability and the date in export headers, so changed hashes are reported separately from numeric mismatches.

    python3 fetch.py /tmp/night-atlas-ies
    python3 audit.py /tmp/night-atlas-ies

The following extra checks require the full Night Atlas source tree for the Type C parser and the earlier profile. The extractor checks that the original 432 values match, then calculates the extended grids. Use a separate output for new files. To refresh catalogue pages only, run `python3 fetch.py /tmp/night-atlas-ies --pages` and pass that directory to sample.py.

    node extract.mjs /tmp/night-atlas-ies > /tmp/new-profiles.json

## A test that could contradict the result

At new, unobstructed lamps, fix the starting bearing before inspecting results. Compare four stations at 5 m with the same four at 9 m. Freeze both predictions, including the first-station-only comparator, before reading 8 and 12 m targets. Sample several target bearings between the calibration directions as well as aligned bearings. Keep the same target set for both layouts. Use the existing direct-light protocol for shading, repeats, drift and uncertainty. Record inaccessible positions and reasons before scoring. Treat each lamp as the unit of comparison, report station errors alongside lamp averages and retain reversals. The prediction is challenged if the 9 m layout consistently loses at four stations. If plausible uncertainty reverses the sign, the test is inconclusive. The two Moscow sessions cannot resolve this comparison.
