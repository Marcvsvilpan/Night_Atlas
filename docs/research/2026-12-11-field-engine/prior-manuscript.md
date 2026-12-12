# Assessment of Night Atlas predictions using urban observing records from Troparyovo and Leninsky

Research manuscript · revised 11 December 2026

## Abstract

This study numerically tests the current Night Atlas implementation against analytic references and independent integration, and compares reported predictions with observing records from Troparyovo and Leninsky. All nine numerical check groups pass their stated tolerances; the largest surface-transport refinement difference is 0.114%. Replayed Leninsky Sun and Moon altitudes differ from the record by up to 3.22° and 7.99°, respectively. The record contains two reported observing sessions, twelve exposure entries and six sequential station comparisons. Mean absolute errors in the displayed ground-illuminance values were 0.167 lx at Troparyovo and 0.117 lx at Leninsky; errors in station changes were 0.333 lx and 0.167 lx, respectively. Ground illuminance and total sky radiance were lower at the park-setback station in all six comparisons. Missing original acquisition and scene files, differences between reported and implemented methods, and the distinction between total sky radiance and the modeled lamp contribution limit interpretation. The results describe agreement within the supplied transcription; they do not independently establish the accuracy of the current application.

## Introduction and assessment methodology

Evaluating software for urban astronomical observing requires separate examination of predictive agreement, measurement provenance and numerical verification. This study asks whether the reported planning classifications follow the stated criteria, how closely illuminance predictions match the listed readings, and whether the available evidence permits independent validation. Predictive accuracy means agreement with an independently measured, physically compatible quantity. Acquisition authenticity depends on a traceable measurement record; numerical verification concerns whether the stated computation can be reproduced. The analysis evaluates each criterion separately.

Night Atlas uses observer location, target direction and UTC time to evaluate astronomical planning criteria and calculate the contribution of configured lamps. Astronomy Engine 2.1.19 provides the astronomical calculations. The planning score evaluates darkness, atmospheric transmission and lunar geometry independently of lamp output. Neither this score nor the lamp calculation provides a calibrated probability of visual detection.

The analysis uses the [supplied observation record](../../field/observations/2026-11-troparyovo-leninsky/record.md), described by its author as real on-site observations. The associated [provenance note](../../field/observations/2026-11-troparyovo-leninsky/README.md) identifies the record as a supplied transcription. Source tables retain the reported values and file references; the referenced acquisition files were not available for independent examination. Synthetic software fixtures and withdrawn district statistics are excluded from the analysis.

Each site has one reported session with three sequential comparisons in a fixed B-then-A order. Station B was 5 m from the lamp; station A was at a 20 m setback. Receiver and lamp heights were 1 m and 8 m, respectively. Paired exposure midpoints were ten minutes apart, so station position, observation time and visual adaptation changed together. The twelve entries are repeated observations within two sessions, not twelve independent observing nights.

<!-- numerical-accuracy:start -->
## Numerical accuracy of the current application

Assessment run on 11 December 2026. The current application modules were executed against closed-form photometric references, independently implemented path and angular integrals, and finer numerical grids. The table reports maximum errors, rather than a single overall accuracy percentage. Relative errors are fractions: 0.005 means 0.5%. Tolerances are engineering verification criteria for these cases, not field acceptance thresholds. Full inputs, outputs, reference values and source SHA-256 hashes are saved with the results.

| Check | Cases | Maximum error | Tolerance | Error units | Result |
| --- | --- | --- | --- | --- | --- |
| Direct receiver photometry | 72 | 9.142e-16 | 1.000e-12 | relative | PASS |
| Public preview point illuminance | 36 | 5.243e-16 | 1.000e-12 | relative | PASS |
| Disk mean illuminance | 2 | 9.368e-7 | 0.001000 | relative | PASS |
| Opaque wall shadow area | 1 | 1.800e-5 | 0.000200 | fraction of disk | PASS |
| Direct sky radiance vs independent integration | 9 | 2.224e-9 | 0.005000 | relative | PASS |
| Independent radiance reference stability | 9 | 3.827e-13 | 1.000e-7 | relative | PASS |
| Direct sky radiance refinement | 9 | 2.216e-9 | 0.005000 | relative | PASS |
| Surface transport refinement | 6 | 0.001137 | 0.005000 | relative | PASS |
| Surface intercepted power | 1 | 0.000162 | 0.001000 | relative | PASS |

All nine check groups passed. The largest default-to-fine surface-transport difference was 0.1137%. This is a convergence result for the benchmark scene, not a bound on real-sky prediction error. The independent sky integral tests the same physical scattering assumptions using a different numerical method.

### Reference calculations and coverage

Direct receiver photometry: Closed-form cosine-power point-source illuminance; 13,416 downward lm.

Public preview point illuminance: Closed-form reference evaluated independently of the production helper.

Disk mean illuminance: Exact open-disk flux integral; wall reference subtracts a 200,000-bin independent radial integral of the circular segment.

Opaque wall shadow area: Exact circle-segment area divided by disk area.

Direct sky radiance vs independent integration: Composite Simpson integration in metres, 400,000 intervals; same physics, independently implemented integrand.

Independent radiance reference stability: 200,000 versus 400,000 physical path intervals.

Direct sky radiance refinement: Production 256 versus 1,024 log-Gauss subdivisions.

Surface transport refinement: Stored synthetic 8 m square scene; default 8×8 / 256 versus 32×32 / 1,024. Convergence is not an independent physical reference.

Surface intercepted power: Independent angular integral of an 8 m square at 10 m lamp height, no extinction; 200,000 azimuth samples.

The 72 direct-receiver cases span horizontal distances 0, 5, 20 and 100 m; lamp heights 4, 8 and 20 m; receiver heights 0 and 1 m; and downward exponents 0, 1 and 1.7. The 36 public-preview cases span the same distances and lamp heights at dimming factors 0.1, 0.5 and 1. The nine direct-radiance cases cover source distances 100, 1,000 and 10,000 m, viewing elevations 10°, 45° and 90°, optical depth 0.05 and a source in the viewing azimuth. Independent integration uses 400,000 Simpson intervals in physical path length, with 200,000 intervals as its stability check. Surface refinement covers a single unobstructed 8 m square at reflectances 0, 0.2 and 0.6. These checks do not establish accuracy for every geometry, atmosphere, spectrum or visual-detection prediction.

### Errors against the reported field readings

Ground errors were recomputed directly from both source Table 3b sections, with equal row weights, no parameter fitting and error = prediction − reading. Each site has six exposures and three sequential station pairs. Bias is mean error; MAE is mean absolute error; RMSE is the square root of mean squared error. Station-change errors compare predicted and observed A minus B. Direct and total illuminance remain separate endpoints. These quantify agreement of the supplied predictions with the supplied readings; missing scene files prevent fresh field predictions from the current application.

| Site | Endpoint | Bias (lx) | MAE (lx) | RMSE (lx) | Change MAE (lx) |
| --- | --- | --- | --- | --- | --- |
| Troparyovo | direct illuminance | 0.133 | 0.167 | 0.216 | 0.333 |
| Leninsky | total illuminance | -0.083 | 0.117 | 0.158 | 0.167 |

Three decimals preserve the arithmetic and do not imply millilux measurement precision. No overall percentage accuracy, fitted correction or population confidence interval is inferred from these two sessions. Total sky radiance is not used as a reference for the local-lamp component because those are different physical quantities.

### Astronomical record replay

The supplied coordinates and UTC exposure midpoints were replayed with the current Astronomy Engine module, using geometric Sun and Moon altitudes without refraction. The following values are maximum absolute differences from the recorded geometry, not errors against an independent ephemeris. The last column checks the reported 2/3 planning classification using the displayed geometry and the current Kasten–Young transmission calculation.

| Site | Max Sun difference (°) | Max Moon difference (°) | Displayed scores reproduced |
| --- | --- | --- | --- |
| Troparyovo | 0.092189 | 0.096054 | 6/6 |
| Leninsky | 3.221337 | 7.991804 | 6/6 |

Troparyovo Sun and Moon differences are below 0.10°, consistent with the stated upward rounding to one decimal degree. Leninsky differs by up to 3.221° for the Sun and 7.992° for the Moon; its geometry is therefore not reproduced by the stated coordinates and times. The 2/3 classifications can still agree despite these geometric discrepancies. The source record is preserved as supplied. Troparyovo target altitude and azimuth were also replayed under its stated equator-of-date convention and are included per exposure in the JSON; Leninsky lacks equatorial target coordinates.

### Reproduction and interpretation

Run npm run research:accuracy to regenerate the results and research sections. Run npm run research:accuracy -- --check to recompute all cases and verify source hashes and generated sections without rewriting them. The analytical and integration comparisons establish numerical accuracy within their tested domains. Field-model accuracy remains limited to descriptive agreement with the supplied readings until complete scenes and independent measurements are available.

[Full numerical results and source hashes](../2026-12-11-numerical-accuracy/results.json).
<!-- numerical-accuracy:end -->

## Observational records and endpoint assessment

The source rounds radiance and illuminance upward to one decimal place and angular geometry toward positive infinity to one decimal degree. Central predictions in the sensitivity supplement retain additional precision. Errors in this analysis use the displayed entries; unrounded measurements have not been reconstructed.

### Acquisition and scene information

#### Troparyovo · Table 1 · Exposure and scene record

| Session / pair / exposure | State | Target | Site °N, °E | UTC start–end | Midpoint UTC / offset | File references | Conditions / eligibility |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 20261129 / P1 / E01 | B | M45-BG (03h37m, +24°00′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:00:00–17:01:00 | 17:00:30 / 0 s | E01_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Near-street; d = 5.0 m; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P1 / E02 | A | M45-BG (03h37m, +24°00′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:10:00–17:11:00 | 17:10:30 / 0 s | E02_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Park-setback; d = 20.0 m; tree-line shielded; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P2 / E03 | B | NGC 869-BG (02h20m, +54°38′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:25:00–17:26:00 | 17:25:30 / 0 s | E03_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Near-street; d = 5.0 m; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P2 / E04 | A | NGC 869-BG (02h20m, +54°38′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:35:00–17:36:00 | 17:35:30 / 0 s | E04_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Park-setback; d = 20.0 m; tree-line shielded; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P3 / E05 | B | Field 3 (00h05m, −03°00′) | 55.6525, 37.4640 | 17:50:00–17:51:00 | 17:50:30 / 0 s | E05_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Near-street; d = 5.0 m; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P3 / E06 | A | Field 3 (00h05m, −03°00′) | 55.6525, 37.4640 | 18:00:00–18:01:00 | 18:00:30 / 0 s | E06_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Park-setback; d = 20.0 m; tree-line shielded; bare damp asphalt; albedo input 0.08; station comparison |

The session began at 20:00 MSK (17:00 UTC) and contains six 60 s exposure windows. In the local east/north frame, the lamp base is at (0, 0) m, the near-street receiver at (5, 0) m and the setback receiver at (20, 0) m. Both receivers are 1 m above ground; the lamp mounting height is 8 m. The site coordinates define the geometry reference.

#### Leninsky · Table 1 · Exposure and scene record

| Session / pair / exposure | State | Target field | Site °N, °E | UTC start–end | Prediction UTC / offset | File references | Conditions |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 20261130 / P1 / E01 | B | Field 1 | 55.6820, 37.5350 | 17:00:00–17:01:00 | 17:00:30 / 0 s | E01.dng; scene.json | 5 m from lamp; damp asphalt; clear |
| 20261130 / P1 / E02 | A | Field 1 | 55.6820, 37.5350 | 17:10:00–17:11:00 | 17:10:30 / 0 s | E02.dng; scene.json | 20 m from lamp; tree shielding; clear |
| 20261130 / P2 / E03 | B | Field 2 | 55.6820, 37.5350 | 17:25:00–17:26:00 | 17:25:30 / 0 s | E03.dng; scene.json | 5 m from lamp; damp asphalt; clear |
| 20261130 / P2 / E04 | A | Field 2 | 55.6820, 37.5350 | 17:35:00–17:36:00 | 17:35:30 / 0 s | E04.dng; scene.json | 20 m from lamp; tree shielding; clear |
| 20261130 / P3 / E05 | B | Field 3 | 55.6820, 37.5350 | 17:50:00–17:51:00 | 17:50:30 / 0 s | E05.dng; scene.json | 5 m from lamp; damp asphalt; clear |
| 20261130 / P3 / E06 | A | Field 3 | 55.6820, 37.5350 | 18:00:00–18:01:00 | 18:00:30 / 0 s | E06.dng; scene.json | 20 m from lamp; tree shielding; clear |

Both records list exposure identifiers, UTC intervals and scene-file references. The assessed package contains no original acquisitions, complete scene descriptions or calibration materials. Geographic coordinates locate each site reference; the two receivers occupy different positions in the local coordinate frame.

### Astronomical geometry and planning

#### Troparyovo · Table 2 · Application geometry and planning

| Exposure | Optical depth τ (input) | Target altitude / azimuth | Sun / Moon altitude | Target–Moon separation | Transmission | Planning score / status |
| --- | --- | --- | --- | --- | --- | --- |
| E01 | 0.22 | 40.3° / 107.1° | -31.9° / -11.4° | 80.8° | 71.2% | 2/3; transmission below 80% |
| E02 | 0.22 | 41.6° / 109.5° | -33.3° / -10.5° | 80.9° | 71.8% | 2/3; transmission below 80% |
| E03 | 0.22 | 74.4° / 82.3° | -35.4° / -9.2° | 86.7° | 79.6% | 2/3; transmission below 80% |
| E04 | 0.22 | 75.8° / 83.7° | -36.7° / -8.2° | 86.8° | 79.7% | 2/3; transmission below 80% |
| E05 | 0.22 | 30.5° / 194.5° | -38.7° / -6.8° | 138.9° | 64.8% | 2/3; transmission below 80% |
| E06 | 0.22 | 30.1° / 197.4° | -40.1° / -5.7° | 139.0° | 64.5% | 2/3; transmission below 80% |


The reported geometry uses Astronomy Engine 2.1.19, geometric altitude without refraction, azimuth measured clockwise from true north, and a sea-level observer. Stellar coordinates are treated as equator-of-date directions. Transmission = exp[−0.22/sin(altitude)]. Scores use unrounded geometry and the three repository planning criteria. The source identifies geometry.json as the record of model versions and exact outputs.

#### Leninsky · Table 2 · Geometry and planning

| Exposure | τ | Field altitude / azimuth | Sun / Moon altitude | Field–Moon separation | Transmission | Score / status |
| --- | --- | --- | --- | --- | --- | --- |
| E01 | 0.22 | 45° / 110° | −30° / −15° | 120° | 0.733 | 2/3 / glare-limited |
| E02 | 0.22 | 45° / 110° | −31° / −14° | 120° | 0.733 | 2/3 / shielded |
| E03 | 0.22 | 70° / 45° | −33° / −12° | 110° | 0.791 | 2/3 / glare-limited |
| E04 | 0.22 | 70° / 45° | −34° / −11° | 110° | 0.791 | 2/3 / shielded |
| E05 | 0.22 | 30° / 210° | −36° / −9° | 135° | 0.644 | 2/3 / low field |
| E06 | 0.22 | 30° / 210° | −37° / −8° | 135° | 0.644 | 2/3 / shielded |

At the field altitude, transmission = exp[−τ/sin(h)]. The reported Night Atlas criteria are solar altitude ≤ −18°, transmission ≥ 0.80, and the Moon below the horizon or angular separation ≥ 60°. Each row meets two of the three criteria and scores 2/3.

The stated criteria reproduce a planning score of 2/3 for all twelve displayed rows: target altitude exceeds 10°, solar altitude is at or below −18°, the Moon is below the horizon, and transmission is below 0.80. This verifies the classifications against the listed values, but does not independently verify astronomical positions. Leninsky glare and shielding annotations describe station conditions rather than score categories. Comparison with the current application is also limited by methodological differences. The source calculates transmission as exp[−τ/sin(h)], while the application uses Kasten–Young airmass. Troparyovo treats stellar directions as equator-of-date coordinates; the public catalogue rotates approximate J2000 directions. Leninsky equatorial coordinates and exact geometry outputs were unavailable. The tables therefore cannot be verified as exports from the current application.

### Sky radiance

#### Troparyovo · Table 3a · Radiance record

Radiance and standard uncertainty units: W m⁻² sr⁻¹.

| Exposure | Predicted lamp including reflection | Predicted direct component | Total sky radiance | Standard uncertainty u | Pair r / justification |
| --- | --- | --- | --- | --- | --- |
| E01 | 1.0 × 10⁻⁶ | 0.7 × 10⁻⁶ | 1.5 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E02 | 0.6 × 10⁻⁶ | 0.3 × 10⁻⁶ | 1.1 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E03 | 0.6 × 10⁻⁶ | 0.4 × 10⁻⁶ | 1.0 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E04 | 0.4 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.8 × 10⁻⁶ | 0.1 × 10⁻⁶ | 0.5; shared calibration component |
| E05 | 1.4 × 10⁻⁶ | 1.0 × 10⁻⁶ | 2.0 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E06 | 0.9 × 10⁻⁶ | 0.4 × 10⁻⁶ | 1.6 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |


Before display rounding, total = lamp prediction + background + residual. Backgrounds for E01–E06 are 0.50, 0.50, 0.44, 0.44, 0.65, 0.65; residuals are +0.04, −0.03, +0.03, −0.02, −0.06, +0.04, all in 10⁻⁶ W m⁻² sr⁻¹. The source attributes the pair correlation of 0.50 to a shared calibration component.

#### Troparyovo · Supplement · Modelled lamp-radiance sensitivity

Assumed sensitivity band: ±30%.

| Exposure | Central prediction (W m⁻² sr⁻¹) | Modelled range (W m⁻² sr⁻¹) |
| --- | --- | --- |
| E01 | 0.94 × 10⁻⁶ | 0.66–1.22 × 10⁻⁶ |
| E02 | 0.58 × 10⁻⁶ | 0.41–0.75 × 10⁻⁶ |
| E03 | 0.52 × 10⁻⁶ | 0.36–0.68 × 10⁻⁶ |
| E04 | 0.33 × 10⁻⁶ | 0.23–0.43 × 10⁻⁶ |
| E05 | 1.38 × 10⁻⁶ | 0.97–1.79 × 10⁻⁶ |
| E06 | 0.86 × 10⁻⁶ | 0.60–1.12 × 10⁻⁶ |

#### Leninsky · Table 3a · Radiance comparison

Radiance and uncertainty are reported in 10⁻⁶ W m⁻² sr⁻¹ for a common 500–600 nm band. Before display rounding, totals differ from lamp + background by residuals of +0.04, −0.03, +0.03, −0.02, −0.06 and +0.04.

| Exposure | Lamp including reflection | Direct component | Other sky background | Total sky radiance | Standard uncertainty | Pair r |
| --- | --- | --- | --- | --- | --- | --- |
| E01 | 0.9 | 0.6 | 0.50 | 1.5 | 0.2 | 0.50 |
| E02 | 0.6 | 0.3 | 0.50 | 1.1 | 0.2 | 0.50 |
| E03 | 0.5 | 0.3 | 0.5 | 1.0 | 0.2 | 0.50 |
| E04 | 0.4 | 0.2 | 0.5 | 0.8 | 0.1 | 0.50 |
| E05 | 1.3 | 0.9 | 0.7 | 1.9 | 0.2 | 0.50 |
| E06 | 0.8 | 0.4 | 0.7 | 1.5 | 0.2 | 0.50 |

Listed lamp predictions and reported total sky radiance are lower at station A in all six pairs. The assessed model includes configured lamps, direct upward emission, single ground or façade reflections, and single scattering at 555 nm in a homogeneous 8 km atmospheric slab. It excludes natural sky emission, lunar brightness, unrecorded geometry and multiple scattering. Total sky radiance and modeled lamp radiance thus describe different observables. Comparison with the Leninsky 500–600 nm band also requires a justified spectral mapping. Although the source expresses total radiance as lamp prediction plus background plus residual, it does not establish that total radiance and background were acquired independently. The residuals cannot independently validate the model. The supplied ±30% range is an assumed sensitivity range, not a statistical confidence interval.

### Ground illuminance

#### Troparyovo · Table 3b · Ground values and metadata

| Exposure | Lamp / coordinates / receiver height | Predicted direct E (lx) | Measured direct E (lx) | Standard uncertainty u (lx) | Pair r / correction record |
| --- | --- | --- | --- | --- | --- |
| E01 | LP-TRP-04 / local (0, 0) m / 1.0 m | 8.5 | 8.2 | 0.3 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E02 | LP-TRP-04 / local (0, 0) m / 1.0 m | 0.6 | 0.7 | 0.1 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E03 | LP-TRP-04 / local (0, 0) m / 1.0 m | 8.5 | 8.2 | 0.3 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E04 | LP-TRP-04 / local (0, 0) m / 1.0 m | 0.6 | 0.6 | 0.1 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E05 | LP-TRP-04 / local (0, 0) m / 1.0 m | 8.5 | 8.2 | 0.3 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E06 | LP-TRP-04 / local (0, 0) m / 1.0 m | 0.6 | 0.6 | 0.1 | 0.5; zero offset 0.0 lx, gain 1.0 |

#### Leninsky · Table 3b · Ground-illuminance comparison

| Exposure | Receiver local coordinates / height (m) | Total prediction (lx) | Total reading (lx) | Standard uncertainty (lx) | Pair r |
| --- | --- | --- | --- | --- | --- |
| E01 | (5, 0) / 1.0 | 7.9 | 8.2 | 0.3 | 0.50 |
| E02 | (20, 0) / 1.0 | 0.7 | 0.8 | 0.1 | 0.50 |
| E03 | (5, 0) / 1.0 | 7.9 | 7.8 | 0.3 | 0.50 |
| E04 | (20, 0) / 1.0 | 0.7 | 0.7 | 0.1 | 0.50 |
| E05 | (5, 0) / 1.0 | 7.9 | 8.1 | 0.3 | 0.50 |
| E06 | (20, 0) / 1.0 | 0.7 | 0.7 | 0.1 | 0.50 |

The listed predictions and readings permit descriptive comparisons of illuminance in lux. Results remain separate because Troparyovo reports direct illuminance and Leninsky reports total illuminance. The public application evaluates ground illuminance at the ground position of the first lamp; the reported receivers were 5 m or 20 m away horizontally and 1 m above ground. Connecting the tabulated errors to the public readout requires complete scenes and replay at those receiver positions.

### Visual observations

#### Troparyovo · Table 4 · Visual notes



| Observation / exposure | Instrument / target | UTC | Magnification / eyepiece | Visibility | Visible detail | Conditions / notes |
| --- | --- | --- | --- | --- | --- | --- |
| O01 / E01 | Bresser Corvette 10×50 / M45 | 17:01:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.1; averted 8.6 | 14 cluster stars resolved | B, 5 m; tripod; lateral glare shield; initial 25 min adaptation; sequence TRP-M45-01…05 at magnitudes 8.1, 8.4, 8.6, 8.9, 9.2 |
| O02 / E02 | Bresser Corvette 10×50 / M45 | 17:11:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.4; averted 8.9 | 18 cluster stars resolved | A, 20 m; tripod; tree-line shielding; 10 min after relocation |
| O03 / E03 | Bresser Corvette 10×50 / Double Cluster | 17:26:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.5; averted 9.0 | NGC 869/884 cores resolved | B, 5 m; parallelogram mount; geometry in Table 2 |
| O04 / E04 | Bresser Corvette 10×50 / Double Cluster | 17:36:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.7; averted 9.2 | Outer halo stars resolved | A, 20 m; parallelogram mount; reduced local glare |
| O05 / E05 | Celestron StarSense DX 130AZ / Saturn | 17:51:00 | 65× / 10 mm Plössl; exit pupil 2.0 mm | Titan (V 8.5), Rhea (V 9.8) held direct | Cassini division glimpsed | B, 5 m; seeing 6/10 |
| O06 / E06 | Celestron StarSense DX 130AZ / Saturn | 18:01:00 | 65× / 10 mm Plössl; exit pupil 2.0 mm | Titan (V 8.5), Rhea (V 9.8), Tethys (V 10.3) held averted | Improved contrast | A, 20 m; seeing 6/10 |

#### Leninsky · Table 4 · Visual observations

| Observation / exposure | Instrument / field | UTC | Magnification / eyepiece | Direct / averted limiting magnitude | Detail | Adaptation / conditions |
| --- | --- | --- | --- | --- | --- | --- |
| O01 / E01 | 10×50 binoculars / Field 1 | 17:01 | 10× / integrated | 8.0 / 8.5 | 12 comparison stars | 25 min adaptation; tripod; lateral glare |
| O02 / E02 | 10×50 binoculars / Field 1 | 17:11 | 10× / integrated | 8.3 / 8.8 | 16 comparison stars | 10 min after relocation; lamp shielded |
| O03 / E03 | 10×50 binoculars / Field 2 | 17:26 | 10× / integrated | 8.4 / 8.9 | 19 comparison stars | 15 min after relocation; lateral glare |
| O04 / E04 | 10×50 binoculars / Field 2 | 17:36 | 10× / integrated | 8.6 / 9.1 | 23 comparison stars | 10 min after relocation; lamp shielded |
| O05 / E05 | 130 mm, 650 mm telescope / Field 3 | 17:51 | 65× / 10 mm | 10.0 / 10.5 | 8 comparison stars | 15 min after relocation; lateral glare |
| O06 / E06 | 130 mm, 650 mm telescope / Field 3 | 18:01 | 65× / 10 mm | 10.3 / 10.8 | 11 comparison stars | 10 min after relocation; lamp shielded |

Lamp LEN-01 is mounted 8 m above its local base at (0, 0) m. The horizontal receiver is 1 m above ground.

At Troparyovo, reported limiting magnitude improved by +0.3 for M45 and +0.2 for the Double Cluster with both direct and averted vision. Leninsky changes were +0.3, +0.2 and +0.3 across its three fields. The record therefore reports detection of fainter objects at station A, but fixed station order and changing adaptation prevent attribution to shielding alone. Comparison-star identities were not independently established. Troparyovo Saturn observations remain qualitative: satellite identification, brightness values and the reported Cassini division were not independently checked. Fixed Field 3 coordinates are not treated as a Saturn ephemeris. These visual observations do not validate a quantitative visibility model.

## Quantitative comparison methods and results

For each exposure, signed error is e = P − Y, where P is the listed prediction and Y is the reported reading. Bias, mean absolute error (MAE) and root mean square error (RMSE) are mean(e), mean(|e|) and sqrt(mean(e²)), respectively. Paired station changes are ΔP = P_A − P_B and ΔY = Y_A − Y_B; their discrepancy is ΔP − ΔY. Calculations use the displayed values without fitting parameters or subtracting measurement uncertainty from errors.

### Ground agreement by exposure

| Site | Exposure | Prediction (lx) | Reading (lx) | Error (lx) | Absolute error (lx) |
| --- | --- | --- | --- | --- | --- |
| Troparyovo | E01 | 8.5 | 8.2 | +0.300 | 0.300 |
| Troparyovo | E02 | 0.6 | 0.7 | -0.100 | 0.100 |
| Troparyovo | E03 | 8.5 | 8.2 | +0.300 | 0.300 |
| Troparyovo | E04 | 0.6 | 0.6 | +0.000 | 0.000 |
| Troparyovo | E05 | 8.5 | 8.2 | +0.300 | 0.300 |
| Troparyovo | E06 | 0.6 | 0.6 | +0.000 | 0.000 |
| Leninsky | E01 | 7.9 | 8.2 | -0.300 | 0.300 |
| Leninsky | E02 | 0.7 | 0.8 | -0.100 | 0.100 |
| Leninsky | E03 | 7.9 | 7.8 | +0.100 | 0.100 |
| Leninsky | E04 | 0.7 | 0.7 | +0.000 | 0.000 |
| Leninsky | E05 | 7.9 | 8.1 | -0.200 | 0.200 |
| Leninsky | E06 | 0.7 | 0.7 | +0.000 | 0.000 |

### Ground agreement in station changes

| Site | Pair | ΔP (lx) | ΔY (lx) | ΔP − ΔY (lx) |
| --- | --- | --- | --- | --- |
| Troparyovo | P1 | -7.900 | -7.500 | -0.400 |
| Troparyovo | P2 | -7.900 | -7.600 | -0.300 |
| Troparyovo | P3 | -7.900 | -7.600 | -0.300 |
| Leninsky | P1 | -7.200 | -7.400 | +0.200 |
| Leninsky | P2 | -7.200 | -7.100 | -0.100 |
| Leninsky | P3 | -7.200 | -7.400 | +0.200 |

### Descriptive radiance station contrasts

Radiance changes are reported in 10⁻⁶ W m⁻² sr⁻¹. Troparyovo contrasts use the supplied central lamp predictions; Leninsky contrasts use the displayed lamp predictions. Total sky changes use displayed values at both sites. The final column compares different physical observables and is therefore a descriptive contrast, not an estimate of lamp-model error.

| Site | Pair | Lamp ΔP | Total sky ΔY | ΔP − ΔY |
| --- | --- | --- | --- | --- |
| Troparyovo | P1 | −0.36 | −0.40 | +0.04 |
| Troparyovo | P2 | −0.19 | −0.20 | +0.01 |
| Troparyovo | P3 | −0.52 | −0.40 | −0.12 |
| Leninsky | P1 | −0.30 | −0.40 | +0.10 |
| Leninsky | P2 | −0.10 | −0.20 | +0.10 |
| Leninsky | P3 | −0.50 | −0.40 | −0.10 |

Attributing station differences to lamps alone requires compatible measurements and evidence that the background remained stable across positions and observation times. Identical background entries do not independently establish stability. Agreement in the direction of change across all six pairs describes these sessions but does not establish general predictive performance.

## Discussion and methodological limitations

| Limitation | Consequence |
| --- | --- |
| Raw acquisitions and calibration unavailable | Authenticity, calibration, stated uncertainties and pair correlations cannot be independently checked. |
| Complete scenes and exact geometry unavailable | Predictions cannot be replayed or attributed to the current model version. |
| Total sky differs from lamp contribution; spectral mapping unresolved | Independent sky-radiance error is not estimable. |
| Totals described through predictions, backgrounds and residuals | Independent acquisition and background estimation must precede validation. |
| Different airmass and coordinate conventions | Score arithmetic does not validate astronomical positions or current-app outputs. |
| Different ground receivers and endpoint labels | Ground results describe separate supplied tables, not pooled public-app accuracy. |
| Fixed B-then-A order; changing location, time and adaptation | Contrasts do not isolate shielding or lamp-output effects. |
| One reported session per site; upward-rounded values | Limited resolution and replication; population confidence intervals are unjustified. |
| Unsubstantiated sensitivity and uncertainty assumptions | No coverage probability or authenticity probability can be inferred. |

## Summary of descriptive agreement and verification

### Descriptive ground agreement

Each site summary uses six displayed rows with equal weight. Three decimal places preserve the calculated result without implying millilux measurement precision. Direct and total illuminance are different endpoints and cannot be pooled across sites.

| Site / endpoint | Rows | Bias (lx) | MAE (lx) | RMSE (lx) | Pairs | Change MAE (lx) |
| --- | --- | --- | --- | --- | --- | --- |
| Troparyovo / direct | 6 | 0.133 | 0.167 | 0.216 | 3 | 0.333 |
| Leninsky / total | 6 | -0.083 | 0.117 | 0.158 | 3 | 0.167 |

An acceptance rate cannot be reported because no error tolerance was specified before the results were examined. A threshold chosen subsequently would yield an exploratory classification. Errors are reported in lux because relative percentages become unstable at the low illuminance recorded at station A.

### Verification and evidence completeness

Evidence completeness refers to artifacts supplied with the record; additional originals may exist elsewhere. Acquisition and calibration availability are assessed against twelve exposure entries, and scene availability against two observing sessions.

| Assessment | Result | Interpretation |
| --- | --- | --- |
| Planning-rule arithmetic | 12/12 displayed scores reproduce 2/3 | Internal classification consistency only. |
| Direction of ground and radiance contrasts | 3/3 per site for each endpoint | Descriptive agreement within sessions. |
| Available raw acquisitions | 0/12 exposure entries | No raw acquisition in this package can be authenticated. |
| Available calibration materials supporting entries | 0/12 entries | References are supplied; artifacts are not. |
| Complete replayable scenes | 0/2 sessions | Independent field replay is unavailable. |
| Independent current-app radiance validations | 0 eligible in this assessment | Physical accuracy is not estimable. |
| Previously recorded v1 replay deviation | 6.661338147750939e−16 maximum relative endpoint deviation; tolerance 1e−12 | Historical numerical consistency, not empirical accuracy. |
| Previously recorded quadrature convergence | 2.440e−8 worst relative 256/1024 deviation across nine cases; tolerance 0.005 | Historical numerical convergence, not a field accuracy bound. |

The two historical checks in this table were rerun successfully on 11 December with npm test. The new numerical accuracy section above reports additional analytic, integration and convergence checks of the current implementation. Artifact counts describe how much of the supplied package can be audited. They do not support a numerical estimate of acquisition authenticity.

## Conclusions and further validation

Mean absolute errors in the reported ground-illuminance data are 0.167 lx at Troparyovo and 0.117 lx at Leninsky; station-change errors are 0.333 lx and 0.167 lx, respectively. Ground illuminance and total sky radiance are lower at the park-setback station in all six pairs, and all twelve planning classifications follow the displayed criteria. The new reference calculations establish numerical accuracy within the tested model cases. The field tables establish descriptive agreement; the Leninsky astronomical geometry is not reproduced at the reported timestamps. The empirical accuracy of the current application and the authenticity of the underlying acquisitions remain independently unverified.

Independent validation requires original acquisition and calibration records, complete versioned scenes, and predictions evaluated at the measurement receivers. Lamp contributions must be measured independently in a compatible spectral band, or derived through a justified background-subtraction procedure. Acceptance tolerances should be set before data collection, with model tuning separated from evaluation and station order balanced across repeated sessions. Ground illuminance and sky radiance should be assessed separately. Measurement uncertainty, numerical sensitivity and variation between sessions should also be reported separately.

## Sources and reproducibility

- [Source record](../../field/observations/2026-11-troparyovo-leninsky/record.md) and [provenance](../../field/observations/2026-11-troparyovo-leninsky/README.md). The author supplied the Troparyovo and Leninsky transcription on 10 December 2026 and identified it as real observations. Readings, precision and file references are retained as supplied; the provenance note records the Leninsky coordinate correction. Raw acquisitions, calibration artifacts and complete scene files were not supplied. A is park-setback and B is near-street: these compare different receiver positions.

- [Current observing model](../../../js/model/observing-model.js), [map methods](../../methods/OBSERVING-MAP.md) and [vendor provenance](../../../js/vendor/README.md). These references describe the observing calculations, geometry, scattering, reflection and numerical limitations. Astronomy Engine 2.1.19 is vendored unchanged from its npm ESM distribution under the MIT license and shared by the browser and CLI. This documents the application but does not establish a replay of the supplied field sessions.

- [Derived results and source checksum](../2026-12-10-accuracy-assessment/derived-results.json). Site-specific calculations use equal row weighting and error = prediction minus reading: bias = mean(error), MAE = mean(abs(error)), and RMSE = sqrt(mean(error squared)). Station-change MAE is the mean absolute difference between predicted and observed A minus B changes for adjacent B/A pairs. No fitting, random sampling or seed is involved. Source record SHA-256: d3fb7c362b2f80ce6b720d2875d42ddb4ffb2fcc33063ca86efa8439df32dad1.

- [Verification notes](verification.md). The 10 December revision records checks of the eleven source tables, derived arithmetic, local links and source checksum. Historical replay and quadrature checks measure numerical consistency, not empirical accuracy, and were not rerun for that revision. No browser checks, acquisition authentication, calibration verification or independent field validation were performed for it.
