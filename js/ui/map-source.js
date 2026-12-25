// Start rendering the preset without a network round trip to TileJSON.
// Only this release's nine unmodified z14 tiles can match the local copy.
const provider = 'https://tiles.openfreemap.org';
const release = provider + '/planet/20261220_080001_pt/';
const template = release + '{z}/{x}/{y}.pbf';
const directory = new URL('../../data/mit/', import.meta.url);

export const vectorSource = {
  type: 'vector',
  tiles: [template],
  maxzoom: 14,
  attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">© OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'
};

export function mapResource(url) {
  const tile = url.startsWith(release) && /^14\/(495[567])\/(60(?:58|59|60))\.pbf$/.exec(url.slice(release.length));
  if (tile) return { url: new URL(tile[1] + '-' + tile[2] + '.pbf', directory).href };
  if (url.startsWith(provider + '/fonts/')) {
    if (/\/Noto(?:%20| )Sans(?:%20| )Regular\/8192-8447\.pbf$/.test(url)) {
      return { url: new URL('Punctuation.pbf', directory).href };
    }
    const glyphs = /\/Noto(?:%20| )Sans(?:%20| )(Regular|Bold)\/0-255\.pbf$/.exec(url);
    if (glyphs) return { url: new URL(glyphs[1] + '.pbf', directory).href };
  }
  return { url };
}

export async function refreshSource(map, resetBuildings) {
  if (!navigator.onLine) return;
  const controller = new AbortController();
  map.once('remove', () => controller.abort());
  try {
    const response = await fetch(provider + '/planet', { signal: controller.signal });
    if (!response.ok) return;
    const { tiles } = await response.json();
    if (controller.signal.aborted || !tiles?.length || tiles[0] === template) return;
    if (!tiles.every(url => url.startsWith(provider + '/planet/') && url.endsWith('/{z}/{x}/{y}.pbf'))) return;
    map.getSource('openmap').setTiles(tiles);
    resetBuildings();
  } catch {
    // The pinned release remains usable when metadata is unavailable.
  }
}
