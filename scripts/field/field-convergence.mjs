import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

// Independent changes to LOS, surface and instrument angular quadrature, followed
// by a joint refinement. Values are differences, not certified truncation bounds.
const directory = mkdtempSync(join(tmpdir(), 'night-atlas-convergence-'));
try {
  const source = resolve(process.argv[2]);
  const input = JSON.parse(readFileSync(source, 'utf8'));
  if (input.protocolVersion !== 'field-comparison/2') throw new Error('Requires field-comparison/2');
  input.scenario = resolve(dirname(source), input.scenario);
  const base = { rings: 4, sectors: 16, cells: 4, subdivisions: 256, ...input.numerical };
  const settings = [base,
    { ...base, subdivisions: base.subdivisions * 2 }, { ...base, subdivisions: base.subdivisions * 4 },
    { ...base, cells: base.cells * 2 }, { ...base, cells: base.cells * 4 },
    { ...base, rings: base.rings * 2, sectors: base.sectors * 2 },
    { ...base, rings: base.rings * 4, sectors: base.sectors * 4 },
    Object.fromEntries(Object.entries(base).map(([k,v]) => [k,v * 2]))];
  const runs = settings.map(numerical => {
    const file = join(directory, 'session.json');
    writeFileSync(file, JSON.stringify({ ...input, numerical }));
    const result = JSON.parse(execFileSync(process.execPath, [resolve('scripts/field/field-comparison.mjs'), file, '--freeze'], { maxBuffer: 20 * 1024 * 1024 }));
    if (result.excluded.length || !result.frozenPredictions.length) throw new Error('Convergence input excluded: ' + JSON.stringify(result.excluded));
    return { numerical, predictions: result.frozenPredictions.map(p => ({ session:p.session, pair:p.pair,
      baseline:p.baseline, alternative:p.alternative,
      change:p.alternative.total - p.baseline.total, directChange:p.alternative.direct - p.baseline.direct })) };
  });
  const differences = runs.slice(1).map(run => ({ numerical:run.numerical, rows:run.predictions.map((p,i) => {
    const b = runs[0].predictions[i];
    return { session:p.session, pair:p.pair, changeWm2sr:p.change - b.change,
      directChangeWm2sr:p.directChange - b.directChange,
      baselineWm2sr:p.baseline.total - b.baseline.total, alternativeWm2sr:p.alternative.total - b.alternative.total };
  }) }));
  console.log(JSON.stringify({ dataKind:input.dataKind, predictionVersion:'surface-glow/2-field', seed:null,
    note:'Apply the pilot-frozen absolute numerical budget; no automatic accuracy or convergence claim.', runs, differences }, null, 2));
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { rmSync(directory, { recursive:true }); }
