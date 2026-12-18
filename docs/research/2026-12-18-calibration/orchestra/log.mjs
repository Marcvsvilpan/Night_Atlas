import {readFileSync} from 'node:fs';
const r=JSON.parse(readFileSync(new URL('../results.json',import.meta.url)));
console.log(`# Experimental record

Exploratory simulation. SHA-256 of derived inputs ${r.profilesSha256}.
Five catalogue pages supplied 70 unique sampled IDs. 15 unavailable, 4 ambiguous. The 51 retained IES files have 27 distinct test IDs from one manufacturer. Average over products within each of 12 connected blocks then equally across blocks. Link equal distribution codes, equal test IDs, or normalized calibration pattern RMS distance below 0.02 at 5 m. No claim of representativeness. Height gap 7 m, 72 directions at 5 degree steps, targets 8 and 12 m. Normalized MAE is 100 times the mean absolute lux error divided by mean target lux per file across both rings. Radius choices 3, 5, 7, 9, 10, 11, 13, 15 m were explored after the initial 5 m analysis. Do not frame this as a prospective test. For each held-out block, minimize the training normalized error across gaps and candidate radii. Compare against a fixed 5 m regular design.

# Computed summaries
`);
console.log(JSON.stringify({direction:r.uniform,cosine:r.cosine,baseline:r.budgets,radius:r.radius.summary,fixedNine:r.fixedNine,
  byBlock:r.radius.folds.filter(x=>x.k===4),pairedNoise:r.pairedMC}));
console.log(`\nWith 4096 simulated draws, seed 180726, pairedNoise is the 9 m minus 5 m difference in percentage points at regular spacing under simultaneous errors. Uniform independent perturbations are one shared multiplicative gain ±5%, per-station additive ±0.1 lx, radial ±0.25 m and azimuth ±5 degrees. Intervals describe sensitivity to these assumptions only. See ../LITERATURE.md for evidence and citation limits.`);
