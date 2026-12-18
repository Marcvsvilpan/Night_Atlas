import assert from 'node:assert/strict';
import { mapCenter, summarizeGeoJson, wrapLongitude, formatNumber } from '../../js/model/atlas-utils.js';
import { luxColor, sampleLuxDots } from '../../js/ui/lux-palette.js';

assert.deepEqual(mapCenter(181, 90), [-179, 85]);
assert.deepEqual(mapCenter(-181, -90), [179, -85]);
assert.deepEqual(mapCenter(540, 0), [-180, 0]);
assert.equal(mapCenter(NaN, 0), null);
assert.equal(wrapLongitude(179.9999), 179.9999);
assert.ok(Math.abs(wrapLongitude(-179.9 - 179.9) - 0.2) < 1e-10);
assert.deepEqual(summarizeGeoJson({ type: 'FeatureCollection', features: [] }), { featureCount: 0, centroid: null });
assert.deepEqual(summarizeGeoJson({ type: 'FeatureCollection', features: [
  { type: 'Feature', geometry: { type: 'MultiPoint', coordinates: [[179.9, 10], [-179.9, 10]] } }
] }).centroid, [180, 10]);
for (const geojson of [null, {}, { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [NaN, 0] } }] },
  { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: [[0,0]] } }] }]) {
  assert.throws(() => summarizeGeoJson(geojson));
}
for (const value of [null, undefined, NaN, Infinity, -1]) assert.deepEqual(luxColor(value).slice(3), [0]);
assert.equal(sampleLuxDots(NaN, () => 2).length, 0);
assert.equal(sampleLuxDots(-1, () => 2).length, 0);
assert.equal(formatNumber(NaN), 'Unavailable');
assert.equal(formatNumber(undefined), 'Unavailable');
console.log('Frontend boundaries: coordinates, antimeridian GeoJSON, empty results and non-finite radiance values passed.');
