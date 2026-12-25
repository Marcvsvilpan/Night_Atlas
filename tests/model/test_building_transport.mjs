import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { emptyGeometry } from '../../js/model/scene-geometry.js';
import { buildingLightTransport as run, lampIntensityWsr, exportTransportScene, readTransportScene } from '../../js/model/building-light-transport.js';
import { LEGACY_555 } from '../../js/model/transport-spectrum.js';
import { totalSkyBackground, REQUIRED_BACKGROUNDS } from '../../js/model/total-sky-background.js';
const clone = structuredClone;
const close = (a, b, relative = 1e-10, absolute = 1e-16) => assert.ok(Math.abs(a - b) <= absolute + relative * Math.abs(b), a + ' != ' + b);
const site = { longitudeDeg: 0, latitudeDeg: 0, z_ground: 0, h_observer: 0 };
const scene = { contextId: 'synthetic-context', observing: site, receiver: { positionM: [0, 0, 2], normal: [1, 0, 0] },
  altitudeDeg: 60, azimuthDeg: 0, utc: '2026-12-09T00:00:00.000Z', geometry: emptyGeometry(site),
  fixtures: [{ id: 'synthetic', lon: .002, lat: 0, heightM: 10, wattage: 120, efficacyLmW: 130, ufr: .14, dim: 1 }], band: clone(LEGACY_555) };
scene.geometry.rectangles = [{ kind: 'ground', lon: .002, lat: 0, widthM: 8, lengthM: 8, bearingDeg: 0, reflectance: .2, source: 'assumed synthetic pavement' }];
const baseline = run(scene);
assert.equal(baseline.status, 'supported'); assert.ok(baseline.radianceWm2sr > 0); assert.ok(baseline.observerLux > 0);
assert.equal(baseline.version, 'building-light-transport/2');
// Changing the astronomical sightline origin must leave the fixed lux meter alone.
const shifted = clone(scene);
shifted.observing.latitudeDeg = -.001;
const moved = run(shifted);
close(moved.components.directLux, baseline.components.directLux);
close(moved.components.reflectedLux, baseline.components.reflectedLux);
assert.notEqual(moved.radianceWm2sr, baseline.radianceWm2sr);
const dimmed = clone(scene);
dimmed.fixtures[0].dim = .4;
dimmed.dim = .5;
const partial = run(dimmed);
for (const key of Object.keys(baseline.components)) close(partial.components[key], .2 * baseline.components[key]);
const fine = run(scene, { cells: 16, subdivisions: 1024 });
close(baseline.radianceWm2sr, fine.radianceWm2sr, 1e-5);
close(baseline.observerLux, fine.observerLux, 1e-5);
const budget = baseline.bins[0].budget;
close(budget.reflectedW, .2 * budget.interceptedW);
close(budget.emittedW, budget.absorbedSurfaceW + budget.reflectedW + budget.uninterceptedOrPathAbsorbedW);
const black = clone(scene); black.geometry.rectangles[0].reflectance = 0;
assert.equal(run(black).components.reflectedWm2sr, 0);
const doubled = clone(scene); doubled.fixtures.push({ ...scene.fixtures[0], id: 'second' });
close(run(doubled).radianceWm2sr, 2 * baseline.radianceWm2sr); close(run(doubled).observerLux, 2 * baseline.observerLux);
const off = clone(scene); off.fixtures[0].enabled = false;
assert.equal(run(off).radianceWm2sr, 0); assert.equal(run(off).observerLux, 0);
const vacuum = clone(scene); vacuum.band.opticalDepth = [0];
assert.equal(run(vacuum).radianceWm2sr, 0);
const absorbing = clone(scene); absorbing.band.singleScatteringAlbedo = [0];
assert.equal(run(absorbing).radianceWm2sr, 0);
const spectral = clone(scene); spectral.band.mode = 'spectral'; spectral.fixtures[0].spectrum = { fractions: [1], provenance: { kind: 'template', source: 'delta line' } };
spectral.geometry.rectangles[0].spectralReflectance = { values: [.2], provenance: { kind: 'assumed', source: 'gray' } };
close(run(spectral).radianceWm2sr, baseline.radianceWm2sr); close(run(spectral).observerLux, baseline.observerLux);
spectral.band.transmission = [.25]; close(run(spectral).radianceWm2sr, .25 * baseline.radianceWm2sr); close(run(spectral).observerLux, baseline.observerLux);
const missingSpectrum = clone(spectral); delete missingSpectrum.fixtures[0].spectrum; assert.throws(() => run(missingSpectrum));
const wall = clone(scene); wall.geometry.buildings = [{ id: 'opaque', footprint: [[100,-100],[110,-100],[110,100],[100,100]], baseM: 0, heightM: 300,
  heightProvenance: 'estimated_default', source: 'Synthetic blocker' }];
const shadow = run(wall); assert.equal(shadow.observerLux, 0); assert.ok(shadow.components.directWm2sr < baseline.components.directWm2sr);
const unknown = clone(wall); unknown.geometry.buildings[0].heightM = null; unknown.geometry.buildings[0].heightProvenance = 'unknown';
assert.equal(run(unknown).status, 'unsupported_geometry');
for (const distanceM of [1, 10, 50, 99, 99.99]) {
  const near = clone(scene); near.fixtures[0].lon = distanceM / 111319.490793;
  assert.equal(run(near).status, 'unsupported_near_source');
}
const boundary = clone(scene); boundary.fixtures[0].lon = 100.2 / 111319.490793;
assert.equal(run(boundary).status, 'supported');
const flipped = clone(scene); flipped.receiver.normal = [-1, 0, 0]; assert.equal(run(flipped).observerLux, 0);
let upperW = 0, lowerW = 0;
for (let i = 0; i < 100000; i++) {
  const mu = (i + .5) / 100000;
  upperW += lampIntensityWsr(1, .14, [Math.sqrt(1 - mu * mu), 0, mu]) * 2 * Math.PI / 100000;
  lowerW += lampIntensityWsr(1, .14, [Math.sqrt(1 - mu * mu), 0, -mu]) * 2 * Math.PI / 100000;
}
close(upperW, .14, 1e-9); close(lowerW, .86, 1e-9);
assert.deepEqual(run(readTransportScene(exportTransportScene(scene))), baseline);
const external = Object.fromEntries(REQUIRED_BACKGROUNDS.map(component => [component, { status: 'supported', radianceWm2sr: 1e-8,
  units: 'W m^-2 sr^-1', contextId: 'synthetic-context', band: baseline.band,
  provenance: { kind: 'assumed', source: 'Synthetic background only', component, includesLocalSources: false } }]));
close(totalSkyBackground(baseline, external, 'synthetic-context').radianceWm2sr, baseline.radianceWm2sr + 5e-8);
assert.equal(totalSkyBackground(baseline, {}, 'synthetic-context').status, 'missing_component');
external.regional.provenance.includesLocalSources = true;
assert.equal(totalSkyBackground(baseline, external, 'synthetic-context').status, 'double_counting_rejected');
delete external.regional.provenance.includesLocalSources;
assert.equal(totalSkyBackground(baseline, external, 'synthetic-context').status, 'unassessed');
console.log(JSON.stringify({ baseline: baseline.radianceWm2sr, refined: fine.radianceWm2sr, relativeRefinement: Math.abs(baseline.radianceWm2sr / fine.radianceWm2sr - 1), budget, upperW, lowerW }, null, 2));
if (process.argv.includes('--save-fixture')) writeFileSync(new URL('../fixtures/transport-v1.json', import.meta.url), exportTransportScene(scene));
const multi = clone(spectral);
multi.band = { ...multi.band, wavelengthsNm: [450,555,650], photopic: [.1,1,.2], transmission: [1,1,1], opticalDepth: [.05,.05,.05], singleScatteringAlbedo: [1,1,1] };
multi.fixtures[0].spectrum.fractions = [.2,.5,.3];
multi.geometry.rectangles[0].spectralReflectance.values = [.2,.2,.2];
close(run(multi).observerLux, baseline.observerLux);
close(run(multi).radianceWm2sr, baseline.radianceWm2sr / .58);
const plain = clone(vacuum); plain.geometry.rectangles = [];
const analytic = run(plain), x = 6378137 * Math.sin(.002 * Math.PI / 180), d = [-x,0,-8], r = Math.hypot(...d);
close(analytic.observerLux, 683 * lampIntensityWsr(15600 / 683,.14,d) * x / r / r ** 2);
const square = run(vacuum, { cells: 32, subdivisions: 256 });
let interceptedW = 0;
const steps = 20000;
for (let i = 0; i < steps; i++) {
  const phi = (i + .5) * 2 * Math.PI / steps;
  const radiusM = 4 / Math.max(Math.abs(Math.cos(phi)), Math.abs(Math.sin(phi)));
  const mu = 10 / Math.hypot(10, radiusM);
  interceptedW += (15600 / 683) * .86 * (1 - mu ** 2.7) / steps;
}
close(square.bins[0].budget.interceptedW, interceptedW, 2e-7);
// With a uniform downward beam the square intercepts its exact solid angle.
const uniform = clone(vacuum);
uniform.fixtures[0].downExponent = 0;
const solidAngle = 4 * Math.atan2(4 * 4, 10 * Math.hypot(4, 4, 10));
close(run(uniform).bins[0].budget.interceptedW, (15600 / 683) * .86 * solidAngle / (2 * Math.PI), 2e-5);
const surfaceShadow = clone(scene);
surfaceShadow.geometry.buildings = [{ id:'canopy-box', footprint:[[215,-10],[230,-10],[230,10],[215,10]], baseM:2,heightM:2,
  heightProvenance:'estimated_default',source:'Synthetic elevated opaque box' }];
assert.ok(run(surfaceShadow).bins[0].budget.interceptedW < baseline.bins[0].budget.interceptedW);
