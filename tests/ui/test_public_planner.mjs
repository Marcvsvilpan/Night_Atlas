import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skyPoint } from '../../js/ui/sky-charts.js';
import { TARGETS } from '../../js/model/observing-model.js';
import { forecastVisibility, planningPhotometry } from '../../js/model/research-visual-limit.js';
import { searchTargets, targetMagnitudeLabel } from '../../js/ui/target-picker.js';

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
const forecast = (id, planetOverride) => forecastVisibility({ geometry, lampResult, target: TARGETS[id],
  observing: { target: id, planetOverride, opticalDepth: .05, visualInstrument: 'eye' } });

const supplemental = { m22: 5.1, m35: 5.3, m62: 6.5, m69: 7.6, m70: 7.9, m71: 8.2, m107: 7.9 };
for (const [id, value] of Object.entries(supplemental)) {
  assert.equal(TARGETS[id].magnitudeV, null);
  assert.equal(targetMagnitudeLabel(id), 'Mag ' + value.toFixed(1) + ' · SEDS');
}
assert.equal(targetMagnitudeLabel('andromeda'), targetMagnitudeLabel('m31'));
assert.equal(targetMagnitudeLabel('pleiades'), targetMagnitudeLabel('m45'));
assert.match(targetMagnitudeLabel('mars'), /varies with date/);
assert.equal(forecast('mars', { magnitude: -2 }).visible, true);
assert.equal(forecast('mars', { magnitude: 12 }).visible, false);
assert.match(forecast('mars', { magnitude: 0 }).reason, /Magnitude 0.00/);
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
  if (target.kind === 'planet' || id === 'polaris') {
    assert.ok(Number.isFinite(result.limitingMagnitude), id);
    assert.equal(result.visible, Math.abs(result.limitingMagnitude - planningPhotometry(id, target, timestamp).magnitude) <= .5
      ? null : result.limitingMagnitude > planningPhotometry(id, target, timestamp).magnitude, id);
  } else {
    assert.equal(result.visible, null, id);
    assert.equal(result.label, 'Photometry only');
    assert.equal(result.skyMagArcsec2, 21.7);
  }
  assert.doesNotMatch(result.reason, /NaN|Infinity/, id);
}

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const shell = read('web/index.html') + read('js/ui/observing-map.js');
for (const id of ['time-strip', 'time-altitude', 'observing-time', 'observing-date', 'observing-clock', 'observing-timeline', 'observing-sky']) {
  assert.equal(shell.split('id="' + id + '"').length, 2, 'Expected exactly one ' + id);
}
for (const file of ['web/index.html', 'web/research.html', 'web/benchmarks.json']) {
  assert.doesNotMatch(read(file), /\bunknown\b|unverified|Troparyovo|Leninsky|observations\.html|defense\.html/i);
}

const html = read('web/index.html');
assert.doesNotMatch(html, /id="view-research"|class="research-back"|Streetlight calibration|Path comparison|id="(?:path-svg|path-plot|calibration-study|previous-study)"|paper\.html/i);
const menu = html.match(/<nav id="workspace-menu"[^>]*>([\s\S]*?)<\/nav>/)[1];
assert.deepEqual([...menu.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(([,href,label]) => [href,label]),
  [['#map', 'Map'], ['#methods', 'Equations'], ['docs/ecology.pdf', 'Ecology']]);
assert.doesNotMatch(html, /calculator|id="lab-|id="view-analysis"|id="study-analyze"|data-workspace="(?:analysis|methods)"/i);
assert.match(html, /id="view-methods"[\s\S]*id="maths-research-analysis-models"/);
assert.doesNotMatch(menu, /validation-file|Field validation|building-diagnostics|Numerical verification|<details|<input/i);
for (const [tag, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/gi)) {
  if (href === 'docs/ecology.pdf') {
    assert.ok(menu.includes(tag));
    assert.match(tag, /type="application\/pdf"/);
    assert.match(tag, /target="_blank" rel="noopener"/);
  } else {
    assert.match(href, /^#[\w-]+$/);
  }
  assert.doesNotMatch(tag, /\sdownload(?:\s|=|>)/i);
}
assert.match(read('web/research.html'), /http-equiv="refresh" content="0; url=index.html#methods"/);
