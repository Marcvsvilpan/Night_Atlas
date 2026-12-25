import assert from 'node:assert/strict';
import { previewFixture } from '../../js/model/atlas-preview-physics.js';
import { fixture, syntheticWall } from '../fixtures/building-case.mjs';

const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, [a, b, tol].join(' vs '));
const sum = values => values.reduce((a, b) => a + b, 0);
const canyon = (rho, extent = 1) => [-1, 1].map(s => ({
  id: s < 0 ? 'west' : 'east', heightM: 20, facadeReflectance: rho,
  ring: syntheticWall()[0].ring.map(([x, y]) => [s * x, extent * y])
}));

// Independent area integral for parallel, infinitely long walls at x=±5.
// For an isotropic downward lamp, projecting the direction onto the x,z
// plane gives a uniform angle. Integrate the Lambertian view factor along
// the infinite street analytically, leaving only the height integral.
function parallelWalls(rho, count) {
  const width = 10, h = 10, dz = 20 / count;
  const z = Array.from({ length: count }, (_, i) => (i + .5) * dz);
  const toGround = z.map(a => .5 * (1 - a / Math.hypot(width, a)));
  const kernel = z.map((_, k) => dz * width ** 2 / (2 * Math.hypot(width, k * dz) ** 3));
  let light = z.map(a => a > h ? 0 : rho * dz * width / (Math.PI * ((width / 2) ** 2 + (h - a) ** 2)));
  const orders = [];
  for (let order = 0; order < 8; order++) {
    orders.push(light.reduce((s, v, i) => s + v * toGround[i], 0));
    light = z.map((_, i) => rho * light.reduce((s, v, j) => s + v * kernel[Math.abs(i - j)], 0));
  }
  return orders;
}

const rho = .4;
const source = { ...fixture, downExponent: 0, ufr: 0, wattage: 1, efficacyLmW: 1 };
const reference = parallelWalls(rho, 512);
const trace = previewFixture(source, canyon(rho, 500), 1, { groundRadiusM: 10000, rings: 4, azimuths: 8 });
assert.equal(trace.diskLmByBounce.length, reference.length);
reference.forEach((v, i) => close(trace.diskLmByBounce[i], v, .02 * v));
close(trace.fluxBudget.reflectedDiskLm, sum(reference), .01 * sum(reference));

function checkFlux(t) {
  const b = t.fluxBudget;
  assert.ok(Object.values(b).every(lm => lm >= 0));
  close(b.interceptedLm, b.reflectedLm + b.absorbedLm, 1e-8);
  close(b.reflectedLm, b.reflectedDiskLm + b.reflectedOutsideDiskLm + b.reflectedUpwardLm +
    b.reflectedBlockedLm + b.unresolvedLm, 1e-6);
  close(b.downwardLm + b.upwardLm, b.directDiskLm + b.directOutsideDiskLm +
    b.upwardOutsideTransportLm + b.interceptedLm, 1e-8);
  const area = Math.PI * t.groundRadiusM ** 2;
  close(b.reflectedDiskLm, sum(t.diskLmByBounce), 1e-7);
  close(area * t.multiBounceMeanLux, sum(t.diskLmByBounce.slice(1)), 1e-8);
  close(t.meanGroundLux * area, b.directDiskLm + b.reflectedDiskLm, 1e-8);
}

const rings = 12, azimuths = 32;
const run = (walls, maxBounces, dim = 1) => previewFixture(fixture, walls, dim,
  { summaryAzimuths: 64, rings, azimuths, maxBounces });
const walls = canyon(rho);
const first = run(walls, 1), second = run(walls, 2), full = run(walls);
const mirror = run(canyon(1));
for (const t of [trace, first, second, full, mirror]) checkFlux(t);
assert.equal(full.directMeanLux, first.directMeanLux);
assert.equal(full.diskLmByBounce[0], first.diskLmByBounce[0]);
assert.equal(first.multiBounceMeanLux, 0);
assert.equal(first.wallExitance.size, 0);
assert.ok(full.multiBounceMeanLux > 0);
close(full.meanGroundLux - first.meanGroundLux, full.multiBounceMeanLux, 1e-9);
assert.ok(full.fluxBudget.unresolvedLm > 0);
assert.ok(mirror.fluxBudget.unresolvedLm > full.fluxBudget.unresolvedLm);
assert.ok(sum(full.diskLmByBounce.slice(1)) < first.fluxBudget.unresolvedLm);
let deposited = 0;
full.multiBounceCells.forEach((v, i) => {
  assert.ok(v >= 0 && v <= full.reflectedCells[i]);
  deposited += v * Math.PI * (2 * (i % rings) + 1) * (full.groundRadiusM / rings) ** 2 / azimuths;
});
close(deposited, sum(full.diskLmByBounce.slice(1)), 1e-8);

// The light left at the first cutoff is precisely the flux re-emitted
// from the second wall. Verify the spatial grid conserves this flux too.
assert.equal(second.wallExitance.size, 2);
let exitanceLm = 0;
for (const { exitance, area } of second.wallExitance.values()) {
  assert.ok(exitance.every(v => v >= 0));
  exitanceLm += area * sum(exitance);
}
close(exitanceLm, first.fluxBudget.unresolvedLm, 1e-7);
const darker = run(canyon(rho / 2)), dimmed = run(walls, 8, .5);
full.diskLmByBounce.forEach((v, i) => {
  close(darker.diskLmByBounce[i], v * .5 ** (i + 1), 1e-10);
  close(dimmed.diskLmByBounce[i], v / 2, 1e-10);
});
const absorber = run([walls[0], { ...walls[1], facadeReflectance: 0 }]);
assert.equal(absorber.multiBounceMeanLux, 0);
assert.equal(absorber.wallExitance.size, 0);
assert.equal(run(walls, 8, 0).meanGroundLux, 0);
assert.throws(() => run(walls, 0), RangeError);
