import assert from "node:assert/strict";
import { computeLightSpreadRadiusM, previewGroundIlluminanceAt, previewFixture } from "../../js/model/atlas-preview-physics.js";
import { fixture as originFixture, syntheticWall } from "../fixtures/building-case.mjs";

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
const expectedLux = 120 * 130 * .86 * 2.7 * cosine ** 2.7 / (2 * Math.PI * 325);
assert.ok(Math.abs(previewGroundIlluminanceAt(15) - expectedLux) < 1e-12);
assert.equal(previewGroundIlluminanceAt(0, 10, 0), 0);

// Four tall walls can block every sampled upward direction.
const ring = [[-1,-1], [1,-1], [1,1], [-1,1], [-1,-1]].map(point => point.map(value => value / 111320));
assert.equal(previewFixture(originFixture, [{ ring, heightM: 30 }]).upwardVisibility, 0);

const closeWallRing = [[.25, -2], [.4, -2], [.4, 2], [.25, 2], [.25, -2]]
  .map(point => point.map(metres => metres / 111320));
assert.ok(previewFixture(originFixture, [{ ring: closeWallRing, heightM: 30 }]).upwardVisibility < 1,
  "An exterior wall less than 0.5 m from a fixture can block upward directions");

// Compare disk summaries with an independent circle-cap area and a quadrature
// over ground radius. A tall wall at x = 5 m blocks precisely the cap x > 5 m.
const radius = 31.75;
const diskArea = Math.PI * radius ** 2;
const height = 10;
const downwardFlux = 120 * 130 * 0.86;
const power = 1.7;
const directLux = r => downwardFlux * (power + 1) / (2 * Math.PI) *
  (height / Math.hypot(height, r)) ** (power + 1) / (height ** 2 + r ** 2);
const capArea = x => radius ** 2 * Math.acos(x / radius) - x * Math.sqrt(radius ** 2 - x ** 2);
const expectedOpenLux = downwardFlux * (1 - (height / Math.hypot(height, radius)) ** (power + 1)) / diskArea;
let blockedLm = 0;
const steps = 20000;
const dr = (radius - 5) / steps;
for (let i = 0; i < steps; i++) {
  const r = 5 + (i + .5) * dr;
  blockedLm += directLux(r) * 2 * Math.acos(5 / r) * r * dr;
}
const expectedWallLux = expectedOpenLux - blockedLm / diskArea;
assert.ok(Math.abs(openMesh.directMeanLux - expectedOpenLux) < 1e-12);
assert.ok(Math.abs(blockedMesh.directMeanLux - expectedWallLux) < 2e-4);
assert.ok(Math.abs(blockedMesh.shadowedFraction - capArea(5) / diskArea) < 2e-4);
assert.ok(Math.abs(lowWall.shadowedFraction - (capArea(5) - capArea(12)) / diskArea) < 2e-4,
  "Front and rear wall shadows overlap and their union ends at the projection of the far wall edge");
const coarseMesh = previewFixture(originFixture, longWall, 1, { azimuths: 12, rings: 4 });
assert.equal(coarseMesh.directMeanLux, blockedMesh.directMeanLux);
assert.equal(coarseMesh.shadowedFraction, blockedMesh.shadowedFraction);
console.log("Direct-light preview and shared photometry checks passed.");

// Single diffuse facade at x=5 m. The black-wall benchmark is the direct-only control.
const facade = rho => ({ ...longWall[0], facadeReflectance: rho });
const black = previewFixture(originFixture, [facade(0)]);
assert.deepEqual(black.groundCells, blockedMesh.groundCells);
assert.equal(black.meanGroundLux, blockedMesh.directMeanLux);
assert.equal(black.reflectedMeanLux, 0);
const reflective = previewFixture(originFixture, [facade(0.4)]);
const close = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, [a, b].join(' vs '));
assert.equal(reflective.directMeanLux, black.directMeanLux);
assert.ok(reflective.reflectedLuxAt(-5, 0) > 0);
assert.equal(reflective.reflectedLuxAt(10, 0), 0);
for (const rho of [0, 0.4, 1]) {
  const trace = previewFixture(originFixture, [facade(rho)]);
  const b = trace.fluxBudget;
  close(b.reflectedLm, rho * b.interceptedLm, 1e-8);
  close(b.absorbedLm + b.reflectedLm, b.interceptedLm, 1e-8);
  assert.ok(b.directDiskLm + b.interceptedLm <= downwardFlux + 1e-8);
  assert.ok(b.reflectedDiskLm <= b.reflectedLm / 2 + 1e-8);
  let depositedLm = 0;
  for (let a = 0; a < 96; a++) {
    const theta = (a + 0.5) * 2 * Math.PI / 96;
    for (let j = 0; j < 32; j++) {
      const r = (j + 0.5) * radius / 32;
      depositedLm += trace.reflectedLuxAt(r * Math.cos(theta), r * Math.sin(theta)) *
        Math.PI * (2 * j + 1) * (radius / 32) ** 2 / 96;
    }
  }
  close(depositedLm, b.reflectedDiskLm, 1e-8);
  close(trace.meanGroundLux * diskArea, b.directDiskLm + depositedLm, 1e-8);
}
// Black facade west of the lamp intercepts the reflected leg to x=-10 m.
const westWall = { ...facade(0), ring: facade(0).ring.map(([x, y]) => [-x, y]) };
const canyon = previewFixture(originFixture, [facade(1), westWall]);
assert.equal(canyon.reflectedLuxAt(-10, 0), 0);
assert.ok(canyon.reflectedLuxAt(2, 0) > 0);
const reverse = previewFixture(originFixture, [{ ...facade(0.4), ring: facade(0.4).ring.toReversed() }]);
close(reverse.reflectedMeanLux, reflective.reflectedMeanLux, 1e-12);
// Uniform downward intensity, infinite-wall limit. The incident directions form
// a spherical lune of angular width atan(h/a) in the downward hemisphere.
const wide = { ...facade(1), ring: facade(1).ring.map(([x, y]) => [x, y * 100]) };
const isotropic = previewFixture({ ...originFixture, downExponent: 0 }, [wide], 1,
  { groundRadiusM: 10000, rings: 4, azimuths: 8, summaryAzimuths: 1536 });
close(isotropic.fluxBudget.reflectedLm / downwardFlux, Math.atan(10 / 5) / Math.PI, 2e-5);
close(isotropic.fluxBudget.reflectedDiskLm / isotropic.fluxBudget.reflectedLm, 0.5, 0.002);
console.log('Single-bounce facade transport, visibility and lumen balance checks passed.');

// Independent area integral onto a 3 m receiver disk, entirely in front of the
// wall. Integrate lamp -> wall in square metres, then wall -> ground using the
// receiver solid angle. The preview's nearby-wall search extends to 85 m here.
const receiverRadiusM = 3;
const receiverArea = Math.PI * receiverRadiusM ** 2;
const halfWallLength = Math.sqrt(85 ** 2 - 5 ** 2);
let receiverLm = 0;
for (let iy = 0; iy < 400; iy++) {
  const y = (2 * (iy + 0.5) / 400 - 1) * halfWallLength;
  for (let iz = 0; iz < 40; iz++) {
    const z = (iz + 0.5) * height / 40;
    const lampRange = Math.hypot(5, y, height - z);
    const intensityCd = downwardFlux * (power + 1) / (2 * Math.PI) * ((height - z) / lampRange) ** power;
    const incidentLm = intensityCd * 5 / lampRange ** 3 * (2 * halfWallLength / 400) * (height / 40);
    for (let a = 0; a < 32; a++) {
      const angle = (a + 0.5) * 2 * Math.PI / 32;
      for (let r = 0; r < 8; r++) {
        const radius = receiverRadiusM * Math.sqrt((r + 0.5) / 8);
        const dx = 5 - radius * Math.cos(angle), dy = y - radius * Math.sin(angle);
        const range2 = dx * dx + dy * dy + z * z;
        receiverLm += 0.4 * incidentLm / Math.PI * dx * z / range2 ** 2 * receiverArea / (32 * 8);
      }
    }
  }
}
const diskTrace = previewFixture(originFixture, [facade(0.4)], 1, { groundRadiusM: receiverRadiusM });
close(diskTrace.fluxBudget.reflectedDiskLm, receiverLm, 0.04 * receiverLm);

for (const trace of [openMesh, black, reflective, lowWall, canyon, diskTrace, isotropic]) {
  const b = trace.fluxBudget;
  const outgoingLm = b.directDiskLm + b.directOutsideDiskLm + b.reflectedDiskLm +
    b.reflectedUpwardLm + b.reflectedOutsideDiskLm + b.reflectedBlockedLm;
  close(outgoingLm + b.absorbedLm, b.downwardLm, 1e-8);
  assert.ok(Object.values(b).every(lm => lm >= 0));
}
assert.ok(canyon.fluxBudget.reflectedBlockedLm > 0);
assert.ok(diskTrace.fluxBudget.reflectedOutsideDiskLm > 0);
console.log('Finite receiver diffuse transfer and complete downward lumen budgets passed.');
