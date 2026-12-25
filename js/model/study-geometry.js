const EPS = 1e-7;

export function insideRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j];
    const [bx, by] = ring[i];
    if ((ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay)) inside = !inside;
  }
  return inside;
}

export const insidePolygon = (x, y, rings) => insideRing(x, y, rings[0]) &&
  !rings.slice(1).some(ring => insideRing(x, y, ring));

function clippedRingArea(ring, bounds) {
  let points = ring;
  for (const [axis, edge, sign] of [[0, bounds[0], 1], [0, bounds[2], -1], [1, bounds[1], 1], [1, bounds[3], -1]]) {
    if (!points.length) return 0;
    const next = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const insideA = sign * (a[axis] - edge) >= 0;
      const insideB = sign * (b[axis] - edge) >= 0;
      if (insideA) next.push(a);
      if (insideA !== insideB) {
        const t = (edge - a[axis]) / (b[axis] - a[axis]);
        next.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    points = next;
  }
  let twiceArea = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    const [u, v] = points[(i + 1) % points.length];
    twiceArea += (x - bounds[0]) * (v - bounds[1]) - (y - bounds[1]) * (u - bounds[0]);
  }
  return Math.abs(twiceArea / 2);
}

export function polygonAreaInCell(rings, bounds) {
  return clippedRingArea(rings[0], bounds) - rings.slice(1).reduce((sum, ring) => sum + clippedRingArea(ring, bounds), 0);
}

export function polygonQuadrature(rings, bounds, samples) {
  const [west, south, east, north] = bounds;
  const edges = rings.flatMap(ring => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]));
  const breaks = [west, east];
  for (const [[ax, ay], [bx, by]] of edges) {
    if (ax > west && ax < east) breaks.push(ax);
    for (const y of [south, north]) if ((ay < y && by > y) || (by < y && ay > y)) {
      const x = ax + (y - ay) * (bx - ax) / (by - ay);
      if (x > west && x < east) breaks.push(x);
    }
  }
  const stops = [...new Set(breaks)].sort((a, b) => a - b), points = [];
  for (let k = 1; k < stops.length; k++) {
    const dx = (stops[k] - stops[k - 1]) / samples;
    for (let i = 0; i < samples; i++) {
      const x = stops[k - 1] + (i + .5) * dx;
      const ys = edges.filter(([[ax], [bx]]) => (ax > x) !== (bx > x))
        .map(([[ax, ay], [bx, by]]) => ay + (x - ax) * (by - ay) / (bx - ax)).sort((a, b) => a - b);
      for (let j = 0; j < ys.length; j += 2) {
        const lo = Math.max(south, ys[j]), hi = Math.min(north, ys[j + 1]);
        if (hi <= lo) continue;
        const dy = (hi - lo) / samples;
        for (let n = 0; n < samples; n++) points.push({ x, y: lo + (n + .5) * dy, area: dx * dy });
      }
    }
  }
  return points;
}

const emptyBox = () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
function extendBox(extent, box) {
  for (let i = 0; i < 3; i++) {
    extent[i] = Math.min(extent[i], box[i]);
    extent[i + 3] = Math.max(extent[i + 3], box[i + 3]);
  }
  return extent;
}

function boxArea(box) {
  const x = box[3] - box[0], y = box[4] - box[1], z = box[5] - box[2];
  return x*y + x*z + y*z;
}

// Surface-area heuristic. Prefer splits with small, tightly bounded
// children so rays along a street can bypass entire blocks of faces.
function buildTree(items) {
  const n = items.length;
  if (!n) return null;
  const box = items.reduce((b, item) => extendBox(b, item.box), emptyBox());
  if (n <= 3) return { box, items };
  const costs = new Float64Array(n);
  let minCost = Infinity, middle, sorted, axis;
  for (let a = 0; a < 3; a++) {
    const order = items.toSorted((u, v) => (u.box[a] + u.box[a + 3]) - (v.box[a] + v.box[a + 3]));
    const left = emptyBox(), right = emptyBox();
    for (let i = 1; i < n; i++) {
      costs[i] = i * boxArea(extendBox(left, order[i - 1].box));
    }
    for (let i = n - 1; i > 0; i--) {
      const cost = costs[i] + (n - i) * boxArea(extendBox(right, order[i].box));
      if (cost < minCost || (cost === minCost && Math.abs(2*i - n) < Math.abs(2*middle - n))) {
        minCost = cost;
        middle = i;
        sorted = order;
        axis = a;
      }
    }
  }
  return { box, axis, left: buildTree(sorted.slice(0, middle)), right: buildTree(sorted.slice(middle)) };
}

// Intersect the three axis-aligned slabs using reciprocals shared across
// nodes. Handle axis-parallel rays separately to avoid zero times infinity.
function intersectsBox(box, p, inverse, maxT) {
  const x0 = (box[0] - p[0]) * inverse[0], x1 = (box[3] - p[0]) * inverse[0];
  const y0 = (box[1] - p[1]) * inverse[1], y1 = (box[4] - p[1]) * inverse[1];
  const z0 = (box[2] - p[2]) * inverse[2], z1 = (box[5] - p[2]) * inverse[2];
  return Math.max(0, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)) <=
    Math.min(maxT, Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)) + EPS;
}

function intersectsParallelBox(box, p, inverse, maxT) {
  let lo = 0;
  let hi = maxT;
  for (let i = 0; i < 3; i++) {
    if (!Number.isFinite(inverse[i])) {
      if (p[i] < box[i] - EPS || p[i] > box[i + 3] + EPS) return false;
      continue;
    }
    const a = (box[i] - p[i]) * inverse[i];
    const b = (box[i + 3] - p[i]) * inverse[i];
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (lo > hi + EPS) return false;
  }
  return true;
}

function horizontalFace(building, z, nz, albedo) {
  const box = [Infinity, Infinity, z, -Infinity, -Infinity, z];
  for (const [x, y] of building.rings[0]) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[3] = Math.max(box[3], x);
    box[4] = Math.max(box[4], y);
  }
  return { box, albedo, normal: [0, 0, nz], intersect(p, d, maxT) {
    if (d[2] * nz >= -EPS) return Infinity;
    const t = (z - p[2]) / d[2];
    if (t <= EPS || t >= maxT) return Infinity;
    const x = p[0] + t * d[0], y = p[1] + t * d[1];
    if (x < box[0] || x > box[3] || y < box[1] || y > box[4]) return Infinity;
    return insidePolygon(x, y, building.rings) ? t : Infinity;
  } };
}

function wall(ax, ay, bx, by, z0, z1, albedo, edgeId) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  return {
    box: [Math.min(ax, bx), Math.min(ay, by), z0, Math.max(ax, bx), Math.max(ay, by), z1],
    albedo, edgeId, ax, ay, length,
    normal: [dy / length, -dx / length, 0],
    intersect(p, d) {
      const denom = d[0] * dy - d[1] * dx;
      if (Math.abs(denom) < EPS) return Infinity;
      const x = ax - p[0];
      const y = ay - p[1];
      const t = (x * dy - y * dx) / denom;
      const u = (x * d[1] - y * d[0]) / denom;
      const z = p[2] + t * d[2];
      return t > EPS && u >= -EPS && u <= 1 + EPS && z >= z0 - EPS && z <= z1 + EPS ? t : Infinity;
    }
  };
}

export function buildingIntersector(buildings) {
  const surfaces = [];
  for (const building of buildings) {
    const { baseM, topM, facadeReflectance, roofReflectance } = building;
    surfaces.push(horizontalFace(building, topM, 1, roofReflectance));
    if (baseM > 0) surfaces.push(horizontalFace(building, baseM, -1, facadeReflectance));
    for (const ring of building.rings) {
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
        surfaces.push(wall(...a, ...b, baseM, topM, facadeReflectance, building.id + ':' + i));
      }
    }
  }
  const tree = buildTree(surfaces);
  if (!tree) return () => null;
  // Reuse traversal storage across the hundreds of thousands of rays per
  // lamp. Search in ray order so a nearby hit can prune the opposite side.
  const stack = [], inverse = [0, 0, 0];
  return (p, d, limit) => {
    let t = limit;
    let surface = null;
    for (let i = 0; i < 3; i++) inverse[i] = 1 / d[i];
    const parallel = !(Number.isFinite(inverse[0]) && Number.isFinite(inverse[1]) && Number.isFinite(inverse[2]));
    let count = 1;
    stack[0] = tree;
    while (count) {
      const node = stack[--count];
      if (!(parallel ? intersectsParallelBox(node.box, p, inverse, t) : intersectsBox(node.box, p, inverse, t))) continue;
      if (node.items) {
        for (const item of node.items) {
          const hit = item.intersect(p, d, t);
          if (hit < t) {
            t = hit;
            surface = item;
          }
        }
      } else {
        const forward = d[node.axis] >= 0;
        stack[count++] = forward ? node.right : node.left;
        stack[count++] = forward ? node.left : node.right;
      }
    }
    return surface && { t, surface };
  };
}

export function distanceToSegment(ax, ay, bx, by, x = 0, y = 0) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

export function distanceToLine(x, y, line) {
  let distance = Infinity;
  for (let i = 1; i < line.length; i++) {
    distance = Math.min(distance, distanceToSegment(line[i - 1][0], line[i - 1][1], line[i][0], line[i][1], x, y));
  }
  return distance;
}

const OVERLAP_EPS = 1e-8;

function solidEdges(rings) {
  return rings.flatMap(ring => ring.map((point, i) => [point, ring[(i + 1) % ring.length]]));
}

function solidExtent(rings) {
  return rings.flat().reduce(([west, south, east, north], [x, y]) =>
    [Math.min(west, x), Math.min(south, y), Math.max(east, x), Math.max(north, y)],
  [Infinity, Infinity, -Infinity, -Infinity]);
}

function verticalIntervals(segments, x) {
  const crossings = [];
  for (const [[ax, ay], [bx, by]] of segments) {
    if ((ax > x) !== (bx > x)) crossings.push(ay + (x - ax) * (by - ay) / (bx - ax));
  }
  return crossings.sort((a, b) => a - b);
}

function solidsOverlap(a, b, west, east) {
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
    if (breaks[k] - breaks[k - 1] <= OVERLAP_EPS) continue;
    const x = (breaks[k] + breaks[k - 1]) / 2;
    const A = verticalIntervals(a, x), B = verticalIntervals(b, x);
    let i = 0, j = 0;
    while (i + 1 < A.length && j + 1 < B.length) {
      if (Math.min(A[i + 1], B[j + 1]) - Math.max(A[i], B[j]) > OVERLAP_EPS) return true;
      if (A[i + 1] <= B[j + 1]) i += 2;
      else j += 2;
    }
  }
  return false;
}

export function overlappingBuildings(buildings) {
  const entries = buildings.map(building => ({ ...building, bounds: solidExtent(building.rings), edges: solidEdges(building.rings) }))
    .sort((a, b) => a.bounds[0] - b.bounds[0]);
  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    for (let j = i + 1; j < entries.length && entries[j].bounds[0] < a.bounds[2]; j++) {
      const b = entries[j];
      if (Math.min(a.topM, b.topM) <= Math.max(a.baseM, b.baseM)) continue;
      if (Math.min(a.bounds[3], b.bounds[3]) - Math.max(a.bounds[1], b.bounds[1]) <= OVERLAP_EPS) continue;
      if (solidsOverlap(a.edges, b.edges, b.bounds[0], Math.min(a.bounds[2], b.bounds[2]))) return [a.id, b.id];
    }
  }
  return null;
}
