# Night Atlas · Directional calibration v1

Start with the [pre-implementation audit](AUDIT.md), [design decisions](DESIGN.md), [methodology](METHODOLOGY.md), [limitations](LIMITATIONS.md) and [author guide](../../docs/AUTHOR_RESEARCH_GUIDE.md). The [field workflow](FIELD.md) contains blank forms and tools. No independent field result has been supplied.

## Reproduce

Use Node.js 20 or later, Python 3.11 and NumPy 2.1.3. Tested locally with Node 24.24.0 and Python 3.11.5. From the repository or unpacked ZIP root, prepare a Python environment if necessary.

    python3 -m venv .venv
    source .venv/bin/activate
    python3 -m pip install -r research/v1/requirements.txt

From the full repository run **`npm run research:all`**. This checks both production benchmark reports, source hashes and historical conditional comparisons, then runs the offline calibration replay. Nothing is refitted to observations. No network is needed after setup.

From either tree run **`python3 -B research/v1/reproduce.py`** for the three calibration studies, including the expanded simulations, stress tests, tables, figures and numerical controls. The ZIP is scoped to calibration. It includes the earlier anonymized-in-part transcription of ground readings. It excludes the original coordinate record, live planner, future field sessions and raw manufacturer files. Only the full repository checks the original field source and production benchmarks.

Individual commands from the full repository root follow.

    node docs/research/2026-12-15-directional-calibration/reproduce.mjs --check-source
    npm run research:calibration
    npm run research:check
    python3 -B research/v1/analysis.py
    python3 -B research/v1/uncertainty.py
    python3 -B research/v1/figures.py
    python3 -B research/v1/test.py
    node research/v1/test-field.mjs
    npm run lint
    npm test
    npm run build

Run `python3 -B research/v1/sources.py /path/to/empty-cache --fetch` for an optional online source audit. The script downloads the specific catalogues or individual files listed in [inventory.json](inventory.json) with curl. Reuse an existing cache without `--fetch`. Modified exports can change hashes. Keep the original data. Use the original cache for strict comparison. For the two historic raw-file audits, run the following with CACHE replaced by that directory.

    node docs/research/2026-12-15-directional-calibration/reproduce.mjs --check-source --ies CACHE/910925866496.ies
    python3 docs/research/2026-12-18-calibration/audit.py CACHE
    python3 docs/research/2026-12-18-calibration/averaging/rings.py CACHE

The supplement does not modify the December manuscripts. The three v1 Python analysis programs accept `--write` for intentional regeneration in a separate working copy. To refresh the checksums and distribution archive in the full repository, run `python3 -B research/v1/bundle.py`. The archive contains its own checksums. External publication requires a separate decision and a rights review.

## What changed when we tested a separate manufacturer?

At the 8 m gap and 5 m reference the 12 iGuzzini profiles contributed eight groups. This setting is an illustrative slice of the full grid. Percentages use the group weighting below.

| Policy | MAE (lx) | RMSE (lx) | Signed bias (lx) | Normalized MAE |
| --- | ---: | ---: | ---: | ---: |
| Matched | 2.780 | 4.024 | +0.090 | 28.94% |
| Perpendicular | 6.442 | 10.249 | +0.090 | 66.79% |
| Random expected loss | 4.611 | 7.786 | +0.090 | 47.86% |
| Arithmetic mean | 4.446 | 6.620 | +0.090 | 46.20% |
| Halfway to the mean | 3.558 | 5.081 | +0.090 | 37.00% |
| Target-fitted common intensity, theoretical only | 3.823 | 8.176 | −2.889 | 39.77% |

Matching saved 1.666 lx of MAE and 17.27 percentage points of normalized error, a 37.37% relative reduction. It won 68.27% of weighted pairs, tied 27.60% and lost 4.12%. The worst matched single target missed by 20.54 lx. The worst pair disadvantage against averaging was 6.65 lx. Giving every file equal weight lowers the matched score to 26.53%. Pooling lux before normalizing gives 28.33%. Giving each target ring its own denominator gives 34.65%. These are material differences in the question being asked.

The common-intensity oracle has access to targets but must make equal predictions at a given radius. It minimizes absolute loss in that restricted class. Directional predictions can beat it. All non-oracle policies have equal overall signed bias under this balanced design. Bias alone conceals the absolute-error differences.

### Counterexamples

Four of 1,330 clean file and geometry combinations favored averaging after the full angular sweep. Three involved Thorn Avenue AESC (6 m gap at 5 m reference and 8 m gap at both references). BEGA 85198 also favored averaging at 12 m gap and 5 m reference. These are repeated configurations of two products. Use the numeric probe for the full input and output vectors.

    python3 research/v1/probe.py AVENUE_12_350_722_AESC_GL_CL2 6 5 20
    python3 research/v1/probe.py 910925866223 8 5 0
    python3 research/v1/probe.py 910925866496 8 5 275

For the first command, the matched, averaged and crossed errors are 0.773, 0.576 and 0.489 lx. For the second, the two DS50 calibration values differ, but both sets of predictions lie below both targets at each radius. The three MAEs all equal 3.935 lx. The numerical probe leaves the general proof open.

## Data

[Manufacturer results](manufacturers.csv) · [Optical groups](optics.csv) · [File scores](scores.csv) · [Relationships](relationships.csv) · [Uncertainty](uncertainty.csv) · [5 m SVG](comparison-5.svg) · [9 m SVG](comparison-9.svg)

The inventory order indexes `derived.npz`. The lux array axes are file, gap (4, 6, 8, 10, 12 m), horizontal radius (5, 9, 8, 12 m), then 144 azimuths. The stress array is direct normal lux at 10 m in the three-product order in sources.py, 181 polar angles from 0 to 90° at 0.5° spacing and 144 azimuths. The arrays contain derived numerical values only.
