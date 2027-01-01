// Check the worked example with metre steps and square-metre patches.
// No planner imports. Coordinates in metres, with the observer at (0,0,0).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { PI, cos, sin, sqrt, exp, log10 } = Math;
const flux = 120 * 130, down = .86 * flux, up = .14 * flux; // lm
const beta = .05 / 8000; // scattering per metre

// Direct lux at a horizontal point (x,y). Lamp at (10,0,10).
function meter(x, y) {
  const R = sqrt((x - 10) ** 2 + y ** 2 + 10 ** 2);
  const lux = down / PI * (10 / R) ** 2 / R ** 2;
  return { R, lux };
}

// Direction of Polaris, rounded to 0.01 degree.
const alt = 42.88 * PI / 180, az = 359.54 * PI / 180;
const east = cos(alt) * sin(az), north = cos(alt) * cos(az), vertical = sin(alt);

// Add light from one upward emitter, starting at its height.
function sky(x, y, z, peakWsr) {
  const end = 8000 / vertical;
  let sum = 0;
  for (let start = z / vertical; start < end; start += 1) {
    const ds = Math.min(1, end - start), s = start + ds / 2;
    const dx = s * east - x, dy = s * north - y, dz = s * vertical - z;
    const r = sqrt(dx * dx + dy * dy + dz * dz);
    const c = -(dx * east + dy * north + dz * vertical) / r;
    const phase = 3 * (1 + c * c) / (16 * PI);
    // Pavement emits with a cosine. The lamp sends equal intensity upward.
    const intensity = z === 0 ? peakWsr * dz / r : peakWsr;
    sum += intensity / r ** 2 * exp(-beta * (r + s)) * beta * phase * ds;
  }
  return sum; // W per square metre per steradian
}

const direct = sky(10, 0, 10, up / (2 * PI * 683));
let ground = 0;
for (let x = 6.5; x < 14; x++) for (let y = -3.5; y < 4; y++) {
  const { R, lux } = meter(x, y);
  const watts = lux * 1 * exp(-beta * R) / 683; // one square metre
  ground += sky(x, y, 0, .2 * watts / PI);
}
const dark = 108000 * 10 ** (-.4 * 21.7);
const ratio = 1 + 683 * (direct + ground) / dark;
const limit = 6.5 - 1.25 * log10(ratio) - 1.086 * .05 * (1.468 - 1);

// The example file enters only after the calculation, for comparison.
const file = new URL('../../docs/examples/one-lamp.json', import.meta.url);
const { results } = JSON.parse(readFileSync(file));
const lux = meter(0, 0).lux;
console.log({ lux, uplightNW: direct * 1e9, groundNW: ground * 1e9, totalNW: (direct + ground) * 1e9, limit });
assert.ok(Math.abs(lux - results.groundLux) < .001);
assert.ok(Math.abs(direct / results.pathsWm2sr.direct - 1) < .001);
assert.ok(Math.abs(ground / results.pathsWm2sr.ground - 1) < .003);
assert.ok(Math.abs(limit - results.forecast.limitingMagnitude) < .001);
