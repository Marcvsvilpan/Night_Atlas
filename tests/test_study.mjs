import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildingIntersector, polygonAreaInCell } from '../js/study-geometry.js';
import { makePhotometry } from '../js/study-photometry.js';
import { runSeasonalStudy } from '../js/study-seasonal.js';
import { luxColor } from '../js/lux-palette.js';
import { runStudy, studyCsv } from '../js/study.js';
import { syntheticCorridor } from '../js/study-example.js';
import { validateScene } from '../js/study-scene.js';
import { initMap, setQgisGeoJson, updateSimulationLayers } from '../js/map.js';

const close = (actual, expected, error) => assert.ok(Math.abs(actual - expected) <= error, actual + ' vs ' + expected);
const sample = syntheticCorridor();
const settings = { raysPerLamp: 16384, cellM: 4 };
const result = runStudy(sample, settings);
assert.deepEqual(runStudy(sample, settings), result);
close(result.ground.vegetationM2, 2040, 1e-10);
assert.ok(result.ground.meanLux.occlusion < result.ground.meanLux.flat);
assert.ok(result.ground.meanLux.reflection > result.ground.meanLux.occlusion);
assert.ok(result.upward.reflection.reflectedLm > 0);
assert.ok(result.upward.reflection.byReflectionOrder[2].upwardLm > 0);
assert.ok(result.ground.thresholds.some(t => t.litToDarkM2 > 0));
assert.ok(result.cells.some(cell => cell.vegetatedM2 > 0 && cell.lux.occlusion === 0 && cell.lux.reflection > 0));
assert.ok(result.cells.every(cell => cell.lux.occlusion <= cell.flatDirectLux));
for (const { bins, upwardLm, balanceErrorLm, launchIntegrationErrorLm } of Object.values(result.upward)) {
  close(bins.reduce((sum, bin) => sum + bin.upwardLm, 0), upwardLm, 1e-6);
  close(bins.reduce((sum, bin) => sum + bin.solidAngleSr, 0), 2 * Math.PI, 1e-10);
  close(balanceErrorLm, 0, 1e-6);
  close(launchIntegrationErrorLm, 0, 0.1);
}
assert.match(studyCsv(result).ground, /vegetated_m2/);
assert.equal(studyCsv(result).angular.trim().split('\n').length, 1 + 3 * 8 * 16);

const [asphalt, snow] = runSeasonalStudy(sample, settings);
assert.deepEqual([asphalt.reflectance, snow.reflectance], [0.14, 0.7]);
assert.deepEqual(asphalt.arms.occlusion, snow.arms.occlusion);
assert.ok(snow.arms.reflection.meanVegetationLux > asphalt.arms.reflection.meanVegetationLux);
assert.ok(snow.arms.reflection.nearNadirLm > asphalt.arms.reflection.nearNadirLm);
assert.equal(sample.defaultReflectance, 0.15);

const empty = { ...sample, buildings: [], defaultReflectance: 0, ground: [], domain: [-1e6, -1e6, 1e6, 1e6] };
const open = runStudy(empty, settings);
assert.deepEqual(open.upward.flat, open.upward.reflection);
assert.equal(open.ground.differences.net.rmsLux, 0);
close(open.upward.flat.fractionOfEmitted, 0.07, 1e-4);
const groundOnly = runStudy({ ...empty, defaultReflectance: 0.2 }, settings);
close(groundOnly.upward.flat.fractionOfEmitted, 0.07 + 0.93 * 0.2, 3e-4);
const lampsOff = sample.lamps.map(lamp => ({ ...lamp, lumens: 0 }));
const dark = runStudy({ ...sample, lamps: lampsOff }, settings);
assert.equal(dark.upward.reflection.fractionOfEmitted, null);
assert.equal(dark.ground.meanLux.reflection, 0);
assert.equal(dark.ground.thresholds[0].areas.reflection.belowM2, 2040);
const fullCutoff = sample.lamps.map(lamp => ({ ...lamp, photometry: { ...lamp.photometry, upwardFraction: 0 } }));
const shielded = runStudy({ ...sample, lamps: fullCutoff }, settings);
assert.equal(shielded.upward.occlusion.upwardLm, 0);
assert.ok(shielded.upward.reflection.upwardLm > 0);
const one = runStudy({ ...sample, lamps: sample.lamps.slice(0, 1) }, settings);
const two = runStudy({ ...sample, lamps: [sample.lamps[0], { ...sample.lamps[0], id: 'duplicate-position' }] }, settings);
assert.ok(two.cells.every((cell, i) => Math.abs(cell.flatDirectLux - 2 * one.cells[i].flatDirectLux) < 1e-10));
const measured = { ...empty, kind: 'surveyed', lamps: [{ ...sample.lamps[0], photometry: { candela: [
  [2, 2, 2, 2], [2, 2, 2, 2], [1, 1, 1, 1], [1, 1, 1, 1]
] } }] };
close(runStudy(measured, settings).upward.flat.installedUlor, 1 / 3, 1 / settings.raysPerLamp);
const candela = Array.from({ length: 512 }, () => Array(512).fill(0));
candela[384][224] = 1;
const beam = { ...sample.lamps[0], position: [0, 0, 8], photometry: { candela } };
const beamScene = { ...empty, kind: 'surveyed' };
for (const [yawDeg, tiltDeg, elevationBin, azimuthBin, dim] of [[0, 0, 4, 7, 1], [90, -25, 5, 10, 1], [0, 0, 4, 7, 0]]) {
  const run = runStudy({ ...beamScene, lamps: [{ ...beam, yawDeg, tiltDeg, dim }] }, { ...settings, raysPerLamp: 65536 });
  for (const arm of Object.values(run.upward)) {
    close(arm.upwardLm, 9600 * dim, 1e-8);
    close(arm.bins[elevationBin].azimuthLm[azimuthBin], 9600 * dim, 1e-8);
    close(arm.launchIntegrationErrorLm, 0, 1e-8);
    close(arm.balanceErrorLm, 0, 1e-8);
  }
}
for (const crs of ['EPSG:4326', 'OGC:CRS84', 'urn:ogc:def:crs:EPSG::4979', 'GEOGCS["WGS 84"]']) {
  assert.throws(() => validateScene({ ...sample, crs }), /reproject geographic coordinates/);
}
assert.equal(validateScene({ ...sample, crs: 'EPSG:32637' }).crs, 'EPSG:32637');
assert.throws(() => runStudy({ ...sample, kind: 'surveyed' }, settings), /measured angular photometry/);
const tilted = makePhotometry({ ...sample.lamps[0], tiltDeg: 45, yawDeg: 90 });
assert.ok(tilted([0, Math.SQRT1_2, -Math.SQRT1_2]) > tilted([0, -Math.SQRT1_2, -Math.SQRT1_2]));
assert.throws(() => runStudy({ ...sample, buildings: undefined }, settings), /buildings must be an array/);
assert.throws(() => runStudy({ ...sample, planeM: 5 }, settings), /roof/);
assert.throws(() => runStudy(sample, { ...settings, receiverHeightM: 8 }), /below every lamp/);
assert.throws(() => runStudy({ ...sample, vegetation: [[[[10, 0], [22, 12], [10, 12], [18, 0]]]] }, settings), /self-intersects/);

const courtyard = { baseM: 2, topM: 7, facadeReflectance: 0.3, roofReflectance: 0.2, rings: [
  [[0, 0], [10, 0], [10, 10], [0, 10]], [[2, 2], [2, 8], [8, 8], [8, 2]]
] };
const intersect = buildingIntersector([courtyard]);
assert.equal(intersect([1, 1, 20], [0, 0, -1], 100).t, 13);
assert.equal(intersect([1, 1, 1], [0, 0, 1], 100).t, 1);
assert.equal(intersect([5, 5, 20], [0, 0, -1], 100), null);
assert.equal(intersect([5, 5, 5], [1, 0, 0], 100).t, 3);
assert.equal(intersect([-1, 1, 1], [1, 0, 0], 100), null);
assert.equal(polygonAreaInCell(courtyard.rings, [0, 0, 10, 10]), 64);

let layers;
const Layer = class { constructor(props) { Object.assign(this, props); } };
globalThis.maplibregl = { Map: class { once() {} addControl() {} triggerRepaint() {} }, NavigationControl: class {} };
globalThis.deck = { MapboxOverlay: class { setProps(props) { layers = props.layers; } },
  LineLayer: Layer, ScatterplotLayer: Layer, GeoJsonLayer: Layer };
const fixture = { id: 'F', lon: 0, lat: 0, heightM: 10, wattage: 120, ufr: 0.14, cct: 4000 };
const city = { center: [0, 0], fixtures: [fixture] };
initMap('stub', city);
const overlay = JSON.parse(readFileSync(new URL('../sample_data/qgis_corridor_sample.geojson', import.meta.url), 'utf8'));
setQgisGeoJson(overlay);
const picked = [];
const rendererTrace = {
  groundRadiusM: 30,
  // Same contract as previewFixture: occluded when any part of the dot footprint lies past x = 3 m.
  shadowedAt: (x, y, footprintM = 0) => x + footprintM > 3,
  groundCells: [{ polygon: [[0, 0, 0], [0.00001, 0, 0], [0, 0.00001, 0]], lux: 5 }],
  rayHits: []
};
updateSimulationLayers({ city, traces: [rendererTrace],
  onSelectFixture: f => picked.push(f.id), onSelectPolygon: f => picked.push(f.properties.name), selectedFixtureId: fixture.id });
const groundLayer = layers.find(layer => layer.id === 'ground-illuminance-F');
assert.equal(groundLayer.beforeId, '3d-buildings');
assert.ok(groundLayer.data.length > 0);
assert.equal(groundLayer.radiusUnits, 'meters');
assert.ok(groundLayer.data.every(dot => dot.x + dot.radiusM < 3 + 1e-9));
assert.deepEqual(luxColor(20).slice(0, 3), [255, 255, 255]);
assert.equal(luxColor(0)[3], 0);
assert.ok(!layers.some(layer => layer.id === 'light-beam-rays'));
layers.find(layer => layer.id === 'fixture-nodes').onClick({ object: fixture });
layers.find(layer => layer.id === 'qgis-geojson-layer').onClick({ object: overlay.features[0] });
assert.deepEqual(picked, ['F', 'Troparyovo Ecological Buffer Zone']);
console.log('Paired study, flux conservation, geometry, and renderer checks passed.');
