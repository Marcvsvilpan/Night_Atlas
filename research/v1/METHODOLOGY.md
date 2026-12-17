# Directional study methods · v1

## Sources and experimental units

The [inventory](inventory.json) lists dates in Moscow local time, product or file identifiers, source URLs, member paths, SHA-256 digests of the original photometric files, metadata and permission status. Acquisition date is distinct from laboratory test date. Each file represents a catalogue configuration. The sample is purposive and excludes installation variability.

| Manufacturer | Files | Groups | Data and selection |
| --- | ---: | ---: | --- |
| Signify | 51 | 12 | Original [frozen study](../../docs/research/2026-12-18-calibration/README.md), 27 test identifiers. Retained all original configurations. |
| Thorn | 64 | 32 | [Outdoor LDT index](https://www.thornlighting.com/pdb/resources/LiTech/LDTzip/Thorn_Outdoor_LDT.pdf). First lexical member by range and optic. Isaro 22, Urba 22, Avenue 18, PlurioD 2. The last family was held out. |
| BEGA | 6 | 6 | [Pole-top product example](https://www.bega-us.com/categories/exterior/pole-top/160043-pole-top-luminaire/85195). One lexical IES member per retrieved product archive. |
| iGuzzini | 12 | 8 | [Street product example](https://www.iguzzini.com/n402/). Individual product IES files. Whole manufacturer held out until the fixed evaluation. |

The reviewed index links and public product pages led to the direct asset URLs. The archived inventory specifies the selection exactly. The iGuzzini sample excludes an uplight, a floor-recessed fitting and a second wattage of BS81. A nested Thorn 7z bundle was left out. Requests for Schréder material returned HTTP 403. The reviewed WE-EF and ERCO pages did not yield verified direct archives in this pass. A fallback RAB download returned 404. Exclusions reflect access and scope. No permissions for redistribution of original photometry were established.

Use different evidence levels for the older and expanded experiments. The earlier selection, gap optimization, six budgets, interpolation and 4,096-draw study are unchanged. The earlier averaging supplement also stands separately. In v1, grouping uses the five 5/8/12 m grids without any outcome labels. Normalize the full 15-ring vector by its file mean. For each unordered pair use FFT cross-correlation over a shared cyclic rotation and the reflected ordering. Connect if the smallest RMS difference is at most 0.02. Mark distances below 10⁻⁶ as numerical shape matches. Also connect a shared nonempty test identifier or distribution code within a manufacturer. Use the earlier Signify block labels and the named ST1, ST1.5, STZl, STZR, A60 and STW groupings where available. This links Thorn codes across families conservatively. Take connected components. There are 66 numerical links and 58 components. Components are proxies for optical dependence. An engineering audit of lens part numbers would be needed to confirm 58 independently designed optics.

Grouping sees angular shapes including the target rings to prevent overlap. No evaluation loss determines membership. Related members of reserved groups stay outside development. The holdout is a fixed descriptive test on previously unscored profiles. There is no trained predictor, prospective external registration or random draw of manufacturers.

## Light and geometry

Use Type C vertical angles measured from nadir and C-plane azimuths. Interpolate linearly in the two native axes across the periodic seam. Multiply IES intensity values by the header multiplier. For the sampled EULUMDAT files use the conversion factor times total lamp lumens divided by 1000. Reconstruct symmetry before interpolation. For symmetry 3, the intensity sequence starts at C270 despite the plane list starting at C0, following the [DIAL description](https://evo.support-en.dial.de/support/solutions/articles/9000074164-description-of-the-eulumdat-format). The parser is restricted to the sampled variants. Integrate the linear interpolant with the sine solid-angle weight and compare LDT flux to rated output within 5%. Two PlurioD grids cover 1.25° to 178.75°. Their flux integrals cover only those supplied angles. Every target lies inside the measured range.

For horizontal radius r, source-to-sensor vertical separation h, R = √(h² + r²) and polar angle atan2(r,h), direct horizontal illuminance E = I h / R³. Candela divided by square metres gives lux with the incidence cosine included. A matched reference at radius s predicts E(s) × (Rₛ/R)³ for fixed h. In the field, use the actual h/R³ ratio for each position. The transfer assumes unchanged intensity along two distinct rays. It is intentionally simpler than the manufacturer's angular reference. No total sky term, wall reflection or vegetation enters this calculation.

## Comparisons

Each starting angle from 0° through 357.5° in 2.5° increments forms a pair with the direction 90° ahead. At each gap, take references at 5 or 9 m. Both targets on each path are scored at 8 and 12 m. This gives 191,520 paired configurations across 133 files. The same paths, positions, heights and optical designs recur. All simulated values use ideal horizontal receivers unless otherwise specified.

1. Matched transfers from the target bearing. Perpendicular transfers from the other bearing.
2. Random averages each loss over both possible references with probability one half. RMSE uses expected squared loss. The reported worst individual error spans both choices.
3. Arithmetic mean averages predictions before scoring. Half uses 50% matched and 50% arithmetic mean, a fixed shrinkage policy using the same two readings.
4. The theoretical oracle minimizes absolute error among predictors with one common intensity for all four targets. With positive transfer factors sᵢ and targets yᵢ, take a weighted median of yᵢ/sᵢ with weights sᵢ and multiply by the corresponding factors. The tests enumerate all four candidate breakpoints separately. This bound is specific to the stipulated transfer and MAE. It is unavailable before measurement.

Signed error is prediction minus reference. Compute mean absolute error, mean signed bias and root mean squared error over four targets and then origins, taking the root after averaging squares. Normalize per file by mean target lux over both rings and multiply by 100. For group and manufacturer summaries, weight files equally within a group, groups equally within each sample, and aggregate squared RMSE before rooting. No manufacturer pooling is used. Report equal-file NMAE, weighted MAE divided by weighted mean light and the average of ring-specific normalized errors separately. The latter weights dim radii more heavily.

Gain in lux and percentage points subtracts policy error from arithmetic-mean error. Relative improvement divides the gain by the counterpart arithmetic-mean error. Positive values favor the policy. Wins, losses and ties use the four-target MAE difference and a numerical tolerance of 10⁻¹⁰ lx. The file table retains counts, worst locations and absolute deviations. The group tables report weighted percentages. They do not represent probabilities for a city.

## Measurement uncertainty and convergence

All bounds here are illustrative. At an 8 m gap, simulate seven fixed cases on three original Signify products, including a strong matched orientation at 45° added after inspecting the clean grid, a known unfavorable 275° pair and a DS50 control. These were deliberately selected to expose behavior. They are separate from the manufacturer evaluation.

Use 32,768 PCG64 draws per case and condition with seed 18122026 and common random numbers across conditions. The 196 rows include deterministic controls. Independent uniforms have the following half widths.

| Input | Bound | Dependence |
| --- | ---: | --- |
| Direct reading error | 0.10 lx | Independent at six positions |
| Horizontal positioning | 0.10 m | Independent x and y offsets per position |
| Height | 0.15 m | Shared gap error |
| Sensor inclination | 2° | Per position, independent uniform heading |
| Fixture tilt and yaw | 2° and 5° | Shared rotations |
| Background remaining after subtraction | 0.10 lx | Half shared, half station-specific |
| Photometric output and meter gain | 5% and 3% | Separate shared multiplicative factors |
| Time fluctuation | 3% | Random signed linear drift across six successive positions |

Transform station rays into fixture coordinates by inverse yaw then inverse tilt. Interpolate the angular surface, apply inverse square and project onto the perturbed receiver normal. The normal incidence surface retains the native knots for these three products. Compute both predictions from the same perturbed readings using planned geometry. Compare to perturbed targets. The quantity is apparent method disagreement under a field-like reading process. The raw-triplet propagation in the field kit is separate.

The one-factor rows rank variability of paired gain by its standard deviation with only one input perturbed. They are not an additive variance decomposition. The precision grids vary the station-mean additive half width from zero through 0.02, 0.05, 0.1, 0.2, 0.5, 1 and 2 lx, alone and with all other assumptions. A descriptive distinction requires at least 95% of draws favoring the same method. Ties count against that threshold. Use the largest passing tested value only as a scenario sensitivity check.

Each row reports mean, sample deviation, standard error of the Monte Carlo mean, central empirical 95% range, win and loss fractions and differences between two halves. Fail if the half-mean difference exceeds the larger of 0.001 lx and eight full-sample Monte Carlo standard errors, or if win fractions differ by 0.025 or more. Maximum observed win-fraction difference was 0.00892 or less. This screen tests simulation stability, not physical accuracy. Repeated settings share draws and should never be pooled as independent evidence.
