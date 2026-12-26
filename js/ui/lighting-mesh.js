import { computeLightSpreadRadiusM } from '../model/atlas-preview-physics.js?v=c8aca36d0f94';
import { SYNTHETIC_DOWN_EXPONENT } from '../model/ground-photometry.js?v=c8aca36d0f94';
import { METRES_PER_DEGREE_LAT, metresPerDegreeLon, wrapLongitude } from '../model/atlas-utils.js?v=c8aca36d0f94';
import { previewGeometry } from '../model/scene-geometry-adapters.js?v=c8aca36d0f94';

function offset(origin, point) {
  return [wrapLongitude(point.lon - origin.lon) * metresPerDegreeLon(origin.lat),
    (point.lat - origin.lat) * METRES_PER_DEGREE_LAT];
}

// Connected light disks share one receiving mesh. The fragment shader sums
// their linear contributions before applying either display transfer function.
export function lightGroups(inputs) {
  const groups = [];
  for (const [index, { lamp }] of inputs.entries()) {
    const radius = computeLightSpreadRadiusM(lamp.heightM, lamp.ufr);
    const group = [{ lamp, index, radius }];
    for (let i = groups.length - 1; i >= 0; i--) {
      if (groups[i].some(other => Math.hypot(...offset(lamp, other.lamp)) <= radius + other.radius)) {
        group.push(...groups.splice(i, 1)[0]);
      }
    }
    groups.push(group);
  }
  return groups;
}

export function lightingMesh(group, buildings) {
  const origin = group[0].lamp;
  const lights = new Float32Array(group.length * 8);
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [i, { lamp, radius }] of group.entries()) {
    const [x, y] = offset(origin, lamp);
    west = Math.min(west, x - radius);
    east = Math.max(east, x + radius);
    south = Math.min(south, y - radius);
    north = Math.max(north, y + radius);
    lights.set([x, y, lamp.heightM, 0, radius, lamp.ufr, lamp.downExponent ?? SYNTHETIC_DOWN_EXPONENT, 0], i * 8);
  }

  // Map tile rings have already been validated on ingestion. Reject distant
  // boxes before projecting vertices, especially while dragging a lamp.
  const scene = Array.isArray(buildings) ? buildings.filter(({ box }) => {
    if (!box) return true;
    const [x, y] = offset(origin, { lon: box[0], lat: box[1] });
    const [u, v] = offset(origin, { lon: box[2], lat: box[3] });
    return x <= east && u >= west && y <= north && v >= south;
  }) : buildings;
  const solids = previewGeometry(scene, origin).buildings;
  const vertices = [], blockers = [], wallKeys = [];
  const faces = new Map();
  function quad(a, b, c, d, nx, ny, rho) {
    for (const p of [a, b, c, a, c, d]) vertices.push(...p, nx, ny, rho);
  }
  // Negative reflectance distinguishes the horizontal illuminance receiver.
  quad([west,south,0], [east,south,0], [east,north,0], [west,north,0], 0, 0, -1);
  for (const { id, footprint, heightM, baseM, facadeReflectance = .4 } of solids) {
    if (heightM === null || baseM + heightM <= 0) continue;
    const top = baseM + heightM;
    const base = Math.max(0, baseM);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, area = 0;
    for (let i = 0; i < footprint.length; i++) {
      const [x,y] = footprint[i], [u,v] = footprint[(i + 1) % footprint.length];
      x0 = Math.min(x0, x); y0 = Math.min(y0, y);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      area += x * v - y * u;
    }
    if (x1 < west || y1 < south || x0 > east || y0 > north) continue;
    const ring = area < 0 ? footprint.toReversed() : footprint;
    // Two RGBA texels per solid header, one per edge. Keep full rings for
    // segment/solid tests even if only one of the walls needs drawing.
    blockers.push(x0, y0, x1, y1, base, top, ring.length, 0);
    for (let i = 0; i < ring.length; i++) {
      const [x,y] = ring[i], [u,v] = ring[(i + 1) % ring.length];
      blockers.push(x,y,u,v);
      if (Math.max(x,u) < west || Math.min(x,u) > east || Math.max(y,v) < south || Math.min(y,v) > north) continue;
      // Tiles can describe a building and its parts with the same wall
      // but different heights. Draw the common area only once.
      const key = [x,y,u,v].join(',');
      if (!faces.has(key)) faces.set(key, { x,y,u,v, spans:[] });
      faces.get(key).spans.push({ base, top, rho:facadeReflectance, key:id + ':' + i });
    }
  }
  for (const { x,y,u,v,spans } of faces.values()) {
    const length = Math.hypot(u-x,v-y);
    spans.sort((a,b) => a.base - b.base || b.top - a.top);
    let covered = 0;
    for (const { base, top, rho } of spans) {
      if (top <= covered) continue;
      const z = Math.max(covered, base);
      quad([x,y,z], [u,v,z], [u,v,top], [x,y,top], (v-y)/length, (x-u)/length, rho);
      // Overlapping map features share the visible quad. A packet can
      // have hit either original edge, so look up all contributing spans.
      wallKeys.push(spans.filter(s => s.top > z && s.base < top).map(s => s.key));
      covered = top;
    }
  }
  return { origin, lights, wallKeys, vertices: new Float32Array(vertices), blockers: new Float32Array(blockers) };
}

// Each lamp/face pair points to a chain of grids, or zero for an unlit
// wall. Each grid stores [next, bottom, height, columns, rows, values…].
export function packWallFields(wallKeys, fields) {
  let size = Math.max(1, wallKeys.length * fields.length);
  const entries = [];
  for (const [i, source] of fields.entries()) {
    if (!source?.size) continue;
    for (const [face, keys] of wallKeys.entries()) {
      for (const key of keys) {
        const grid = source.get(key);
        if (!grid) continue;
        entries.push({ slot: i * wallKeys.length + face, offset: size, grid });
        size += 5 + grid.exitance.length;
      }
    }
  }
  const data = new Float32Array(Math.ceil(size / 256) * 256);
  for (const { slot, offset, grid } of entries) {
    data.set([data[slot], grid.bottom, grid.height, grid.cols, grid.rows], offset);
    data.set(grid.exitance, offset + 5);
    data[slot] = offset;
  }
  return data;
}
