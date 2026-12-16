import { emptyGeometry, validateGeometry, toEnu, observerPosition } from './scene-geometry.js';
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon, wrapLongitude } from './atlas-utils.js';

// Rectangles remain geographic records with their historical flat-plane convention.
// They are not inferred closed buildings, nor automatically added reflecting walls.
export function geometryForScene(scene, site) {
  const g = scene.geometry ? validateGeometry(scene.geometry) : emptyGeometry(site);
  if (!scene.geometry) g.rectangles = structuredClone(scene.surfaces ?? []);
  return g;
}
export function previewGeometry(buildings, fixture) {
  if (!Array.isArray(buildings)) {
    const g = validateGeometry(buildings);
    const origin = observerPosition(g, { longitudeDeg: fixture.lon, latitudeDeg: fixture.lat, z_ground: fixture.z_ground ?? 0 });
    return { ...g, buildings: g.buildings.map(b => ({ ...b, baseM: b.baseM - origin[2],
      footprint: b.footprint.map(p => [p[0] - origin[0], p[1] - origin[1]]) })) };
  }
  const g = emptyGeometry({ longitudeDeg: fixture.lon, latitudeDeg: fixture.lat });
  g.buildings = buildings.map((b, i) => ({ id: b.id ?? 'preview-' + i, baseM: b.baseM ?? 0,
    heightM: b.heightM ?? null, heightProvenance: b.heightM == null ? 'unknown' : (b.heightProvenance ?? 'estimated_default'),
    source: b.source ?? 'Legacy preview input; height not verified.', facadeReflectance: b.facadeReflectance ?? .4,
    footprint: b.ring.map(([lon, lat]) => [wrapLongitude(lon - fixture.lon) * metresPerDegreeLon(fixture.lat), (lat - fixture.lat) * METRES_PER_DEGREE_LAT]) }));
  return validateGeometry(g);
}
export function skyGeometry(g, site) {
  const origin = observerPosition(g, site);
  return { ...g, buildings: g.buildings.map(b => ({ ...b, baseM: b.baseM - origin[2],
    footprint: b.footprint.map(p => [p[0] - origin[0], p[1] - origin[1]]) })) };
}
export function rectanglePatch(p, site) {
  const rad = Math.PI / 180, a = p.bearingDeg * rad, facade = p.kind === 'facade';
  return { ...p, center: [(((p.lon - site.longitudeDeg + 540) % 360) - 180) * 111195 * Math.cos(site.latitudeDeg * rad),
    (p.lat - site.latitudeDeg) * 111195, facade ? p.lengthM / 2 : 0],
  across: [Math.cos(a), -Math.sin(a), 0], along: facade ? [0, 0, 1] : [Math.sin(a), Math.cos(a), 0],
  normal: facade ? [Math.sin(a), Math.cos(a), 0] : [0, 0, 1] };
}
export function lampInSkyGeometry(f, site, geometry) {
  const origin = observerPosition(geometry, site), lamp = toEnu(f.lon, f.lat, f.z_ground ?? 0, geometry.frame);
  return [lamp[0] - origin[0], lamp[1] - origin[1], (f.z_ground ?? 0) - geometry.frame.originHeightM + f.heightM - origin[2]];
}
