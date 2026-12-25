import assert from 'node:assert/strict';
import { parsePlaces } from '../../js/ui/place-search.js';

const place = { display_name: 'Cambridge, Massachusetts, USA', lon: '-71.1', lat: '42.36' };
assert.deepEqual(parsePlaces([place]), [
  { name: 'Cambridge', region: 'Massachusetts, USA', lon: -71.1, lat: 42.36 }
]);
assert.throws(() => parsePlaces({}), /Invalid place response/);
assert.deepEqual(parsePlaces([null, {}, ...[
  { lon: '' }, { lat: null }, { lon: 181 }, { lat: -91 }, { lon: 'x' }, { display_name: ' ' }
].map(fields => ({ ...place, ...fields }))]), []);
assert.equal(parsePlaces(Array(8).fill(place)).length, 5);
assert.deepEqual(parsePlaces([{ display_name: 'Origin', lon: 0, lat: 0 }]), [
  { name: 'Origin', region: '', lon: 0, lat: 0 }
]);
