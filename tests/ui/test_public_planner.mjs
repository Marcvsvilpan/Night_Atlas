import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { referenceHtml } from '../../scripts/maths/maths-html.mjs';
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
  [['#map', 'Map'], ['#methods', 'Equations']]);
assert.doesNotMatch(html, /calculator|id="lab-|id="view-analysis"|id="study-analyze"|data-workspace="(?:analysis|methods)"/i);
assert.match(html, /id="view-methods"[\s\S]*id="maths-research-analysis-models"/);
assert.doesNotMatch(menu, /validation-file|Field validation|building-diagnostics|Numerical verification|<details|<input/i);
const reference = read('docs/maths/REFERENCE.md');
const firstOrigin = /^\*\*Adaptation\*\* .+$/m;
assert.throws(() => referenceHtml(reference.replace(firstOrigin, '')), /Missing source or derivation for equation 1$/);
assert.throws(() => referenceHtml(reference.replace(firstOrigin, '**Source** [unsafe](javascript:alert)')), /Check citation link/);
assert.throws(() => referenceHtml(reference.replace(firstOrigin, '**Derivation** See equation 999.')), /Invalid equation reference/);
const originPattern = /<p class="maths-origin">(.+?)<\/p>/g;
const origins = [...html.matchAll(originPattern)].map(m => m[1]);
assert.equal(origins.length, (html.match(/class="maths-equation-row"/g) ?? []).length);
const rows = html.split('class="maths-equation-row"').slice(1);
const originFor = n => origins[rows.findIndex(row => row.includes('id="equation-' + n + '"'))];
assert.equal(rows.length, 65);
for (let n = 1; n <= 94; n++) assert.equal(rows.filter(row => row.includes('id="equation-' + n + '"')).length, 1);
assert.equal(originFor(46), originFor(48));
assert.match(originFor(3), /cie\.co\.at\/eilvterm\/17-25-104/);
assert.match(originFor(18), /10\.1364\/AO\.28\.004735/);
assert.match(originFor(18), /href="#equation-77"/);
assert.match(originFor(22), /Night Atlas/);
assert.match(originFor(69), /10\.1016\/S0010-4655\(98\)00154-4"/);
assert.match(originFor(93), /10\.1086\/132921/);
assert.throws(() => referenceHtml(reference.replace(firstOrigin, '**Derivation** See equation 2.')), /Invalid equation reference/);
assert.throws(() => referenceHtml(reference.replace('**Core (3)**', '**Core (4)**')), /Out of order/);
for (const note of origins) {
  for (const [tag, href] of note.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/gi)) {
    if (/^#equation-\d+$/.test(href)) assert.ok(html.includes('id="' + href.slice(1) + '"'));
    else {
      assert.equal(new URL(href).protocol, 'https:');
      assert.match(tag, /target="_blank" rel="noopener noreferrer"/);
    }
  }
}
for (const [tag, href] of html.replace(originPattern, '').matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/gi)) {
  assert.match(href, /^#[\w-]+$/);
  assert.doesNotMatch(tag, /\sdownload(?:\s|=|>)/i);
}
assert.match(read('web/research.html'), /http-equiv="refresh" content="0; url=index.html#methods"/);
