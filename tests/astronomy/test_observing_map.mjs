import assert from 'node:assert/strict';
import { observingGeometry, directionalGlow, airmass, TARGETS } from '../../js/model/observing-model.js';
import { instant, screenObservation, screenObservations } from '../../js/model/observation-astronomy.js';
const site={latitudeDeg:55.862,longitudeDeg:37.765,elevationM:0};
const g=observingGeometry(site,'2026-12-06T20:00:00Z',TARGETS.polaris);
assert.ok(Math.abs(g.target.altitudeDeg-site.latitudeDeg)<1,'Polaris near latitude');
assert.ok(Math.abs(airmass(90)-1)<.001);
assert.equal(airmass(-1),null);
assert.ok(airmass(10)>airmass(45));
const lamps=[{lon:37.785,lat:55.862,wattage:120,efficacyLmW:130,ufr:.14}];
const run=options=>directionalGlow(lamps,site,45,90,options).radianceWm2sr;
const reference=run({subdivisions:1024});
assert.ok(reference>0);
assert.ok(Math.abs(run({})/reference-1)<.005,'quadrature refinement');
assert.ok(Math.abs(run({dim:.5})/reference-.5)<.0025,'linear source scaling');
assert.equal(run({dim:0}),0);
assert.equal(run({opticalDepth:0}),0);
assert.equal(directionalGlow(lamps,site,5,90).radianceWm2sr,null);
assert.ok(directionalGlow([{...lamps[0],lon:site.longitudeDeg}],site,45,90).radianceWm2sr > 0, 'nearby lamps contribute to observer sky radiance');
assert.ok(directionalGlow([{...lamps[0],lon:site.longitudeDeg+1}],site,45,90).radianceWm2sr > 0, 'distant lamps contribute to observer sky radiance');
assert.throws(()=>observingGeometry(site,'invalid'));
assert.throws(()=>run({opticalDepth:-1}));
console.log('Observing map: geometry, limits, linearity and quadrature passed');

{
  const site = { latitudeDeg: 32.7767, longitudeDeg: -96.797, elevationM: 130 };
  const eclipse = screenObservation({ ...site, timestamp: '2024-04-08T18:40:00Z' });
  assert.ok(Math.abs(eclipse.sun.altitudeDeg - eclipse.moon.altitudeDeg) < .3);
  assert.ok(Math.abs(eclipse.sun.azimuthDeg - eclipse.moon.azimuthDeg) < .5);
  assert.ok(eclipse.sun.altitudeDeg > 60 && eclipse.sun.altitudeDeg < 70);
  assert.ok(eclipse.moonIlluminatedFraction < .001);
  const offset = screenObservation({ ...site, timestamp: '2024-04-08T13:40:00-05:00' });
  assert.deepEqual(offset.sun, eclipse.sun);
  assert.deepEqual(offset.moon, eclipse.moon);
  assert.equal(offset.timestampUtc, eclipse.timestampUtc);
  for (const timestamp of ['2024-02-30T00:00:00Z', '2024-04-08T18:40:00', '2024-04-08T24:00:00Z', '2024-04-08T12:00:00+14:30', 'bad']) assert.throws(() => instant(timestamp));
  assert.equal(instant('2024-02-29T00:00:00Z').getUTCDate(), 29);
  assert.throws(() => screenObservation({ ...site, latitudeDeg: 91, timestamp: '2024-04-08T18:40:00Z' }));
  assert.throws(() => screenObservations({ dataKind: 'field', records: [{ id: 'a', ...site, timestamp: '2024-04-08T18:40:00Z' }, { id: 'a' }] }));
  for (const latitudeDeg of [-90, 90]) assert.ok(Number.isFinite(screenObservation({ ...site, latitudeDeg, timestamp: '2026-06-21T00:00:00Z' }).sun.altitudeDeg));
  const polar = screenObservation({ latitudeDeg: 78, longitudeDeg: 15, timestamp: '2026-06-21T00:00:00Z' });
  assert.equal(polar.geometryStatus, 'fails-geometry');
  assert.equal(polar.fieldEligibility, 'requires-controls-review');
}


const { Equator, Horizon, Observer } = await import('../../js/vendor/astronomy-engine.js');
const { readProject, exportProject, replay } = await import('../../js/model/installation.js');
const { readFileSync } = await import('node:fs');
const planets = Object.entries(TARGETS).filter(([, target]) => target.kind === 'planet');
assert.equal(planets.length, 7);
for (const [id, target] of planets) {
  const time = '2026-12-09T20:00:00Z';
  const actual = observingGeometry(site, time, target).target;
  const observer = new Observer(site.latitudeDeg, site.longitudeDeg, site.elevationM ?? 0);
  const eq = Equator(target.body, new Date(time), observer, true, true);
  const expected = Horizon(new Date(time), observer, eq.ra, eq.dec, null);
  assert.ok(Math.abs(actual.altitudeDeg - expected.altitude) < 1e-9, id);
  assert.ok(Math.abs(actual.azimuthDeg - expected.azimuth) < 1e-9, id);
  assert.ok(actual.moonSeparationDeg >= 0 && actual.moonSeparationDeg <= 180);
  const later = observingGeometry(site, '2027-01-09T20:00:00Z', target).target;
  assert.ok(Math.abs(actual.altitudeDeg - later.altitudeDeg) > 1e-4, id + ' changes with time');
  const state = readProject(JSON.parse(readFileSync(new URL('../fixtures/installation-v1.json', import.meta.url))));
  state.observing.target = id;
  const saved = exportProject(state);
  const loaded = readProject(JSON.parse(JSON.stringify(saved)));
  assert.equal(loaded.observing.target, id);
  assert.deepEqual(replay(loaded), replay(state));

  const manual = { raHours: 0, decDeg: -18.25, magnitude: 0 };
  const direction = observingGeometry({ ...site, planetOverride: manual }, time, target).target;
  const horizon = Horizon(new Date(time), observer, manual.raHours, manual.decDeg, null);
  assert.ok(Math.abs(direction.altitudeDeg - horizon.altitude) < 1e-9);
  assert.ok(Math.abs(direction.azimuthDeg - horizon.azimuth) < 1e-9);
  const partial = observingGeometry({ ...site, planetOverride: { decDeg: 90 } }, time, target).target;
  assert.equal(partial.raHours, eq.ra);
  assert.equal(partial.decDeg, 90);
  assert.deepEqual(observingGeometry({ ...site, planetOverride: { magnitude: -1 } }, time, target).target, actual);
  state.observing.planetOverride = manual;
  const restored = readProject(JSON.parse(JSON.stringify(exportProject(state))));
  assert.deepEqual(restored.observing.planetOverride, manual);
  assert.deepEqual(replay(restored), replay(state));
  for (const invalid of [{ raHours: 24 }, { raHours: -1 }, { decDeg: 91 }, { decDeg: -91 }, { magnitude: '0' }, { magnitude: NaN }]) {
    saved.observing.planetOverride = invalid;
    assert.throws(() => readProject(saved), /Invalid planet/);
  }
  saved.observing.planetOverride = manual;
  saved.observing.target = 'polaris';
  assert.throws(() => readProject(saved), /Invalid planet/);
}
console.log('Seven planets: topocentric positions, date changes and export/reload recomputation passed.');

const messier = Object.entries(TARGETS).filter(([, object]) => object.kind === 'messier');
assert.deepEqual(messier.map(([, object]) => object.messierNumber), Array.from({ length: 110 }, (_, i) => i + 1));
for (const [id, object] of messier) {
  const position = observingGeometry(site, '2026-12-09T20:00:00Z', object).target;
  assert.ok(Number.isFinite(position.altitudeDeg) && Number.isFinite(position.azimuthDeg), id);
  const state = readProject(JSON.parse(readFileSync(new URL('../fixtures/installation-v1.json', import.meta.url))));
  state.observing.target = id;
  const saved = exportProject(state);
  const loaded = readProject(JSON.parse(JSON.stringify(saved)));
  assert.equal(loaded.observing.target, id);
  assert.deepEqual(replay(loaded), saved.results);
}
assert.equal(TARGETS.m102.raHours, TARGETS.m101.raHours);
assert.match(TARGETS.m102.name, /disputed/);
console.log('All 110 Messier IDs: finite positions and saved-scene recomputation passed.');
