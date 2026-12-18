import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { previewFixture } from '../../js/model/atlas-preview-physics.js';
import { previewGeometry } from '../../js/model/scene-geometry-adapters.js';
import { intersectSegment } from '../../js/model/scene-geometry.js';
import { sampleLuxDots } from '../../js/ui/lux-palette.js';
import { fixture, syntheticWall } from '../fixtures/building-case.mjs';

// Synthetic scene: 500 distant footprints, identical to the stall reproduction.
const buildings = Array.from({ length: 500 }, (_, i) => {
  const x = .01 + (i % 25) * .001, y = .01 + Math.floor(i / 25) * .001;
  return { heightM: 12, ring: [[x,y],[x+.0001,y],[x+.0001,y+.0001],[x,y+.0001],[x,y]] };
});
const start = performance.now();
const trace = previewFixture(fixture, buildings);
const previewMs = performance.now() - start;
const dotsStart = performance.now();
const dots = sampleLuxDots(trace.groundRadiusM, (r,x,y,size) => trace.shadowedAt(x,y,size) ? 0 : 10);
const dotsMs = performance.now() - dotsStart;
assert.equal(dots.length, 1215);
assert.equal(trace.upwardVisibility, 1);

// Exact boolean agreement with the full geometry, including footprint edges,
// outside-preview queries and an enclosing building with no nearby vertices.
const enclosing = { heightM: 20, ring: [[-.01,-.01],[.01,-.01],[.01,.01],[-.01,.01],[-.01,-.01]] };
for (const scene of [buildings, [...syntheticWall(), ...buildings], [enclosing]]) {
  const preview = previewFixture(fixture, scene);
  const geometry = previewGeometry(scene, fixture);
  for (const [x,y] of [[0,0],[4,0],[6,0],[20,5],[-20,5],[1200,1200]]) {
    for (const size of [0, .5]) {
      const points = [[x,y], ...(size ? [[x+size,y],[x-size,y],[x,y+size],[x,y-size]] : [])];
      const expected = points.some(([a,b]) => Boolean(intersectSegment(geometry, [0,0,10], [a,b,0])));
      assert.equal(preview.shadowedAt(x,y,size), expected);
    }
  }
}
console.log(JSON.stringify({ buildings: buildings.length, previewMs, dotsMs, dots: dots.length }));
