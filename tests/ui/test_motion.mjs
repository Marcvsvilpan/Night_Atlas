import assert from 'node:assert/strict';
import { springStep, createSpring } from '../../js/ui/spring.js';
import { releaseSpeed } from '../../js/ui/atlas-sheet.js';
import { timeBands } from '../../js/ui/sky-charts.js';

const samples = [{ height: 100, timeStamp: 0 }, { height: 140, timeStamp: 40 }];
assert.equal(releaseSpeed(samples, 45), 1000);
assert.equal(releaseSpeed(samples, 115), 0);
assert.equal(releaseSpeed([{ height: 100, timeStamp: 20 }], 20), 0);
const first = springStep(0, 0, 200, .016);
const second = springStep(first.value, first.velocity, 200, .016);
assert.ok(Math.abs(second.value - springStep(0, 0, 200, .032).value) < 1e-10);

let frame;
globalThis.requestAnimationFrame = fn => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };
const spring = createSpring(() => {});
spring.to(200);
frame(performance.now() - 2);
assert.equal(spring.value, 0);
const start = performance.now();
frame(start + 16);
const current = spring.value;
spring.to(0);
assert.equal(spring.value, current);
frame(start + 17);
assert.ok(spring.value > current, 'Momentum survives reversal');
spring.pause();
assert.equal(frame, null);
spring.set(80);
assert.equal(spring.value, 80);

const sample = (sun, moon) => ({ sun: { altitudeDeg: sun }, moon: { altitudeDeg: moon } });
assert.deepEqual(timeBands([sample(1,-1),sample(-1,-1),sample(-20,-1),sample(-20,1)]), [
  { start: 0, end: .5, kind:'day' }, { start: .5, end: 1+17/19, kind:'twilight' },
  { start: 1+17/19, end: 2.5, kind:'moonless' }, { start: 2.5, end: 3, kind:'night' }
]);
assert.deepEqual(timeBands([sample(-18,0),sample(-18,0)]), [{ start:0, end:1, kind:'night' }]);
