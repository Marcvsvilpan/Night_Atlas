import { METRES_PER_DEGREE_LAT, metresPerDegreeLon, wrapLongitude } from './atlas-utils.js?v=c8aca36d0f94';
import { sceneResults, selectedUtc } from './installation.js?v=c8aca36d0f94';
import { emittedLumens } from './lamp-output.js?v=c8aca36d0f94';
import { observingGeometry, TARGETS } from './observing-model.js?v=c8aca36d0f94';
import { forecastVisibility } from './research-visual-limit.js?v=c8aca36d0f94';
import { directionEnu, pointInFootprint } from './scene-geometry.js?v=c8aca36d0f94';

export function offsetCoordinates(site, east, north) {
  return [wrapLongitude(site.longitudeDeg + east / metresPerDegreeLon(site.latitudeDeg)),
    site.latitudeDeg + north / METRES_PER_DEGREE_LAT];
}

export function searchIssue(scene, site, target) {
  if (!site || !target) return 'Set site and UTC date.';
  if (!scene.fixtures.length) return 'Place a lamp first.';
  if (!scene.fixtures.some(f => emittedLumens(f, scene.dim) > 0)) return 'Turn on a lamp and check output.';
  if (target.altitudeDeg < 10) return 'Requires altitude ≥ 10°.';
  if (!site.opticalDepth) return 'Set optical depth above zero.';
  if (scene.geometry?.buildings.some(b => b.heightM === null)) return 'Add building heights.';
  return '';
}

// Test the horizontal projection from eye level to roof level. A courtyard
// is clear only if the sightline also clears its inner wall.
function crossesWall(ring, x, y, dx, dy) {
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i+1) % ring.length];
    const ex = bx-ax, ey = by-ay, det = dx*ey - dy*ex;
    if (Math.abs(det) < 1e-12) continue;
    const t = ((ax-x)*ey - (ay-y)*ex) / det;
    const u = ((ax-x)*dy - (ay-y)*dx) / det;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}

// Live polygons screen candidate positions only. Keep the saved scene and its
// radiance calculation identical to what the planner shows after moving.
function mapScreen(site, polygons, roads, radius) {
  const scale = metresPerDegreeLon(site.latitudeDeg);
  const local = ([lon, lat]) => [wrapLongitude(lon - site.longitudeDeg) * scale, (lat - site.latitudeDeg) * METRES_PER_DEGREE_LAT];
  // Approximate exclusion distances around loaded road and railway centrelines.
  const buffer = new Map([['motorway',12], ['trunk',12], ['primary',8], ['secondary',8],
    ['tertiary',6], ['minor',4], ['rail',8], ['transit',8]]);
  const segments = [];
  for (const { line, kind } of roads) {
    const width = buffer.get(kind);
    if (!width) continue;
    const points = line.map(local);
    for (let i = 1; i < points.length; i++) {
      const [x,y] = points[i-1], [u,v] = points[i];
      const reach = radius + width;
      if (Math.min(x,u) > reach || Math.max(x,u) < -reach || Math.min(y,v) > reach || Math.max(y,v) < -reach) continue;
      const dx = u-x, dy = v-y, length2 = dx*dx + dy*dy;
      if (length2) segments.push({ x,y,dx,dy,length2,width });
    }
  }
  const nearby = [];
  for (const { rings, heightM, sourceLayer } of polygons) {
    const footprint = rings[0].map(local);
    if (footprint.length < 3) continue;
    let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
    for (const [x,y] of footprint) {
      left = Math.min(left,x); right = Math.max(right,x);
      bottom = Math.min(bottom,y); top = Math.max(top,y);
    }
    const reach = radius + 6 * heightM; // cot(10°) < 6
    if (left > reach || right < -reach || bottom > reach || top < -reach) continue;
    nearby.push({ footprint, heightM, sourceLayer, holes: rings.slice(1).map(r => r.map(local)), left, bottom, right, top });
  }
  return (x, y, direction) => {
    for (const s of segments) {
      const u = x-s.x, v = y-s.y;
      const t = Math.min(1, Math.max(0, (u*s.dx + v*s.dy) / s.length2));
      if ((u-t*s.dx)**2 + (v-t*s.dy)**2 <= s.width**2) return 'Site near a mapped road or railway.';
    }
    const origin = [x, y, site.h_observer ?? 0];
    for (const b of nearby) {
      const t = Math.max(0, b.heightM - origin[2]) / direction[2];
      const dx = direction[0] * t, dy = direction[1] * t;
      if (x + Math.max(0, dx) < b.left || x + Math.min(0, dx) > b.right ||
          y + Math.max(0, dy) < b.bottom || y + Math.min(0, dy) > b.top) continue;
      const inHole = b.holes.find(r => pointInFootprint(origin, r) === 'inside');
      if (!inHole && pointInFootprint(origin, b.footprint) !== 'outside') {
        return b.sourceLayer === 'water' ? 'Site on mapped water.' : 'Site inside a mapped building.';
      }
      if (t && crossesWall(inHole ?? b.footprint, x, y, dx, dy)) return 'Mapped building blocks the target.';
    }
    return false;
  };
}

function shortlist(points, separation) {
  const chosen = [];
  for (const point of points.sort((a,b) => a.skyWm2sr - b.skyWm2sr || a.distanceM - b.distanceM)) {
    if (chosen.every(p => Math.hypot(p.x - point.x, p.y - point.y) >= separation)) chosen.push(point);
    if (chosen.length === 3) break;
  }
  return chosen;
}

export function findDarkSpots({ scene, site, radius, polygons = [], roads = [] }, progress = () => {}) {
  if (![100, 250, 500].includes(radius)) throw new Error('Unsupported search radius.');
  const utc = selectedUtc(site), target = TARGETS[site.target];
  const issue = searchIssue(scene, site, observingGeometry(site, utc, target).target);
  if (issue) throw new Error(issue);
  const screened = mapScreen(site, polygons, roads, radius);
  const seen = new Set(), valid = [];
  let baseline, baselineIssue, excluded = 0, invalid = 0, reason;
  function sample(x, y) {
    const distanceM = Math.hypot(x, y);
    const key = x.toFixed(3) + ',' + y.toFixed(3);
    if (distanceM > radius + 1e-8 || seen.has(key)) return;
    seen.add(key);
    if (seen.size % 16 === 0) progress(seen.size);
    const [longitudeDeg, latitudeDeg] = offsetCoordinates(site, x, y);
    if (Math.abs(latitudeDeg) > 85) { excluded++; return; }
    const observing = { ...site, latitudeDeg, longitudeDeg };
    const geometry = observingGeometry(observing, utc, target);
    const { azimuthDeg, altitudeDeg } = geometry.target;
    const view = directionEnu(azimuthDeg, altitudeDeg);
    const blocked = screened(x, y, view);
    if (altitudeDeg < 10 || blocked) {
      if (!distanceM) baselineIssue = blocked || 'Target below 10°.';
      excluded++;
      return;
    }
    const lampResult = sceneResults(scene, observing, geometry.target, site.opticalDepth);
    if (lampResult.obstruction?.status !== 'unobstructed') {
      if (!distanceM) baselineIssue = lampResult.obstruction?.reason || 'Saved building blocks the target.';
      excluded++;
      return;
    }
    const { skyWm2sr, groundLux } = lampResult;
    if (!Number.isFinite(skyWm2sr)) { invalid++; reason = lampResult.reason; return; }
    const forecast = forecastVisibility({ geometry, observing, lampResult, target });
    const point = { x, y, longitudeDeg, latitudeDeg, distanceM, altitudeDeg, skyWm2sr, groundLux, forecast };
    if (distanceM === 0) baseline = point;
    else valid.push(point);
  }
  // Sample the perimeter too, since isolated lamps often have minima there.
  const step = radius / 8;
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) sample(i*step, j*step);
  for (let i = 0; i < 48; i++) sample(radius*Math.cos(i*Math.PI/24), radius*Math.sin(i*Math.PI/24));
  for (const spacing of [step/3, step/9]) {
    for (const p of shortlist(valid, radius / 2)) {
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) sample(p.x + spacing*i, p.y + spacing*j);
    }
  }
  const spots = shortlist(valid.filter(p => !baseline || p.skyWm2sr < baseline.skyWm2sr * (1 - 1e-9)), radius / 2);
  const checked = seen.size;
  let message = '';
  if (!valid.length) message = reason || 'No clear sites found.';
  else if (!baseline && valid.every(p => p.skyWm2sr === 0)) message = 'No modeled lamp radiance to compare.';
  else if (!spots.length) message = baseline.skyWm2sr === 0 ? 'Lamp radiance is already zero here.' : 'No lower lamp radiance found.';
  return { checked, excluded, invalid, baseline, baselineIssue, spots: message ? [] : spots, message };
}
