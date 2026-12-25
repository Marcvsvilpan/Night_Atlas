import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runBenchmarks } from './numerical-cases.mjs';

const root = new URL('../../', import.meta.url);
const snapshot = new URL('web/benchmarks.json', root);
const scene = 'tests/fixtures/transport-v1.json';
const read = file => readFileSync(new URL(file, root), 'utf8');

function sourceHashes() {
  const sources = [
    scene, 'scripts/checks/numerical-cases.mjs', 'js/vendor/astronomy-engine.js',
    ...readdirSync(new URL('js/model/', root), { recursive: true })
      .filter(name => /\.m?js$/.test(name)).map(name => 'js/model/' + name)
  ];
  return Object.fromEntries(sources.sort().map(file => [
    file, createHash('sha256').update(read(file)).digest('hex')
  ]));
}

export function validateBenchmarks(data) {
  if (data.schema !== 'night-atlas-benchmarks/1' || !data.checks.length) {
    throw new Error('Invalid benchmark snapshot');
  }
  for (const check of data.checks) {
    const errors = check.cases.map(row => row[check.metric]);
    if (!check.passed || !errors.length || check.n !== errors.length ||
        !errors.every(x => Number.isFinite(x) && x >= 0) || Math.max(...errors) !== check.worst ||
        !Number.isFinite(check.tolerance) || check.worst > check.tolerance) {
      throw new Error('Inconsistent benchmark: ' + check.name);
    }
  }
  assert.deepEqual(data.sourceHashes, sourceHashes(), 'Stale benchmark inputs. Run npm run benchmarks:update');
}

function main(mode) {
  if (mode === '--write') {
    const data = {
      schema: 'night-atlas-benchmarks/1', generatedAt: new Date().toISOString(),
      runtime: process.version, checks: runBenchmarks(read(scene)), sourceHashes: sourceHashes()
    };
    validateBenchmarks(data);
    writeFileSync(snapshot, JSON.stringify(data, null, 2) + '\n');
    console.table(data.checks.map(({ name, n, worst, tolerance }) => ({ name, n, worst, tolerance })));
    return;
  }
  if (mode && mode !== '--check') throw new Error('Use --check or --write');
  const data = JSON.parse(readFileSync(snapshot, 'utf8'));
  validateBenchmarks(data);
  // Exact floating-point replay runs on the reference platform in CI.
  if (mode === '--check') assert.deepEqual(runBenchmarks(read(scene)), data.checks);
  console.log('Verified ' + data.checks.length + ' numerical benchmark groups.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv[2]);
