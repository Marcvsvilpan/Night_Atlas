import assert from 'node:assert/strict';
import { previewFixture } from '../../js/model/atlas-preview-physics.js';
import { fixture, syntheticWall } from '../fixtures/building-case.mjs';
import { createGroundPreview, previewInput, previewPerLumen } from '../../js/ui/ground-preview.js';
import { dotColor, sampleLuxDots } from '../../js/ui/lux-palette.js';

const walls = syntheticWall();
walls[0].facadeReflectance = .4;
for (const lamp of [
  { ...fixture, dim: .65 },
  { ...fixture, directReference: { lux: 8, separationM: 10, radiusM: 4 } },
  { ...fixture, enabled: false }
]) {
  const full = previewFixture(lamp, walls, .75);
  const input = previewInput(lamp, .75);
  const unit = previewPerLumen(input.lamp, walls);
  for (const key of ['meanGroundLux', 'peakGroundLux']) {
    assert.ok(Math.abs(full[key] - unit[key] * input.flux) < 1e-10);
  }
  assert.equal(unit.upwardVisibility, full.upwardVisibility);
  const dots = sampleLuxDots(full.groundRadiusM, (r,x,y,size) =>
    (full.shadowedAt(x,y,size) ? 0 : full.directLuxAt(r)) + full.reflectedLuxAt(x,y));
  assert.deepEqual(unit.dots.map(d => dotColor(d, input.flux)).filter(color => color[3]), dots.map(d => d.color));
}

// Simulate delayed worker replies across a drag, tile refresh, and dimming.
let worker, updates = 0;
const jobs = [];
globalThis.Worker = class {
  constructor() { worker = this; }
  postMessage(job) { jobs.push(job); }
  terminate() {}
};
const preview = createGroundPreview(() => updates++);
const moved = { ...fixture, lon: .001 };
const submit = (lamp, buildings = walls) => preview.update([lamp], buildings, 1)[0];
const complete = () => worker.onmessage({ data: { ...jobs.shift(), trace: {
  meanGroundLux: 1, peakGroundLux: 2, directMeanLux: .8, reflectedMeanLux: .2, multiBounceMeanLux: .05
} } });
assert.equal(submit(fixture), undefined);
assert.equal(submit(moved), undefined);
assert.equal(jobs.length, 1);
complete();
assert.equal(submit(moved), undefined);
assert.equal(jobs[0].buildings, undefined);
const open = [];
assert.equal(submit(moved, open), undefined);
complete();
assert.equal(submit(moved, open), undefined);
assert.equal(jobs[0].buildings, open);
complete();
assert.equal(submit({ ...moved, dim: .5 }, open).meanGroundLux, fixture.wattage * fixture.efficacyLmW * .5);
assert.equal(submit({ ...moved, dim: .5 }, open).multiBounceMeanLux, fixture.wattage * fixture.efficacyLmW * .025);
assert.equal(submit({ ...moved, enabled: false }, open).multiBounceMeanLux, 0);
assert.equal(submit({ ...moved, wattage: 40 }, open).peakGroundLux, 2 * 40 * fixture.efficacyLmW);
assert.equal(jobs.length, 0);
assert.equal(updates, 3);
preview.dispose();
delete globalThis.Worker;
