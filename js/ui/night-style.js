// Dark cartography using the same OpenMapTiles source as the lighting preview.
// Keep the road hierarchy legible under the lux overlay, especially at street level.
const vector = (id, type, sourceLayer, paint, extra = {}) => ({
  id, type, source: 'openmap', 'source-layer': sourceLayer, paint, ...extra
});
const zoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
const classes = (...names) => ['in', 'class', ...names];
const name = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']];
const label = (id, source, minzoom, size, color, filter, layout = {}) =>
  vector(id, 'symbol', source, {
    'text-color': color, 'text-halo-color': '#171a21', 'text-halo-width': 1.6,
    'text-halo-blur': 0.6
  }, { minzoom, filter, layout: {
    'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': size,
    'text-padding': 5, 'text-max-width': 9, ...layout
  } });

const roads = [
  ['paths', ['path', 'track', 'service'], '#41434a', [0, 0.8, 2.5, 6]],
  ['streets', ['minor', 'unclassified', 'residential', 'living_street'], '#50535d', [0.5, 2, 7, 23]],
  ['avenues', ['tertiary', 'secondary', 'primary'], '#636772', [1, 3.5, 10, 28]],
  ['highways', ['motorway', 'trunk'], '#817b75', [1.5, 5, 12, 32]]
];

export const terrain = [
  { id: 'land', type: 'background', paint: { 'background-color': '#26282e' } },
  vector('greenery', 'fill', 'landcover', { 'fill-color': '#233a32' },
    { filter: classes('wood', 'grass', 'grassland', 'farmland') }),
  vector('parks', 'fill', 'landuse', { 'fill-color': '#254136' },
    { filter: classes('park', 'cemetery', 'recreation_ground', 'pitch', 'garden', 'grass') }),
  vector('park-bounds', 'fill', 'park', { 'fill-color': '#234634', 'fill-opacity': 0.45 }),
  vector('water', 'fill', 'water', { 'fill-color': '#142f46' }),
  vector('streams', 'line', 'waterway', { 'line-color': '#142f46', 'line-width': zoom(10, 1, 17, 7) }),
  vector('rail', 'line', 'transportation', { 'line-color': '#474952', 'line-width': 1.5, 'line-dasharray': [3, 2] },
    { filter: classes('rail', 'transit'), minzoom: 12 }),
  ...[true, false].flatMap(casing => roads.map(([id, types, color, widths], i) => {
    const [a,b,c,d] = widths.map(w => w + (casing && i ? 1.7 : 0));
    return vector(id + (casing ? '-edge' : '-road'), 'line', 'transportation', {
      'line-color': casing ? '#1e2128' : color, 'line-width': zoom(9,a,13,b,16,c,19,d)
    }, { minzoom: [14, 11, 8, 5][i], filter: ['all', classes(...types), ['==', '$type', 'LineString']],
      layout: { 'line-cap': 'round', 'line-join': 'round' } });
  })),
  vector('shadow', 'fill', 'building', { 'fill-color': '#10131a', 'fill-opacity': 0.45,
    'fill-translate': [2,3], 'fill-translate-anchor': 'viewport' }, { minzoom: 14 }),
  vector('footprints', 'fill', 'building', { 'fill-color': '#353942', 'fill-outline-color': '#51555f' }, { minzoom: 13 })
];

export const labels = [
  label('landmarks', 'poi', 15, 12, '#a7c7ed', classes('college','museum','university','library','stadium','park')),
  label('river-names', 'water_name', 8, 13, '#86b9e2', ['has','name'], { 'text-letter-spacing': 0.1 }),
  label('local-streets', 'transportation_name', 14, zoom(14,10,17,13), '#c1c4cb',
    classes('minor','residential','service','tertiary'), { 'symbol-placement': 'line', 'symbol-spacing': 360 }),
  label('major-streets', 'transportation_name', 11, zoom(11,10,16,13), '#f0f1f5',
    classes('primary','secondary','trunk','motorway'), { 'symbol-placement': 'line', 'symbol-spacing': 400 }),
  label('districts', 'place', 12, 13, '#c6c8cf', classes('neighbourhood','suburb','quarter','village'),
    { 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }),
  label('towns', 'place', 8, 15, '#dee1e9', classes('town')),
  label('cities', 'place', 4, zoom(4,11,10,18,14,22), '#f1f3f8', classes('city'), { 'text-font': ['Noto Sans Bold'] }),
  label('countries', 'place', 0, 15, '#e0e5ed', classes('country','continent'), { 'text-letter-spacing': 0.1 })
];
export const nightLayerIds = [...terrain, ...labels].map(layer => layer.id);
