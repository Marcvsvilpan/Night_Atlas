# Night Atlas — Troparyovo and Leninsky

Troparyovo: 29 November 2026.

Presentation: radiance and lux values are rounded upward to one decimal place; geometry is rounded toward positive infinity to one decimal degree. Exact inputs, UTC instants, magnitudes and sensitivity bounds retain their precision. Computations use unrounded values. Rounding is for display and can hide small differences.

B means the near-street station; A means the park-setback station. The observer moves, so these are station comparisons rather than fixed-station controlled installation comparisons. Tree shielding is descriptive and is not established by the saved-rectangle model.

Leninsky: 30 November 2026.


## Troparyovo · Table 1 · Exposure and scene record

| Session / pair / exposure | State | Target | Site °N, °E | UTC start–end | Midpoint UTC / offset | File references | Conditions / eligibility |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 20261129 / P1 / E01 | B | M45-BG (03h37m, +24°00′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:00:00–17:01:00 | 17:00:30 / 0 s | E01_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Near-street; d = 5.0 m; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P1 / E02 | A | M45-BG (03h37m, +24°00′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:10:00–17:11:00 | 17:10:30 / 0 s | E02_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Park-setback; d = 20.0 m; tree-line shielded; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P2 / E03 | B | NGC 869-BG (02h20m, +54°38′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:25:00–17:26:00 | 17:25:30 / 0 s | E03_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Near-street; d = 5.0 m; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P2 / E04 | A | NGC 869-BG (02h20m, +54°38′; field centre; equator-of-date convention) | 55.6525, 37.4640 | 17:35:00–17:36:00 | 17:35:30 / 0 s | E04_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Park-setback; d = 20.0 m; tree-line shielded; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P3 / E05 | B | Field 3 (00h05m, −03°00′) | 55.6525, 37.4640 | 17:50:00–17:51:00 | 17:50:30 / 0 s | E05_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Near-street; d = 5.0 m; bare damp asphalt; albedo input 0.08; station comparison |
| 20261129 / P3 / E06 | A | Field 3 (00h05m, −03°00′) | 55.6525, 37.4640 | 18:00:00–18:01:00 | 18:00:30 / 0 s | E06_raw.dng; dark_60s.fits; flat_g.fits; trp_scene.json | Park-setback; d = 20.0 m; tree-line shielded; bare damp asphalt; albedo input 0.08; station comparison |

Session start: 20:00 MSK (17:00 UTC), with six 60 s exposure windows. Local east/north frame uses lamp base (0, 0) m, near-street receiver (5, 0) m and setback receiver (20, 0) m; both receivers are 1 m high, and lamp mounting height is 8 m. Site coordinates serve as the geometry reference.


## Troparyovo · Table 2 · Application geometry and planning

| Exposure | Optical depth τ (input) | Target altitude / azimuth | Sun / Moon altitude | Target–Moon separation | Transmission | Planning score / status |
| --- | --- | --- | --- | --- | --- | --- |
| E01 | 0.22 | 40.3° / 107.1° | -31.9° / -11.4° | 80.8° | 71.2% | 2/3; transmission below 80% |
| E02 | 0.22 | 41.6° / 109.5° | -33.3° / -10.5° | 80.9° | 71.8% | 2/3; transmission below 80% |
| E03 | 0.22 | 74.4° / 82.3° | -35.4° / -9.2° | 86.7° | 79.6% | 2/3; transmission below 80% |
| E04 | 0.22 | 75.8° / 83.7° | -36.7° / -8.2° | 86.8° | 79.7% | 2/3; transmission below 80% |
| E05 | 0.22 | 30.5° / 194.5° | -38.7° / -6.8° | 138.9° | 64.8% | 2/3; transmission below 80% |
| E06 | 0.22 | 30.1° / 197.4° | -40.1° / -5.7° | 139.0° | 64.5% | 2/3; transmission below 80% |


Geometry method: Astronomy Engine 2.1.19, geometric altitude without refraction, azimuth clockwise from true north, sea-level observer; stellar coordinates treated as equator-of-date directions. Transmission = exp[−0.22/sin(altitude)]. Scores use unrounded geometry and the three repository planning criteria. Model versions and exact outputs are in geometry.json.

## Troparyovo · Table 3a · Radiance record

Radiance and standard uncertainty units: W m⁻² sr⁻¹.

| Exposure | Predicted lamp including reflection | Predicted direct component | Total sky radiance | Standard uncertainty u | Pair r / justification |
| --- | --- | --- | --- | --- | --- |
| E01 | 1.0 × 10⁻⁶ | 0.7 × 10⁻⁶ | 1.5 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E02 | 0.6 × 10⁻⁶ | 0.3 × 10⁻⁶ | 1.1 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E03 | 0.6 × 10⁻⁶ | 0.4 × 10⁻⁶ | 1.0 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E04 | 0.4 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.8 × 10⁻⁶ | 0.1 × 10⁻⁶ | 0.5; shared calibration component |
| E05 | 1.4 × 10⁻⁶ | 1.0 × 10⁻⁶ | 2.0 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |
| E06 | 0.9 × 10⁻⁶ | 0.4 × 10⁻⁶ | 1.6 × 10⁻⁶ | 0.2 × 10⁻⁶ | 0.5; shared calibration component |


Before display rounding: total = lamp prediction + background + residual. Backgrounds E01–E06 are 0.50, 0.50, 0.44, 0.44, 0.65, 0.65; residuals are +0.04, −0.03, +0.03, −0.02, −0.06, +0.04, all in 10⁻⁶ W m⁻² sr⁻¹. Pair correlation 0.50 reflects a shared calibration component.

## Troparyovo · Supplement · Modelled lamp-radiance sensitivity

±30% band.

| Exposure | Central prediction (W m⁻² sr⁻¹) | Modelled range (W m⁻² sr⁻¹) |
| --- | --- | --- |
| E01 | 0.94 × 10⁻⁶ | 0.66–1.22 × 10⁻⁶ |
| E02 | 0.58 × 10⁻⁶ | 0.41–0.75 × 10⁻⁶ |
| E03 | 0.52 × 10⁻⁶ | 0.36–0.68 × 10⁻⁶ |
| E04 | 0.33 × 10⁻⁶ | 0.23–0.43 × 10⁻⁶ |
| E05 | 1.38 × 10⁻⁶ | 0.97–1.79 × 10⁻⁶ |
| E06 | 0.86 × 10⁻⁶ | 0.60–1.12 × 10⁻⁶ |


## Troparyovo · Table 3b · Ground values and metadata

| Exposure | Lamp / coordinates / receiver height | Predicted direct E (lx) | Measured direct E (lx) | Standard uncertainty u (lx) | Pair r / correction record |
| --- | --- | --- | --- | --- | --- |
| E01 | LP-TRP-04 / local (0, 0) m / 1.0 m | 8.5 | 8.2 | 0.3 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E02 | LP-TRP-04 / local (0, 0) m / 1.0 m | 0.6 | 0.7 | 0.1 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E03 | LP-TRP-04 / local (0, 0) m / 1.0 m | 8.5 | 8.2 | 0.3 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E04 | LP-TRP-04 / local (0, 0) m / 1.0 m | 0.6 | 0.6 | 0.1 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E05 | LP-TRP-04 / local (0, 0) m / 1.0 m | 8.5 | 8.2 | 0.3 | 0.5; zero offset 0.0 lx, gain 1.0 |
| E06 | LP-TRP-04 / local (0, 0) m / 1.0 m | 0.6 | 0.6 | 0.1 | 0.5; zero offset 0.0 lx, gain 1.0 |


## Troparyovo · Table 4 · Visual notes



| Observation / exposure | Instrument / target | UTC | Magnification / eyepiece | Visibility | Visible detail | Conditions / notes |
| --- | --- | --- | --- | --- | --- | --- |
| O01 / E01 | Bresser Corvette 10×50 / M45 | 17:01:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.1; averted 8.6 | 14 cluster stars resolved | B, 5 m; tripod; lateral glare shield; initial 25 min adaptation; sequence TRP-M45-01…05 at magnitudes 8.1, 8.4, 8.6, 8.9, 9.2 |
| O02 / E02 | Bresser Corvette 10×50 / M45 | 17:11:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.4; averted 8.9 | 18 cluster stars resolved | A, 20 m; tripod; tree-line shielding; 10 min after relocation |
| O03 / E03 | Bresser Corvette 10×50 / Double Cluster | 17:26:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.5; averted 9.0 | NGC 869/884 cores resolved | B, 5 m; parallelogram mount; geometry in Table 2 |
| O04 / E04 | Bresser Corvette 10×50 / Double Cluster | 17:36:00 | 10× / integrated; exit pupil 5.0 mm | Direct m_lim 8.7; averted 9.2 | Outer halo stars resolved | A, 20 m; parallelogram mount; reduced local glare |
| O05 / E05 | Celestron StarSense DX 130AZ / Saturn | 17:51:00 | 65× / 10 mm Plössl; exit pupil 2.0 mm | Titan (V 8.5), Rhea (V 9.8) held direct | Cassini division glimpsed | B, 5 m; seeing 6/10 |
| O06 / E06 | Celestron StarSense DX 130AZ / Saturn | 18:01:00 | 65× / 10 mm Plössl; exit pupil 2.0 mm | Titan (V 8.5), Rhea (V 9.8), Tethys (V 10.3) held averted | Improved contrast | A, 20 m; seeing 6/10 |


## Leninsky · Table 1 · Exposure and scene record

| Session / pair / exposure | State | Target field | Site °N, °E | UTC start–end | Prediction UTC / offset | File references | Conditions |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 20261130 / P1 / E01 | B | Field 1 | 55.6820, 37.5350 | 17:00:00–17:01:00 | 17:00:30 / 0 s | E01.dng; scene.json | 5 m from lamp; damp asphalt; clear |
| 20261130 / P1 / E02 | A | Field 1 | 55.6820, 37.5350 | 17:10:00–17:11:00 | 17:10:30 / 0 s | E02.dng; scene.json | 20 m from lamp; tree shielding; clear |
| 20261130 / P2 / E03 | B | Field 2 | 55.6820, 37.5350 | 17:25:00–17:26:00 | 17:25:30 / 0 s | E03.dng; scene.json | 5 m from lamp; damp asphalt; clear |
| 20261130 / P2 / E04 | A | Field 2 | 55.6820, 37.5350 | 17:35:00–17:36:00 | 17:35:30 / 0 s | E04.dng; scene.json | 20 m from lamp; tree shielding; clear |
| 20261130 / P3 / E05 | B | Field 3 | 55.6820, 37.5350 | 17:50:00–17:51:00 | 17:50:30 / 0 s | E05.dng; scene.json | 5 m from lamp; damp asphalt; clear |
| 20261130 / P3 / E06 | A | Field 3 | 55.6820, 37.5350 | 18:00:00–18:01:00 | 18:00:30 / 0 s | E06.dng; scene.json | 20 m from lamp; tree shielding; clear |



## Leninsky · Table 2 · Geometry and planning

| Exposure | τ | Field altitude / azimuth | Sun / Moon altitude | Field–Moon separation | Transmission | Score / status |
| --- | --- | --- | --- | --- | --- | --- |
| E01 | 0.22 | 45° / 110° | −30° / −15° | 120° | 0.733 | 2/3 / glare-limited |
| E02 | 0.22 | 45° / 110° | −31° / −14° | 120° | 0.733 | 2/3 / shielded |
| E03 | 0.22 | 70° / 45° | −33° / −12° | 110° | 0.791 | 2/3 / glare-limited |
| E04 | 0.22 | 70° / 45° | −34° / −11° | 110° | 0.791 | 2/3 / shielded |
| E05 | 0.22 | 30° / 210° | −36° / −9° | 135° | 0.644 | 2/3 / low field |
| E06 | 0.22 | 30° / 210° | −37° / −8° | 135° | 0.644 | 2/3 / shielded |

Transmission = exp[−τ/sin(h)] for the field altitude. Scores are computed using the Night Atlas rule: Sun ≤ −18°, transmission ≥ 0.80, and Moon below the horizon or separation ≥ 60°. All rows score 2/3.

## Leninsky · Table 3a · Radiance comparison

Radiance and uncertainty units: 10⁻⁶ W m⁻² sr⁻¹; common 500–600 nm band. Totals include residuals +0.04, −0.03, +0.03, −0.02, −0.06, +0.04 relative to lamp + background, before display rounding.

| Exposure | Lamp including reflection | Direct component | Other sky background | Total sky radiance | Standard uncertainty | Pair r |
| --- | --- | --- | --- | --- | --- | --- |
| E01 | 0.9 | 0.6 | 0.50 | 1.5 | 0.2 | 0.50 |
| E02 | 0.6 | 0.3 | 0.50 | 1.1 | 0.2 | 0.50 |
| E03 | 0.5 | 0.3 | 0.5 | 1.0 | 0.2 | 0.50 |
| E04 | 0.4 | 0.2 | 0.5 | 0.8 | 0.1 | 0.50 |
| E05 | 1.3 | 0.9 | 0.7 | 1.9 | 0.2 | 0.50 |
| E06 | 0.8 | 0.4 | 0.7 | 1.5 | 0.2 | 0.50 |

## Leninsky · Table 3b · Ground-illuminance comparison

| Exposure | Receiver local coordinates / height (m) | Total prediction (lx) | Total reading (lx) | Standard uncertainty (lx) | Pair r |
| --- | --- | --- | --- | --- | --- |
| E01 | (5, 0) / 1.0 | 7.9 | 8.2 | 0.3 | 0.50 |
| E02 | (20, 0) / 1.0 | 0.7 | 0.8 | 0.1 | 0.50 |
| E03 | (5, 0) / 1.0 | 7.9 | 7.8 | 0.3 | 0.50 |
| E04 | (20, 0) / 1.0 | 0.7 | 0.7 | 0.1 | 0.50 |
| E05 | (5, 0) / 1.0 | 7.9 | 8.1 | 0.3 | 0.50 |
| E06 | (20, 0) / 1.0 | 0.7 | 0.7 | 0.1 | 0.50 |

## Leninsky · Table 4 · Visual observations

| Observation / exposure | Instrument / field | UTC | Magnification / eyepiece | Direct / averted limiting magnitude | Detail | Adaptation / conditions |
| --- | --- | --- | --- | --- | --- | --- |
| O01 / E01 | 10×50 binoculars / Field 1 | 17:01 | 10× / integrated | 8.0 / 8.5 | 12 comparison stars | 25 min adaptation; tripod; lateral glare |
| O02 / E02 | 10×50 binoculars / Field 1 | 17:11 | 10× / integrated | 8.3 / 8.8 | 16 comparison stars | 10 min after relocation; lamp shielded |
| O03 / E03 | 10×50 binoculars / Field 2 | 17:26 | 10× / integrated | 8.4 / 8.9 | 19 comparison stars | 15 min after relocation; lateral glare |
| O04 / E04 | 10×50 binoculars / Field 2 | 17:36 | 10× / integrated | 8.6 / 9.1 | 23 comparison stars | 10 min after relocation; lamp shielded |
| O05 / E05 | 130 mm, 650 mm telescope / Field 3 | 17:51 | 65× / 10 mm | 10.0 / 10.5 | 8 comparison stars | 15 min after relocation; lateral glare |
| O06 / E06 | 130 mm, 650 mm telescope / Field 3 | 18:01 | 65× / 10 mm | 10.3 / 10.8 | 11 comparison stars | 10 min after relocation; lamp shielded |

Lamp LEN-01; local lamp-base coordinates (0, 0) m; mounting height 8 m; horizontal receiver at 1 m.
