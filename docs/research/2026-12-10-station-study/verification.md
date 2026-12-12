# Verification — numerical accuracy revision, 11 December 2026

The current assessment runs production photometry, preview, radiance, surface transport and astronomy modules, parses field ground tables directly, and saves every benchmark input, reference, output and source hash in [results.json](../2026-12-11-numerical-accuracy/results.json). The generated research section appears in the manuscript and public research page.

All nine check groups passed. Maximum surface refinement difference: 0.113741%; independent direct-radiance integration difference: 2.224391e-9 relative; direct photometry difference: 9.141666e-16 relative. Leninsky geometry replay differs by up to 3.221337° for the Sun and 7.991804° for the Moon. Source observations were preserved. The original npm test suite, including maths:check and all twelve verification groups, passed on 11 December.

Reproduce with npm run research:accuracy; verify saved results and generated sections with npm run research:accuracy -- --check. Numerical agreement is scoped to the stated reference problems; full field replay remains unavailable.

---

# Verification — accuracy assessment revision, 10 December 2026

This revision changes research prose, the public research and defense documents, and derived research records. Application code, styles and original observation records were not changed.

## Checks performed for this revision

- All eleven source table sections, including their supplied notes and sensitivity supplement, were checked for verbatim inclusion in the manuscript. The public research page contains seventeen tables: eleven source tables and six derived or assessment tables.
- Ground values were parsed from source Table 3b at each site. Bias, MAE, RMSE and station-change errors were calculated separately by site. Decimal arithmetic independently checked the exposure metrics against the stored results with absolute tolerance 1e−12 lx. Six radiance contrasts were independently checked against the source values with tolerance 1e−12 in displayed radiance units.
- All research and defense HTML link destinations were checked for local existence. Generated pages retain the existing styles and keyboard-focusable table regions with column headers.
- The source record SHA-256 matches the checksum in the derived results; the original record was not rewritten.

Ground results (displayed data): Troparyovo bias +0.133 lx, MAE 0.167 lx, RMSE 0.216 lx, station-change MAE 0.333 lx. Leninsky bias −0.083 lx, MAE 0.117 lx, RMSE 0.158 lx, station-change MAE 0.167 lx. Three decimals describe arithmetic, not instrument precision. The manuscript gives the error convention and equal row weighting; the endpoints are not pooled.

No browser checks or numerical application suites were run for this documentation-only revision. HTML structure and local links were checked, but visual rendering and live map behavior were not exercised. No new scene replay, measurement authentication, calibration verification, or empirical accuracy validation was possible from the supplied record.

## Historical checks, not rerun

The previous verification note is preserved in [prior-verification.md](../2026-12-10-accuracy-assessment/prior-verification.md). It records npm test stopping at maths:check because mathematical source hashes required review, followed by successful independent numerical and astronomy runners. This revision does not claim that the prior maths:check failure has been resolved.

The manuscript labels the previously reported replay and quadrature deviations as historical numerical results. They are not current test results or empirical error bounds.

## Reproduction data

[derived-results.json](../2026-12-10-accuracy-assessment/derived-results.json) stores the source path and SHA-256, displayed ground inputs, signed error convention, pair changes and numerical summaries. For each site, calculate e = prediction − reading; bias = mean(e), MAE = mean(abs(e)), RMSE = sqrt(mean(e²)). Pair adjacent B/A rows, calculate A−B for predictions and readings, and average absolute differences between these changes. No fitted parameters, stochastic sampling or seeds are involved. No new physical model version is asserted.
