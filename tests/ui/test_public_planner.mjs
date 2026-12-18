import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skyPoint } from '../../js/ui/sky-charts.js';
import { TARGETS } from '../../js/model/observing-model.js';
import { forecastVisibility, planningPhotometry } from '../../js/model/research-visual-limit.js';
import { searchTargets, targetMagnitudeLabel } from '../../js/ui/target-picker.js';
import { benchmarkData, syncPublicResearch } from '../../scripts/site/public-research.mjs';

for (const [altitudeDeg, azimuthDeg, x, y] of [
  [90, 0, 0, 0], [0, 0, 0, -98], [0, 90, -98, 0], [0, 180, 0, 98], [45, 270, 49, 0]
]) {
  const { cx, cy } = skyPoint({ altitudeDeg, azimuthDeg });
  assert.ok(Math.abs(cx - x) < 1e-10 && Math.abs(cy - y) < 1e-10);
}

const timestamp = '2026-12-15T01:00:00Z';
const geometry = { timestamp, target: { altitudeDeg: 90 }, sun: { altitudeDeg: -28 },
  moon: { altitudeDeg: -20 }, moonIlluminatedFraction: .3 };
const lampResult = { obstruction: { status: 'unobstructed' }, skyWm2sr: 0 };
const forecast = id => forecastVisibility({ geometry, lampResult, target: TARGETS[id],
  observing: { target: id, opticalDepth: .05, visualInstrument: 'eye' } });

const supplemental = { m22: 5.1, m35: 5.3, m62: 6.5, m69: 7.6, m70: 7.9, m71: 8.2, m107: 7.9 };
for (const [id, value] of Object.entries(supplemental)) {
  assert.equal(TARGETS[id].magnitudeV, null);
  assert.equal(targetMagnitudeLabel(id), 'Mag ' + value.toFixed(1) + ' · SEDS');
}
assert.equal(targetMagnitudeLabel('andromeda'), targetMagnitudeLabel('m31'));
assert.equal(targetMagnitudeLabel('pleiades'), targetMagnitudeLabel('m45'));
assert.match(targetMagnitudeLabel('mars'), /varies with date/);
assert.match(targetMagnitudeLabel('mars', timestamp), /Mag -?[0-9.]+ · Astronomy Engine/);
assert.equal(searchTargets('M 102')[0][0], 'm102');
assert.equal(targetMagnitudeLabel('m102'), 'Coordinates only');
assert.equal(forecast('m102').visible, null);
assert.match(forecast('m102').reason, /M101/);
for (const [id, target] of Object.entries(TARGETS)) {
  assert.doesNotMatch(targetMagnitudeLabel(id, timestamp), /unknown|unverified|unavailable|NaN/i);
  if (id === 'm102') continue;
  assert.ok(Number.isFinite(planningPhotometry(id, target, timestamp).magnitude), id);
  const result = forecast(id);
  assert.equal(typeof result.visible, 'boolean', id);
  assert.doesNotMatch(result.reason, /NaN|Infinity/, id);
}

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const shell = read('web/index.html') + read('js/ui/observing-map.js');
for (const id of ['time-strip', 'time-altitude', 'observing-time', 'observing-date', 'observing-clock', 'observing-timeline', 'observing-sky']) {
  assert.equal(shell.split('id="' + id + '"').length, 2, 'Expected exactly one ' + id);
}
const result = JSON.parse(read('docs/research/2026-12-11-numerical-accuracy/results.json'));
const published = benchmarkData(result);
assert.deepEqual(published, JSON.parse(read('web/benchmarks.json')));
assert.ok(!('field' in published) && !('geometry' in published));
for (const mutate of [
  c => { c.passed = false; },
  c => { c.worst = 0; },
  c => { c.tolerance = 0; },
  c => { c.cases.pop(); },
  c => { c.cases[0][c.metric] = null; }
]) {
  const copy = structuredClone(result);
  mutate(copy.checks[0]);
  assert.throws(() => benchmarkData(copy), /Inconsistent benchmark/);
}
for (const file of ['web/index.html', 'web/research.html', 'web/benchmarks.json']) {
  assert.doesNotMatch(read(file), /\bunknown\b|unverified|Troparyovo|Leninsky|observations\.html|defense\.html/i);
}
syncPublicResearch(true);

for (const page of ['web/index.html', 'web/research.html', 'web/paper.html']) {
  const html = read(page);
  for (const [tag, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/gi)) {
    assert.match(href, /^(?:(?:index|research|paper)\.html)?(?:#[\w-]+)?$/, page + ' ' + href);
    assert.doesNotMatch(tag, /\sdownload(?:\s|=|>)/i);
  }
  assert.doesNotMatch(html, /id="path-svg"/);
}
assert.match(read('web/paper.html'), /id="ref-6".*Signify/);
assert.match(read('web/research.html'), /session_id,environment,role,unit,distance_m/);
