import assert from "node:assert/strict";
import { computeLightSpreadRadiusM, previewGroundIlluminanceAt, previewFixture } from "../js/atlas-preview-physics.js";
import { makePhotometry, horizontalIlluminance, SYNTHETIC_DOWN_EXPONENT } from "../js/study-photometry.js";
import { fixture as originFixture, syntheticWall } from "../scripts/building-case.mjs";

// 9. Height-based light spread & building ray-casting test
const rShort = computeLightSpreadRadiusM(5, 0.01);
const rTall = computeLightSpreadRadiusM(25, 0.14);
assert.ok(rTall > rShort * 3, "Taller pole must illuminate a wider ground radius in meters");
const wallBuilding = [
  {
    heightM: 20,
    ring: [
      [6.1433, 46.2040],
      [6.1435, 46.2040],
      [6.1435, 46.2048],
      [6.1433, 46.2048],
      [6.1433, 46.2040]
    ]
  }
];
// 10. Cosine-power photometry & 3D ray-building height occlusion test
const luxCutoff = previewGroundIlluminanceAt(0, 10, 120, 130, 1.0, 0.01);
const luxUnshielded = previewGroundIlluminanceAt(0, 10, 120, 130, 1.0, 0.25);
assert.ok(luxCutoff > luxUnshielded, "Full-cutoff optics must concentrate more flux directly beneath the pole");
const traceLowPole = previewFixture(
  { id: "T1", lon: 6.1432, lat: 46.2044, heightM: 10, wattage: 120, ufr: 0.14 },
  wallBuilding,
  1.0
);
const traceTallTower = previewFixture(
  { id: "T2", lon: 6.1432, lat: 46.2044, heightM: 100, wattage: 120, ufr: 0.14 },
  wallBuilding,
  1.0
);
assert.ok(traceLowPole.upwardVisibility < 1.0, "10m pole next to 20m building must have blocked upward rays");
assert.equal(traceTallTower.upwardVisibility, 1.0, "100m tower above 20m building must have unobstructed upper hemisphere");
assert.ok(traceLowPole.shadowedFraction > traceTallTower.shadowedFraction, "10m pole must cast more 3D building shadow than 100m tower");

console.log("Regression checks passed.");

// Close-zoom regressions: meter-based mesh covers the center, dims linearly,
// and clips against a long wall even when both endpoints lie far away.
const openMesh = previewFixture(originFixture);
const dimMesh = previewFixture(originFixture, [], 0.5);
assert.equal(openMesh.groundCells.length, 96 * 32);
assert.ok(openMesh.groundCells[0].polygon.some(([lon, lat]) => lon === 0 && lat === 0));
assert.deepEqual(openMesh.groundCells.map(c => c.polygon), dimMesh.groundCells.map(c => c.polygon));
assert.ok(Math.abs(dimMesh.groundCells[0].lux / openMesh.groundCells[0].lux - 0.5) < 1e-12);
const longWall = syntheticWall();
const blockedMesh = previewFixture(originFixture, longWall);
assert.ok(blockedMesh.shadowedFraction > 0.3);
assert.ok(blockedMesh.groundCells.every(c => c.polygon.every(([lon]) => lon * 111320 <= 5.01)));
const lowWall = previewFixture(originFixture, syntheticWall(5));
// shadowedAt takes local east/north metres from the fixture.
const shadowed = metres => lowWall.shadowedAt(metres, 0);
assert.equal(shadowed(4.9), false, "Ground in front of the wall stays lit");
// The 1 m thick, 5 m wall spans x = 5–6 m. Its far top edge sets the shadow end at 2 × 6 m.
assert.ok(shadowed(9.9), "A wall at half lamp height shadows ground beyond twice its front distance");
assert.ok(shadowed(11.9), "The far top edge extends the shadow to twice its distance");
assert.equal(shadowed(12.2), false, "The shadow ends at twice the far-edge distance");
assert.equal(shadowed(-9.9), false, "Ground behind the lamp stays lit");
assert.equal(previewFixture(originFixture, [], 0).groundCells.length, 0);
console.log("Close-range mesh and wall-shadow regression checks passed.");

// The circular preview and the paired solver use the same photometric law.
const cosine = 10 / Math.hypot(15, 10);
const intensity = makePhotometry({ yawDeg: 0, tiltDeg: 0, photometry: {
  upwardFraction: 0.14, downExponent: SYNTHETIC_DOWN_EXPONENT, upExponent: 0.4
} });
const expectedLux = horizontalIlluminance(120 * 130, intensity([15 / Math.hypot(15, 10), 0, -cosine]), cosine, 325);
assert.ok(Math.abs(previewGroundIlluminanceAt(15) - expectedLux) < 1e-12);
assert.equal(previewGroundIlluminanceAt(0, 10, 0), 0);

// Four tall walls can block every sampled upward direction.
const ring = [[-1,-1], [1,-1], [1,1], [-1,1], [-1,-1]].map(point => point.map(value => value / 111320));
assert.equal(previewFixture(originFixture, [{ ring, heightM: 30 }]).upwardVisibility, 0);
console.log("Direct-light preview and shared photometry checks passed.");
