import assert from 'node:assert/strict';
import { moonlightNL, skyBrightnessNL } from '../../js/model/moonlight.js';
import { forecastVisibility } from '../../js/model/research-visual-limit.js';
import { TARGETS } from '../../js/model/observing-model.js';

const tau = .172 * Math.LN10 / 2.5;
const geometry = (phase, rho = 60) => ({
  moonIlluminatedFraction: (1 + Math.cos(phase * Math.PI / 180)) / 2,
  moon: { altitudeDeg: 30 }, sun: { altitudeDeg: -28 },
  target: { altitudeDeg: 90 - Math.abs(rho - 60), moonSeparationDeg: rho }
});

// Krisciunas & Schaefer (1991), Table 2, nL. The 5° column is outside the fit.
for (const [phase, ...brightness] of [
  [30, 1160, 530, 437, 818], [60, 541, 247, 204, 381],
  [90, 217, 99, 82, 153], [120, 63, 29, 24, 44]
]) {
  for (const [i, rho] of [30, 60, 90, 120].entries()) {
    assert.equal(Math.round(moonlightNL(geometry(phase, rho), tau)), brightness[i]);
  }
}
assert.equal(Math.round(skyBrightnessNL(21.587)), 79);
assert.equal(moonlightNL(geometry(30, 9.99), tau), null);
assert.equal(moonlightNL(geometry(30), 0), 0);
assert.equal(moonlightNL(geometry(NaN), tau), null);
assert.ok(moonlightNL(geometry(0), tau) > moonlightNL(geometry(7), tau));
const dark = { ...geometry(60), moon: { altitudeDeg: -2 } };
assert.equal(moonlightNL(dark, tau), 0);

const forecast = (position, lamp = 0, magnitude = 2) => forecastVisibility({
  geometry: position, target: TARGETS.mars,
  observing: { target:'mars', opticalDepth: tau, planetOverride: { magnitude } },
  lampResult: { obstruction: { status:'unobstructed' }, skyWm2sr: lamp }
});
assert.equal(forecast(dark).limitingMagnitude, 6.5);
assert.equal(forecast(dark, 0, 6).visible, null);
assert.equal(forecast(dark, 0, 7).visible, null);
assert.equal(forecast(geometry(60, 5)).visible, null);
assert.equal(forecast({ ...dark, sun: { altitudeDeg: -17 } }).visible, null);
assert.equal(forecast({ ...dark, target: { altitudeDeg: 8 } }).visible, null);
assert.equal(forecast({ ...dark, target: { altitudeDeg: -1 } }).visible, false);
assert.ok(forecast(geometry(60, 30)).limitingMagnitude < forecast(geometry(60, 90)).limitingMagnitude);
const penalty = lamp => forecast(dark, lamp).limitingMagnitude - forecast(geometry(60), lamp).limitingMagnitude;
assert.ok(penalty(0) > penalty(1e-6) && penalty(1e-6) > 0);
console.log('Lunar background, linear addition, forecast limits and 16 published examples passed.');
