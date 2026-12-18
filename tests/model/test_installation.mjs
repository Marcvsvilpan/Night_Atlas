import assert from 'node:assert/strict';
import { telescopeOptics, defaultTelescope } from '../../js/model/telescope.js';
import { compareInstallation, duplicateBaseline, exampleInstallation, exportProject, readProject, replay } from '../../js/model/installation.js';
import { previewGroundIlluminanceAt } from '../../js/model/atlas-preview-physics.js';

const installation = exampleInstallation();
const observing = { latitudeDeg: 55.862, longitudeDeg: 37.765, elevationM: 0, target: 'polaris',
  date: '2026-12-05', minute: 480, opticalDepth: 0.05 };
const target = { altitudeDeg: 55, azimuthDeg: 1 };
const run = () => compareInstallation(installation, observing, target, observing.opticalDepth);
const original = structuredClone(installation.baseline);
const results = run();
for (const metric of [results.groundLux, results.skyWm2sr]) {
  assert.ok(metric.baseline > 0);
  assert.equal(metric.change, -metric.baseline / 2);
  assert.equal(metric.percent, -50);
}
duplicateBaseline(installation);
installation.alternative.fixtures[0].ufr = 0;
assert.deepEqual(installation.baseline, original);
assert.ok(run().skyWm2sr.change < 0);
assert.ok(run().groundLux.change > 0);
installation.baseline.dim = 0;
assert.equal(run().groundLux.percent, null);
assert.ok(run().groundLux.change > 0);
installation.alternative.fixtures[1].lon = observing.longitudeDeg;
assert.ok(run().skyWm2sr.alternative >= 0, 'a lamp at the observing site still contributes to sky radiance');
assert.ok(Number.isFinite(run().skyWm2sr.change));
assert.equal(run().skyReasons[1], null);
installation.alternative.fixtures.pop();
assert.equal(run().groundLux.alternative, previewGroundIlluminanceAt(0, 10, 120, 130, 1, 0));
const measuredBackgrounds = { inputs: { reference: '', comparison: '', referenceSkyRate: '', comparisonSkyRate: '', referenceExposureS: '', comparisonExposureS: '' }, confirmed: false, report: null };
const state = { installation, active: 'alternative', observing, measuredBackgrounds };
const exported = exportProject(state);
assert.deepEqual(readProject(JSON.parse(JSON.stringify(exported))), state);
assert.deepEqual(exported.results, replay(state));
assert.deepEqual(telescopeOptics(defaultTelescope), { magnification: 40, exitPupilMm: 2.5, focalRatio: 10 });
const equipmentState = structuredClone(state);
equipmentState.observing.visualInstrument = 'telescope';
equipmentState.observing.telescope = { apertureMm: 200, focalLengthMm: 1200, eyepieceFocalLengthMm: 10 };
const equipmentExport = exportProject(equipmentState);
const restoredEquipment = readProject(JSON.parse(JSON.stringify(equipmentExport)));
assert.deepEqual(restoredEquipment, equipmentState);
assert.deepEqual(replay(restoredEquipment), equipmentExport.results);
assert.equal(telescopeOptics(restoredEquipment.observing.telescope).magnification, 120);
for (const value of [0, -1, null, '100', 50001]) {
  const invalid = structuredClone(equipmentExport);
  invalid.observing.telescope.focalLengthMm = value;
  assert.throws(() => readProject(invalid), /focal length/);
}
for (const mutate of [p => { delete p.installation.baseline.fixtures[0].ufr; },
  p => { p.installation.alternative.fixtures[0].wattage = null; }, p => { p.installation.baseline.dim = 1.1; },
  p => { p.observing.latitudeDeg = 95; }, p => { p.observing.date = '2026-02-31'; }, p => { p.version++; }]) {
  const invalid = structuredClone(exported); mutate(invalid); assert.throws(() => readProject(invalid));
}
console.log('Installation comparison, isolated configurations, support limits and project round-trip passed');

// The atmosphere slider accepts the full supported optical-depth interval.
for (const opticalDepth of [0, 0.073, 0.15, 0.3]) {
  const varied = { ...state, observing: { ...state.observing, opticalDepth } };
  const saved = exportProject(varied);
  const restored = readProject(JSON.parse(JSON.stringify(saved)));
  assert.equal(restored.observing.opticalDepth, opticalDepth);
  assert.deepEqual(replay(restored), saved.results);
}
for (const opticalDepth of [-0.001, 0.301, NaN, Infinity]) {
  assert.throws(() => exportProject({ ...state, observing: { ...state.observing, opticalDepth } }));
}
