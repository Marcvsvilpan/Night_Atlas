import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderAccuracyReport } from '../../scripts/research/research-accuracy-report.mjs';

// A failed scientific check must never produce an all-passed narrative.
const result = JSON.parse(readFileSync(new URL('../../docs/research/2026-12-11-numerical-accuracy/results.json', import.meta.url)));
const root = mkdtempSync(join(tmpdir(), 'night-atlas-report-'));
try {
  result.checks[0].passed = false;
  result.allNumericalChecksPassed = false;
  renderAccuracyReport(result, root, '.', false);
  const report = readFileSync(join(root, 'REPORT.md'), 'utf8');
  assert.ok(report.includes(`${result.checks.length - 1} of ${result.checks.length} numerical check groups passed.`));
  assert.ok(report.includes('| FAIL |'));
  assert.ok(!report.includes('All nine check groups passed'));
  renderAccuracyReport(result, root, '.', true);
  result.checks[0].passed = true;
  assert.throws(() => renderAccuracyReport(result, root, '.', true), /Stale generated research/);
} finally {
  rmSync(root, { recursive: true, force: true });
}
