import assert from 'node:assert/strict';
import { GROUND_GRID, previewFixture } from '../../js/model/atlas-preview-physics.js';
import { previewInput, previewPerLumen, displayBounce } from '../../js/ui/ground-preview.js';
import { lightGroups, lightingMesh, packWallFields } from '../../js/ui/lighting-mesh.js';
import { luxColor } from '../../js/ui/lux-palette.js';
import { syntheticWall, fixture, metersPerDegree } from '../fixtures/building-case.mjs';

const lamp = x => previewInput({ ...fixture, lon: x / metersPerDegree }, 1);
const groups = lightGroups([lamp(0), lamp(110), lamp(55), lamp(250)]);
assert.deepEqual(groups.map(g => g.map(l => l.index).sort()), [[0, 1, 2], [3]]);
const grouped = lightingMesh(groups[0], []);
assert.equal(grouped.vertices.length, 6 * 6);
assert.equal(grouped.lights[8], 55);
assert.equal(grouped.lights[16], -55);
const alongDateLine = lightGroups([179.9999, -179.9999].map(lon => previewInput({ ...fixture, lon }, 1)));
assert.equal(alongDateLine.length, 1);
assert.ok(Math.abs(lightingMesh(alongDateLine[0], []).lights[8] + 22.264) < 1e-5);

const wall = { ...syntheticWall(18)[0], baseM: 2, facadeReflectance: .25 };
const mesh = lightingMesh(lightGroups([lamp(0)])[0], [wall]);
// Only the two long faces cross the disk. Their outward normals are opposite.
assert.equal(mesh.vertices.length, 3 * 6 * 6);
assert.deepEqual(Array.from(mesh.vertices.slice(36, 42)), [6,-200,2,1,0,.25]);
assert.deepEqual(Array.from(mesh.vertices.slice(72, 78)), [5,200,2,-1,0,.25]);
assert.deepEqual(Array.from(mesh.blockers.slice(0,8)), [5,-200,6,200,2,20,4,0]);
const overlapping = lightingMesh(lightGroups([lamp(0)])[0], [{...wall,heightM:8}, wall]);
assert.deepEqual(overlapping.vertices, mesh.vertices);
assert.deepEqual(overlapping.wallKeys[0].toSorted(), ['preview-0:1', 'preview-1:1']);
const grid = { bottom: 2, height: 8, cols: 2, rows: 1, exitance: new Float32Array([3, 5]) };
const packed = packWallFields(overlapping.wallKeys, [undefined, new Map([
  ['preview-0:1', grid], ['preview-1:1', { ...grid, height: 18 }]
])]);
// Two faces for each of two lamps. Only the second lamp illuminates
// the shared face, and both of its original wall grids must be reachable.
assert.deepEqual(Array.from(packed.slice(0, 4)), [0, 0, 11, 0]);
assert.deepEqual(Array.from(packed.slice(4, 18)), [0, 2, 18, 2, 1, 3, 5, 4, 2, 8, 2, 1, 3, 5]);
const separated = lightingMesh(lightGroups([lamp(0)])[0], [wall, {...wall,baseM:24}]);
assert.equal(separated.vertices.length, 5 * 6 * 6);
const reversed = lightingMesh(lightGroups([lamp(0)])[0], [{...wall, ring:wall.ring.toReversed()}]);
assert.deepEqual([...reversed.vertices].sort(), [...mesh.vertices].sort());
const calibrated = previewInput({...fixture, directReference:{lux:8, separationM:10, radiusM:4}}, 1);
assert.equal(lightingMesh(lightGroups([calibrated])[0], []).lights[6], 0);
assert.deepEqual(luxColor(10).slice(0,3), [65,147,248]);
assert.deepEqual(luxColor(100), [255,255,255,255]);

const trace = previewFixture(fixture, [wall]);
const { rings, azimuths } = GROUND_GRID;
const cells = displayBounce(trace.reflectedCells);
for (let r = 0; r < rings; r++) {
  let before = 0, after = 0;
  for (let a = 0; a < azimuths; a++) {
    const i = a * rings + r;
    before += trace.reflectedCells[i];
    after += cells[i];
    assert.ok(cells[i] >= 0);
    if (!trace.reflectedCells[i]) assert.equal(cells[i], 0);
  }
  assert.ok(Math.abs(before-after) <= 1e-7*before);
}
const preview = previewPerLumen(lamp(0).lamp, [wall], false);
assert.equal(preview.dots.length, 0);
assert.equal(preview.wallBearing, 90);
assert.equal(preview.reflectedCells.length, azimuths * rings);
for (const key of ['directMeanLux','reflectedMeanLux','meanGroundLux']) {
  assert.ok(Math.abs(preview[key] * lamp(0).flux - trace[key]) < 1e-10);
}
const facing = { ...wall, ring: wall.ring.map(([x, y]) => [-x, y]) };
const canyon = previewPerLumen(lamp(0).lamp, [wall, facing], false);
assert.ok(canyon.multiBounceCells.some(v => v > 0));
assert.ok(canyon.multiBounceCells.every((v, i) => v >= 0 && v <= canyon.reflectedCells[i]));
assert.ok(canyon.wallExitance.has(mesh.wallKeys[1][0]));
