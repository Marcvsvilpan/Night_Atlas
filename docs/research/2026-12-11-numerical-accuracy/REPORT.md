# Numerical accuracy assessment

## Numerical accuracy of the current application

The run timestamp and runtime are recorded in results.json. The current application modules were executed against closed-form photometric references, independently implemented path and angular integrals, and finer numerical grids. The table reports maximum errors, rather than a single overall accuracy percentage. Relative errors are fractions: 0.005 means 0.5%. Tolerances are engineering verification criteria for these cases, not field acceptance thresholds. Full inputs, outputs, reference values and source SHA-256 hashes are saved with the results.

| Check | Cases | Maximum error | Tolerance | Error units | Result |
| --- | --- | --- | --- | --- | --- |
| Direct receiver photometry | 72 | 7.618e-16 | 1.000e-12 | relative | PASS |
| Public preview point illuminance | 36 | 5.891e-16 | 1.000e-12 | relative | PASS |
| Disk mean illuminance | 2 | 9.368e-7 | 0.001000 | relative | PASS |
| Opaque wall shadow area | 1 | 1.800e-5 | 0.000200 | fraction of disk | PASS |
| Direct sky radiance vs independent integration | 9 | 2.224e-9 | 0.005000 | relative | PASS |
| Independent radiance reference stability | 9 | 3.827e-13 | 1.000e-7 | relative | PASS |
| Direct sky radiance refinement | 9 | 2.216e-9 | 0.005000 | relative | PASS |
| Mounted lamp sky radiance | 12 | 5.891e-6 | 1.000e-5 | relative | PASS |
| Mounted lamp reference stability | 12 | 3.889e-10 | 1.000e-6 | relative | PASS |
| Surface transport refinement | 6 | 0.001137 | 0.005000 | relative | PASS |
| Surface intercepted power | 1 | 0.000162 | 0.001000 | relative | PASS |

11 of 11 numerical check groups passed. The largest default-to-fine surface-transport difference was 0.1137%. This is a convergence result for the benchmark scene, not a bound on real-sky prediction error. The independent sky integral tests the same physical scattering assumptions using a different numerical method.

### Reference calculations and coverage

Direct receiver photometry: Closed-form cosine-power point-source illuminance; 13,416 downward lm.

Public preview point illuminance: Closed-form reference evaluated independently of the production helper.

Disk mean illuminance: Exact open-disk flux integral; wall reference subtracts a 200,000-bin independent radial integral of the circular segment.

Opaque wall shadow area: Exact circle-segment area divided by disk area.

Direct sky radiance vs independent integration: Composite Simpson integration in metres, 400,000 intervals; same physics, independently implemented integrand.

Independent radiance reference stability: 200,000 versus 400,000 physical path intervals.

Direct sky radiance refinement: Production 256 versus 1,024 log-Gauss subdivisions.

Mounted lamp sky radiance: Independent Simpson integration from the exact height crossing, 800,000 intervals. The previous solver uses the same lamp and observer positions.

Mounted lamp reference stability: Difference between 400,000 and 800,000 Simpson intervals.

Surface transport refinement: Stored synthetic 8 m square scene; default 8×8 / 256 versus 32×32 / 1,024. Convergence is not an independent physical reference.

Surface intercepted power: Independent angular integral of an 8 m square at 10 m lamp height, no extinction; 200,000 azimuth samples.

The 72 direct-receiver cases span horizontal distances 0, 5, 20 and 100 m; lamp heights 4, 8 and 20 m; receiver heights 0 and 1 m; and downward exponents 0, 1 and 1.7. The 36 public-preview cases span the same distances and lamp heights at dimming factors 0.1, 0.5 and 1. The nine direct-radiance cases cover source distances 100, 1,000 and 10,000 m, viewing elevations 10°, 45° and 90°, optical depth 0.05 and a source in the viewing azimuth. Independent integration uses 400,000 Simpson intervals in physical path length, with 200,000 intervals as its stability check. Surface refinement covers a single unobstructed 8 m square at reflectances 0, 0.2 and 0.6. These checks do not establish accuracy for every geometry, atmosphere, spectrum or visual-detection prediction.

### Errors against the reported field readings

Ground errors were recomputed directly from both source Table 3b sections, with equal row weights, no parameter fitting and error = prediction − reading. Each site has six exposures and three sequential station pairs. Bias is mean error; MAE is mean absolute error; RMSE is the square root of mean squared error. Station-change errors compare predicted and observed A minus B. Direct and total illuminance remain separate endpoints. These quantify agreement of the supplied predictions with the supplied readings; missing scene files prevent exact replay of these field predictions. A separate conditional calculation runs the current application with documented default lamp inputs; see the conditional field report.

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

[Full numerical results and source hashes](results.json). [Conditional field calculations](../2026-12-11-field-engine/REPORT.md).
