import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mapResource, vectorSource } from '../../js/ui/map-source.js';
import { skyCaptions } from '../../js/ui/sky-view.js';

const tile = (x,y) => vectorSource.tiles[0].replace('{z}', '14').replace('{x}', x).replace('{y}', y);
for (let x = 4955; x <= 4957; x++) {
  for (let y = 6058; y <= 6060; y++) {
    const { url } = mapResource(tile(x, y));
    assert.ok(existsSync(new URL(url)), url);
    assert.ok(url.endsWith('/' + x + '-' + y + '.pbf'));
  }
}
for (const url of [tile(4956,6061), tile(4958,6059), tile(4956,6059).replace('/14/', '/13/'),
  tile(4956,6059).replace(/planet\/[^/]+/, 'planet/future'), 'https://example.org/14/4956/6059.pbf']) {
  assert.deepEqual(mapResource(url), { url });
}
for (const path of ['Regular/0-255', 'Bold/0-255', 'Regular/8192-8447']) {
  const { url } = mapResource('https://tiles.openfreemap.org/fonts/Noto%20Sans%20' + path + '.pbf');
  assert.ok(existsSync(new URL(url)));
}
const field = [
  { text:'M31', cx:5, cy:0, radius:1 },
  { text:'M32', cx:-2, cy:0, radius:1 },
  { text:'M33', cx:5, cy:0, radius:1 }
];
for (const size of [300, 720, 1400]) {
  const shown = skyCaptions(field, size);
  assert.deepEqual(shown.map(label => label.text), ['M31','M32']);
  assert.deepEqual(shown.map(label => label.anchor), ['start','end']);
}
