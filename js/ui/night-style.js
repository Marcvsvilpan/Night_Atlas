const vector = (id, type, sourceLayer, paint, extra = {}) => ({
  id, type, source: 'openmap', 'source-layer': sourceLayer, paint, ...extra
});
const zoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
const classes = (...names) => ['in', 'class', ...names];
const name = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']];
const label = (id, source, minzoom, size, color, filter, layout = {}) =>
  vector(id, 'symbol', source, {
    'text-color': color, 'text-halo-color': '#101214', 'text-halo-width': 1.35,
    'text-halo-blur': 0.6
  }, { minzoom, filter, layout: {
    'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': size,
    'text-pitch-alignment': 'viewport', 'text-padding': 9, 'text-max-width': 9, ...layout
  } });

const roads = [
  ['paths', ['path', 'track', 'service'], '#353737', [0, 0.55, 1.4, 5]],
  ['streets', ['minor', 'unclassified', 'residential', 'living_street'], '#55575a', [0.4, 1.3, 4, 21]],
  ['avenues', ['tertiary', 'secondary', 'primary'], '#786955', [0.8, 2, 5, 24]],
  ['highways', ['motorway', 'trunk'], '#9e8058', [1, 3, 7, 30]]
];

export const terrain = [
  { id: 'land', type: 'background', paint: { 'background-color': '#101214' } },
  vector('greenery', 'fill', 'landcover', { 'fill-color': '#162624' },
    { filter: classes('wood', 'grass', 'grassland', 'farmland') }),
  vector('parks', 'fill', 'landuse', { 'fill-color': '#1b2b26' },
    { filter: classes('park', 'cemetery', 'recreation_ground', 'pitch', 'garden', 'grass') }),
  vector('park-bounds', 'fill', 'park', { 'fill-color': '#223630', 'fill-opacity': 0.45 }),
  vector('water', 'fill', 'water', { 'fill-color': '#0a1a25' }),
  vector('streams', 'line', 'waterway', { 'line-color': '#0a1a25', 'line-width': zoom(10, 1, 17, 7) }),
  vector('shore', 'line', 'water', { 'line-color': '#51616a', 'line-width': zoom(10, .3, 16, 1.25), 'line-opacity': .6 }),
  vector('rail', 'line', 'transportation', { 'line-color': '#55575a', 'line-width': 1.5, 'line-dasharray': [3, 2] },
    { filter: classes('rail', 'transit'), minzoom: 12 }),
  // Road casings indicate road class, independent of the lamp simulation.
  vector('artery-casing', 'line', 'transportation', {
    'line-color': '#ba8749', 'line-opacity': .32, 'line-blur': zoom(11, 3, 16, 9, 19, 16),
    'line-width': zoom(11, 4, 16, 14, 19, 38)
  }, { minzoom: 10, filter: classes('primary', 'secondary', 'trunk', 'motorway') }),
  ...[true, false].flatMap(casing => roads.map(([id, types, color, widths], i) => {
    const [a,b,c,d] = widths.map(w => w + (casing && i ? 1.7 : 0));
    return vector(id + (casing ? '-edge' : '-road'), 'line', 'transportation', {
      'line-color': casing ? '#10151c' : color, 'line-width': zoom(9,a,13,b,16,c,19,d)
    }, { minzoom: [14, 11, 8, 5][i], filter: ['all', classes(...types), ['==', '$type', 'LineString']],
      layout: { 'line-cap': 'round', 'line-join': 'round' } });
  })),
  vector('building-shadow', 'fill', 'building', {
    'fill-translate': { stops: [[13, [1,1]], [16, [5,7]], [19, [14,22]]] },
    'fill-color': '#030405', 'fill-opacity': .64
  }, { minzoom: 13 }),
  vector('footprints', 'fill', 'building', { 'fill-color': '#282b2e', 'fill-outline-color': '#48494b' }, { minzoom: 13 })
];

export const labels = [
  label('landmarks', 'poi', 17, 12, '#b4b4af', classes('college','museum','university','library','stadium','park')),
  label('river-lines', 'waterway', 10, 13, '#91acbe', ['all', ['has','name'], classes('river','canal')], {
    'symbol-placement':'line', 'symbol-spacing': 600, 'text-letter-spacing': .22, 'text-transform':'uppercase'
  }),
  label('watercourse', 'water_name', 11, 13, '#96b5c6', ['has','name'], {
    'symbol-placement':'line', 'symbol-spacing': 600, 'text-letter-spacing': .22, 'text-transform':'uppercase'
  }),
  label('river-names', 'water_name', 8, 13, '#92acbc', ['all',['has','name'],['==','$type','Point']], { 'text-letter-spacing': 0.16, 'text-transform':'uppercase' }),
  label('local-streets', 'transportation_name', 17, zoom(17,11,19,13), '#b4b4af',
    classes('minor','residential','service','tertiary'), { 'symbol-placement': 'line', 'symbol-spacing': 360 }),
  label('major-streets', 'transportation_name', 11, zoom(11,10,16,12,19,14), '#d0cdc5',
    classes('primary','secondary','trunk','motorway'), { 'symbol-placement': 'line', 'symbol-spacing': 440, 'text-letter-spacing': .055 }),
  label('districts', 'place', 12, 12, '#cdc9c0', classes('neighbourhood','suburb','quarter','village'),
    { 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }),
  label('towns', 'place', 8, 15, '#d0cdc5', classes('town')),
  label('cities', 'place', 4, zoom(4,11,10,18,14,22), '#e8ebef', classes('city'), { 'text-font': ['Noto Sans Bold'] }),
  label('countries', 'place', 0, 15, '#e8ebef', classes('country','continent'), { 'text-letter-spacing': 0.1 })
];
export const nightLayerIds = [...terrain, ...labels].map(layer => layer.id);
