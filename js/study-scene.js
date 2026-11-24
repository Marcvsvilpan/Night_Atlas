import { insidePolygon, insideRing, overlappingBuildings } from './study-geometry.js';

export function number(value, label, min = -Infinity, max = Infinity) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(label + " must be finite and within [" + min + ", " + max + "]");
  }
  return value;
}

function requireCondition(condition, message) {
  if (!condition) throw new RangeError(message);
}

function point(value, size, label) {
  requireCondition(Array.isArray(value) && value.length === size, label + ' has the wrong dimensions');
  return value.map(coordinate => number(coordinate, label));
}

function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function edges(ring) {
  return ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);
}

function segmentsTouch(a, b, c, d) {
  for (let axis = 0; axis < 2; axis++) {
    if (Math.max(a[axis], b[axis]) < Math.min(c[axis], d[axis]) ||
        Math.max(c[axis], d[axis]) < Math.min(a[axis], b[axis])) return false;
  }
  return cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0;
}

function ringsTouch(a, b) {
  const other = edges(b);
  return edges(a).some(edge => other.some(pair => segmentsTouch(...edge, ...pair)));
}

function validateRing(input, clockwise, label) {
  requireCondition(Array.isArray(input) && input.length >= 3, label + ' requires a polygon ring');
  const ring = input.map(p => point(p, 2, label));
  if (ring[0].every((v, i) => v === ring.at(-1)[i])) ring.pop();
  requireCondition(ring.length >= 3, label + ' requires three distinct vertices');
  const sides = edges(ring);
  let signed = 0;
  for (const [[ax, ay], [bx, by]] of sides) {
    requireCondition(ax !== bx || ay !== by, label + ' has repeated neighboring vertices');
    signed += (ax - ring[0][0]) * (by - ring[0][1]) - (ay - ring[0][1]) * (bx - ring[0][0]);
  }
  requireCondition(Math.abs(signed) > 1e-8, label + ' has zero area');
  for (let i = 0; i < sides.length; i++) {
    for (let j = i + 2; j < sides.length; j++) {
      if (i === 0 && j === sides.length - 1) continue;
      requireCondition(!segmentsTouch(...sides[i], ...sides[j]), label + ' self-intersects');
    }
  }
  return (signed < 0) === clockwise ? ring : ring.reverse();
}

function polygon(input, label) {
  requireCondition(Array.isArray(input) && input.length > 0, label + ' requires an outer ring');
  const rings = input.map((ring, i) => validateRing(ring, i > 0, label));
  for (let i = 1; i < rings.length; i++) {
    const hole = rings[i];
    requireCondition(insideRing(...hole[0], rings[0]) && !ringsTouch(hole, rings[0]), label + ' has an invalid hole');
    for (const other of rings.slice(1, i)) {
      requireCondition(!insideRing(...hole[0], other) && !insideRing(...other[0], hole) &&
        !ringsTouch(other, hole), label + ' has overlapping holes');
    }
  }
  return rings;
}

function polygonsOverlap(a, b) {
  return insidePolygon(...a[0][0], b) || insidePolygon(...b[0][0], a) ||
    a.some(ring => b.some(other => ringsTouch(ring, other)));
}

function distinctPolygons(items, label) {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      requireCondition(!polygonsOverlap(items[i], items[j]), label + ' polygons must be disjoint; dissolve shared edges first');
    }
  }
}

export function contains(bounds, x, y) {
  return x >= bounds[0] && x < bounds[2] && y >= bounds[1] && y < bounds[3];
}

function bounds(input, label) {
  const box = point(input, 4, label);
  requireCondition(box[0] < box[2] && box[1] < box[3], label + ' must be ordered [west, south, east, north]');
  return box;
}

function evidence(value, label) {
  requireCondition(typeof value === 'string' && value.trim(), label + ' is required');
  return value;
}

export function validateScene(input) {
  requireCondition(input && typeof input === 'object', 'Scene must be an object');
  for (const key of ['buildings', 'vegetation', 'ground', 'streetEdges', 'lamps']) {
    requireCondition(Array.isArray(input[key]), 'Scene ' + key + ' must be an array');
  }
  const domain = bounds(input.domain, 'Transport domain');
  const receivers = bounds(input.receivers, 'Receiver extent');
  requireCondition(contains(domain, receivers[0], receivers[1]) && contains(domain, receivers[2], receivers[3]),
    'Receiver extent must lie inside the transport domain');
  const id = evidence(input.id, 'Scene ID');
  const crs = evidence(input.crs, 'Projected metric CRS or synthetic local metric frame');
  const geographicCode = /^(?:(?:urn:ogc:def:crs:|https?:\/\/www\.opengis\.net\/def\/crs\/)?EPSG\s*(?::+|\/0\/)\s*(?:4326|4979|4269|4258)|(?:OGC:)?CRS\s*:?\s*84H?)\b/i;
  requireCondition(!geographicCode.test(crs.trim()) && !/^\s*(?:GEOGCS|GEOGCRS|GEOGRAPHICCRS|geographic\b|longlat\b)/i.test(crs),
    'Scene CRS must use projected or local metre coordinates; reproject geographic coordinates before export');
  const provenance = evidence(input.provenance, 'Data source, date, and license');
  requireCondition(input.kind === 'synthetic' || input.kind === 'surveyed', 'Scene kind must be synthetic or surveyed');
  const planeM = number(input.planeM, 'Escape plane height', 0);
  const pointInDomain = p => contains(domain, p[0], p[1]);
  const buildings = input.buildings.map(b => {
    const rings = polygon(b.rings, b.id);
    requireCondition(rings.every(ring => ring.every(pointInDomain)), b.id + ' extends outside transport domain');
    const baseM = number(b.baseM, b.id + ' base', 0, planeM);
    const topM = number(b.topM, b.id + ' roof', baseM, planeM);
    requireCondition(baseM < topM && topM < planeM, b.id + ' must have positive height below escape plane');
    return { id: evidence(b.id, 'Building ID'), rings, baseM, topM,
      facadeReflectance: number(b.facadeReflectance, b.id + ' facade reflectance', 0, 1),
      roofReflectance: number(b.roofReflectance, b.id + ' roof reflectance', 0, 1),
      heightSource: evidence(b.heightSource, b.id + ' height provenance') };
  });
  const vegetation = input.vegetation.map((rings, i) => polygon(rings, 'Vegetation ' + i));
  distinctPolygons(vegetation, 'Vegetation');
  requireCondition(vegetation.length > 0, 'A vegetation mask is required');
  for (const v of vegetation) {
    requireCondition(v.every(ring => ring.every(pointInDomain)), 'Vegetation extends outside transport domain');
    requireCondition(!buildings.some(b => b.baseM === 0 && polygonsOverlap(v, b.rings)),
      'Vegetation must be clipped away from ground-level building footprints');
  }
  const ground = input.ground.map((material, i) => ({
    rings: polygon(material.rings, 'Ground material ' + i),
    reflectance: number(material.reflectance, 'Ground material reflectance', 0, 1)
  }));
  distinctPolygons(ground.map(material => material.rings), 'Ground material');
  const streetEdges = input.streetEdges.map(line => {
    requireCondition(Array.isArray(line) && line.length >= 2, 'Street edge requires at least two points');
    return line.map(p => point(p, 2, 'Street edge coordinate'));
  });
  requireCondition(streetEdges.length > 0, 'Street-edge geometry is required');
  requireCondition(input.lamps.length > 0, 'At least one lamp is required');
  const lamps = input.lamps.map(lamp => {
    const p = point(lamp.position, 3, lamp.id + ' position');
    requireCondition(pointInDomain(p) && p[2] > 0 && p[2] < planeM, lamp.id + ' is outside transport domain');
    requireCondition(!buildings.some(b => p[2] >= b.baseM && p[2] <= b.topM && insidePolygon(...p.slice(0, 2), b.rings)),
      lamp.id + ' is inside a building');
    if (input.kind === 'surveyed') requireCondition(lamp.photometry?.candela, lamp.id + ' needs measured angular photometry');
    return { id: evidence(lamp.id, 'Lamp ID'), position: p, lumens: number(lamp.lumens, lamp.id + ' lumens', 0),
      dim: number(lamp.dim, lamp.id + ' output fraction', 0, 1),
      yawDeg: number(lamp.yawDeg, lamp.id + ' yaw', -360, 360),
      tiltDeg: number(lamp.tiltDeg, lamp.id + ' tilt', -90, 90), photometry: lamp.photometry };
  });
  for (const items of [lamps, buildings]) requireCondition(new Set(items.map(item => item.id)).size === items.length, 'Duplicate object ID');
  const overlap = overlappingBuildings(buildings);
  if (overlap) {
    throw Object.assign(new RangeError('Buildings ' + overlap.join(' and ') + ' overlap in footprint and height; ' +
      'remove the intersecting volume or correct base and roof heights'), { code: 'OVERLAPPING_SOLIDS', item: overlap });
  }
  return { id, crs, provenance, kind: input.kind, domain, receivers, planeM, lamps, buildings, vegetation, ground, streetEdges,
    defaultReflectance: number(input.defaultReflectance, 'Default ground reflectance', 0, 1) };
}
