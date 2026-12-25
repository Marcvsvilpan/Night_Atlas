import assert from 'node:assert/strict';
import { intensity } from '../../data/catalogues/lamp-intensity.js';
import { catalogueLux, singleLampComparison } from '../../js/ui/lamp-catalogue.js';

for (const [i, [angle, low, median, high]] of intensity.entries()) {
  assert.ok(0 <= low && low <= median && median <= high);
  if (i > 0) assert.ok(angle > intensity[i - 1][0]);
}
for (const args of [[0, 7], [-1, 7], [20, 0], [20, -1], [Infinity, 1], [1, NaN], [1000, 7]]) {
  assert.equal(catalogueLux(...args), null);
}
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-8);
close(catalogueLux(5, 7).median, 10.73324994);
close(catalogueLux(20, 7).median, .28999703);
close(catalogueLux(10, 14).median * 4, catalogueLux(5, 7).median);

const lamp = { id: 'one', heightM: 8 };
const scene = { dim: 1, fixtures: [lamp] };
const compare = () => singleLampComparison(scene, { h_observer: 1 }, { id: 'one', horizontalDistanceM: 5 });
assert.deepEqual(compare(), catalogueLux(5, 7));
for (const change of [{ dim: .5 }, { enabled: false }, { directReference: { lux: 1 } }]) {
  scene.fixtures = [{ ...lamp, ...change }];
  assert.equal(compare(), null);
}
scene.fixtures = [lamp];
scene.dim = .5;
assert.equal(compare(), null);
