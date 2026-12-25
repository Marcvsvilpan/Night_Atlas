import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateBenchmarks } from '../../scripts/checks/benchmarks.mjs';

const snapshot = JSON.parse(readFileSync(new URL('../../web/benchmarks.json', import.meta.url)));
validateBenchmarks(snapshot);
assert.ok(!('field' in snapshot) && !('geometry' in snapshot));
for (const mutate of [
  c => { c.passed = false; },
  c => { c.worst = 0; },
  c => { c.tolerance = 0; },
  c => { c.cases.pop(); },
  c => { c.cases[0][c.metric] = null; }
]) {
  const copy = structuredClone(snapshot);
  mutate(copy.checks[0]);
  assert.throws(() => validateBenchmarks(copy), /Inconsistent benchmark/);
}
assert.throws(() => validateBenchmarks({ ...snapshot, sourceHashes: {} }), /Stale benchmark inputs/);
