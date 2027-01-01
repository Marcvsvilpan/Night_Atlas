import assert from "node:assert/strict";
import { computeLightSpreadRadiusM, previewGroundIlluminanceAt, previewFixture } from "../../js/model/atlas-preview-physics.js";
import { fixture as originFixture, syntheticWall } from "../fixtures/building-case.mjs";

const rShort = computeLightSpreadRadiusM(5);
const rTall = computeLightSpreadRadiusM(25);
assert.equal(rShort, 15);
assert.equal(rTall, 75);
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
const shadowed = metres => lowWall.shadowedAt(metres, 0);
assert.equal(shadowed(4.9), false, "Ground in front of the wall stays lit");
assert.ok(shadowed(9.9), "A wall at half lamp height shadows ground beyond twice its front distance");
assert.ok(shadowed(11.9), "The far top edge extends the shadow to twice its distance");
assert.equal(shadowed(12.2), false, "The shadow ends at twice the far-edge distance");
assert.equal(shadowed(-9.9), false, "Ground behind the lamp stays lit");
assert.equal(previewFixture(originFixture, [], 0).groundCells.length, 0);
console.log("Close-range mesh and wall-shadow regression checks passed.");

const cosine = 10 / Math.hypot(15, 10);
const expectedLux = 120 * 130 * .86 * 2.7 * cosine ** 2.7 / (2 * Math.PI * 325);
assert.ok(Math.abs(previewGroundIlluminanceAt(15) - expectedLux) < 1e-12);
assert.equal(previewGroundIlluminanceAt(0, 10, 0), 0);

const ring = [[-1,-1], [1,-1], [1,1], [-1,1], [-1,-1]].map(point => point.map(value => value / 111320));
assert.equal(previewFixture(originFixture, [{ ring, heightM: 30 }]).upwardVisibility, 0);

const closeWallRing = [[.25, -2], [.4, -2], [.4, 2], [.25, 2], [.25, -2]]
  .map(point => point.map(metres => metres / 111320));
assert.ok(previewFixture(originFixture, [{ ring: closeWallRing, heightM: 30 }]).upwardVisibility < 1,
  "An exterior wall less than 0.5 m from a fixture can block upward directions");

const radius = 30;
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

const facade = rho => ({ ...longWall[0], facadeReflectance: rho });
const black = previewFixture(originFixture, [facade(0)]);
assert.deepEqual(black.groundCells, blockedMesh.groundCells);
assert.equal(black.meanGroundLux, blockedMesh.directMeanLux);
assert.equal(black.reflectedMeanLux, 0);
const reflective = previewFixture(originFixture, [facade(0.4)]);
const close = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, [a, b].join(' vs '));

// Area-weighted cell lux must recover open-disk lumens even on a coarse grid.
for (const rings of [1, 3, 32]) {
  const trace = previewFixture(originFixture, [], 1, { rings, azimuths: 8 });
  const lm = trace.groundCells.reduce((sum, cell, i) =>
    sum + cell.lux * Math.PI * (2 * (i % rings) + 1) * (radius / rings) ** 2 / 8, 0);
  close(lm, expectedOpenLux * diskArea, 1e-9);
}
const tiny = previewFixture(originFixture, [], 1, { groundRadiusM: 1e-8 });
close(tiny.directMeanLux, directLux(0), 1e-12);
close(tiny.groundCells[0].lux, directLux(0), 1e-12);
assert.throws(() => previewFixture(originFixture, [], 1, { groundRadiusM: 0 }), RangeError);

// A raised wall allows rays underneath. A low, wide roof fills the gap
// between the shadows of its front and rear walls.
const raised = previewFixture(originFixture, [{ ...syntheticWall(2)[0], baseM: 5 }]);
assert.equal(raised.shadowedAt(8, 0), false);
assert.equal(raised.shadowedAt(15, 0), true);
assert.equal(raised.shadowedAt(21, 0), false);
close(raised.shadowedFraction, (capArea(10) - capArea(20)) / diskArea, 1e-4);
const roof = previewFixture(originFixture, [{ ...facade(0), heightM: 1,
  ring: [[5,-200], [10,-200], [10,200], [5,200]].map(([x,y]) => [x/111320, y/111320]) }]);
assert.ok(roof.shadowedAt(7, 0));
close(roof.shadowedFraction, (capArea(5) - capArea(10/.9)) / diskArea, 1e-4);

// The front wall subtends a rectangle of half-width 10 m at a 5 m range.
for (const rise of [1, 5, 20]) {
  const wall = { ...facade(0), heightM: height + rise,
    ring: longWall[0].ring.map(([x, y]) => [x, y / 20]) };
  const expected = 1 - Math.atan2(10 * rise, 5 * Math.hypot(5, 10, rise)) / Math.PI;
  const single = previewFixture(originFixture, [wall]);
  close(single.upwardVisibility, expected, .002);
  const overlap = previewFixture(originFixture, [wall, { ...wall, heightM: height + rise / 2 }]);
  close(overlap.upwardVisibility, single.upwardVisibility, 1e-14);
}

assert.equal(reflective.directMeanLux, black.directMeanLux);
assert.ok(reflective.reflectedLuxAt(-5, 0) > 0);
assert.equal(reflective.reflectedLuxAt(10, 0), 0);
for (const rho of [0, 0.4, 1]) {
  const trace = previewFixture(originFixture, [facade(rho)]);
  const b = trace.fluxBudget;
  close(b.reflectedLm, rho * b.interceptedLm, 1e-8);
  close(b.absorbedLm + b.reflectedLm, b.interceptedLm, 1e-8);
  assert.ok(b.directDiskLm + b.interceptedLm - b.upwardInterceptedLm <= downwardFlux + 1e-8);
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
const westWall = { ...facade(0), ring: facade(0).ring.map(([x, y]) => [-x, y]) };
const canyon = previewFixture(originFixture, [facade(1), westWall]);
assert.equal(canyon.reflectedLuxAt(-10, 0), 0);
assert.ok(canyon.reflectedLuxAt(2, 0) > 0);
const reverse = previewFixture(originFixture, [{ ...facade(0.4), ring: facade(0.4).ring.toReversed() }]);
close(reverse.reflectedMeanLux, reflective.reflectedMeanLux, 1e-12);
const wide = { ...facade(1), ring: facade(1).ring.map(([x, y]) => [x, y * 100]) };
// Stop at the source plane to isolate the lower hemisphere integral.
const isotropic = previewFixture({ ...originFixture, downExponent: 0 }, [{ ...wide, heightM: height }], 1,
  { groundRadiusM: 10000, rings: 4, azimuths: 8, summaryAzimuths: 1536 });
close(isotropic.fluxBudget.reflectedLm / downwardFlux, Math.atan(10 / 5) / Math.PI, 2e-5);
close(isotropic.fluxBudget.reflectedDiskLm / isotropic.fluxBudget.reflectedLm, 0.5, 0.002);
const upwardOnly = { ...originFixture, ufr: 1 };
const upper = previewFixture(upwardOnly, [{ ...wide, heightM: 2 * height }], 1, { summaryAzimuths: 1536 });
close(upper.fluxBudget.upwardInterceptedLm / upper.fluxBudget.upwardLm, Math.atan(10 / 5) / Math.PI, 2e-5);
close(upper.directMeanLux, 0, 0);
assert.ok(upper.reflectedMeanLux > 0);
assert.equal(previewFixture(upwardOnly, [{ ...wide, heightM: height }]).meanGroundLux, 0);
console.log('Single-bounce facade transport, visibility and lumen balance checks passed.');

const receiverRadiusM = 3;
const receiverArea = Math.PI * receiverRadiusM ** 2;
const halfWallLength = Math.sqrt(85 ** 2 - 5 ** 2);
let receiverLm = 0, upperReceiverLm = 0;
for (let iy = 0; iy < 400; iy++) {
  const y = (2 * (iy + 0.5) / 400 - 1) * halfWallLength;
  for (let iz = 0; iz < 120; iz++) {
    const z = (iz + 0.5) * height / 40;
    const lampRange = Math.hypot(5, y, height - z);
    const intensityCd = z > height ? 120 * 130 * .14 / (2 * Math.PI) :
      downwardFlux * (power + 1) / (2 * Math.PI) * ((height - z) / lampRange) ** power;
    const incidentLm = intensityCd * 5 / lampRange ** 3 * (2 * halfWallLength / 400) * (height / 40);
    for (let a = 0; a < 32; a++) {
      const angle = (a + 0.5) * 2 * Math.PI / 32;
      for (let r = 0; r < 8; r++) {
        const radius = receiverRadiusM * Math.sqrt((r + 0.5) / 8);
        const dx = 5 - radius * Math.cos(angle), dy = y - radius * Math.sin(angle);
        const range2 = dx * dx + dy * dy + z * z;
        const reflected = 0.4 * incidentLm / Math.PI * dx * z / range2 ** 2 * receiverArea / (32 * 8);
        if (z > height) upperReceiverLm += reflected;
        else receiverLm += reflected;
      }
    }
  }
}
const diskTrace = previewFixture(originFixture, [{ ...facade(0.4), heightM: height }], 1, { groundRadiusM: receiverRadiusM });
close(diskTrace.fluxBudget.reflectedDiskLm, receiverLm, 0.04 * receiverLm);
const fullWall = previewFixture(originFixture, [facade(0.4)], 1, { groundRadiusM: receiverRadiusM });
close(fullWall.fluxBudget.reflectedDiskLm, receiverLm + upperReceiverLm, .04 * (receiverLm + upperReceiverLm));
close(fullWall.fluxBudget.reflectedDiskLm - diskTrace.fluxBudget.reflectedDiskLm, upperReceiverLm, .10 * upperReceiverLm);

for (const trace of [openMesh, black, reflective, lowWall, raised, roof, tiny, canyon, diskTrace, isotropic, upper]) {
  const b = trace.fluxBudget;
  const outgoingLm = b.directDiskLm + b.directOutsideDiskLm + b.reflectedDiskLm +
    b.reflectedUpwardLm + b.reflectedOutsideDiskLm + b.reflectedBlockedLm + b.unresolvedLm;
  close(outgoingLm + b.absorbedLm + b.upwardOutsideTransportLm, b.downwardLm + b.upwardLm, 1e-8);
  assert.ok(Object.values(b).every(lm => lm >= 0));
}
assert.ok(canyon.fluxBudget.reflectedBlockedLm > 0);
assert.ok(diskTrace.fluxBudget.reflectedOutsideDiskLm > 0);
console.log('Finite receiver diffuse transfer and complete lumen budgets passed.');
