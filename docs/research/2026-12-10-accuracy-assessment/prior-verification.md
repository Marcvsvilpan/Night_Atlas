# Verification — 10 December 2026

This documentation revision uses only the supplied station record as observational evidence. Source tables are unchanged. No new measurements, scenes or exact geometry outputs were created. No application code was modified.

Commands ran from the repository root under Node v20.3.1:

| Check | Outcome |
| --- | --- |
| npm test | Failed at maths:check: mathematical source hashes require review against REFERENCE.md. The numerical runner was not reached by this command. No review stamp was applied. |
| node scripts/verify.mjs | Passed all reported groups when run independently. |
| npm run test:astronomy | Passed astronomy, observing-map, stellar-detection and replay checks. |

The v1 compatibility check reported maximum relative endpoint deviation 6.661338147750939e-16 against tolerance 1e-12 and zero angle deviation against 1e-9 degrees. Nine quadrature cases reported worst relative 256/1024 deviation 2.440e-8 against tolerance 0.005. These are numerical test outcomes, not empirical observations or accuracy bounds for Troparyovo.

No browser checks ran: this change edits documentation only. No full scene replay of the supplied observations was possible because referenced scenes are absent. No authenticity or calibration check of raw acquisitions was possible because the referenced raw files and calibration materials are absent.

Arithmetic review: central prediction differences A−B are −0.36, −0.19 and −0.52 in units of 10⁻⁶ W m⁻² sr⁻¹. Binocular limiting-magnitude changes are +0.3 for M45 and +0.2 for the Double Cluster, for both direct and averted entries. These calculations use the supplied record; no significance tests or inferred raw measurements are reported.

Implementation review identified a transmission-method difference: the source table specifies exp(−τ/sin h); current observing-model.js uses exp(−τX) with Kasten–Young airmass. The source table uses equator-of-date target directions; the public catalogue workflow rotates J2000 directions. Neither discrepancy was silently changed in the observation record.
