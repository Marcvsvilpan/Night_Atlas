const EPS = 1e-8;

export function utm(code) {
  if (!/^EPSG:32[67](?:0[1-9]|[1-5][0-9]|60)$/.test(code)) {
    throw new Error('Use a WGS 84 UTM CRS (EPSG:32601–32660 or EPSG:32701–32760).');
  }
  return code;
}

export function utmPoint(point) {
  if (!Array.isArray(point) || point.length !== 2 ||
      !Number.isFinite(point[0]) || point[0] < 100000 || point[0] > 900000 ||
      !Number.isFinite(point[1]) || point[1] < 0 || point[1] > 10000000) {
    throw new Error('Expected [easting, northing] in UTM metres, not lon/lat or another CRS.');
  }
  return point;
}

function edges(rings) {
  return rings.flatMap(ring => ring.map((point, i) => [point, ring[(i + 1) % ring.length]]));
}

function extent(rings) {
  const points = rings.flat();
  return points.reduce(([w, s, e, n], [x, y]) =>
    [Math.min(w, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)], [Infinity, Infinity, -Infinity, -Infinity]);
}

function intervals(segments, x) {
  const crossings = [];
  for (const [[ax, ay], [bx, by]] of segments) {
    if ((ax > x) !== (bx > x)) crossings.push(ay + (x - ax) * (by - ay) / (bx - ax));
  }
  crossings.sort((a, b) => a - b);
  return crossings;
}

function overlap(a, b, west, east) {
  // Between successive vertices or edge crossings, vertical interval ordering
  // cannot change. A midpoint in each slab detects every positive-area overlap.
  const breaks = [west, east];
  for (const [[x]] of [...a, ...b]) if (x > west && x < east) breaks.push(x);
  for (const [[ax, ay], [bx, by]] of a) {
    for (const [[cx, cy], [dx, dy]] of b) {
      const abx = bx - ax, aby = by - ay, cdx = dx - cx, cdy = dy - cy;
      const denominator = abx * cdy - aby * cdx;
      if (denominator === 0) continue;
      const t = ((cx - ax) * cdy - (cy - ay) * cdx) / denominator;
      const u = ((cx - ax) * aby - (cy - ay) * abx) / denominator;
      const x = ax + t * abx;
      if (t > 0 && t < 1 && u > 0 && u < 1 && x > west && x < east) breaks.push(x);
    }
  }
  breaks.sort((x, y) => x - y);
  for (let k = 1; k < breaks.length; k++) {
    if (breaks[k] - breaks[k - 1] <= EPS) continue;
    const x = (breaks[k] + breaks[k - 1]) / 2;
    const A = intervals(a, x), B = intervals(b, x);
    let i = 0, j = 0;
    while (i + 1 < A.length && j + 1 < B.length) {
      if (Math.min(A[i + 1], B[j + 1]) - Math.max(A[i], B[j]) > EPS) return true;
      if (A[i + 1] <= B[j + 1]) i += 2;
      else j += 2;
    }
  }
  return false;
}

export function overlappingBuildings(buildings) {
  const entries = buildings.map(building => ({ ...building, bounds: extent(building.rings), edges: edges(building.rings) }))
    .sort((a, b) => a.bounds[0] - b.bounds[0]);
  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    for (let j = i + 1; j < entries.length && entries[j].bounds[0] < a.bounds[2]; j++) {
      const b = entries[j];
      if (Math.min(a.topM, b.topM) <= Math.max(a.baseM, b.baseM)) continue;
      if (Math.min(a.bounds[3], b.bounds[3]) - Math.max(a.bounds[1], b.bounds[1]) <= EPS) continue;
      if (overlap(a.edges, b.edges, b.bounds[0], Math.min(a.bounds[2], b.bounds[2]))) return [a.id, b.id];
    }
  }
  return null;
}
