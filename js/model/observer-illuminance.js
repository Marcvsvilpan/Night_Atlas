import { intersectSegment, toEnu } from './scene-geometry.js';
import { rectanglePatch } from './scene-geometry-adapters.js';
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const norm = a => Math.hypot(...a);
// Uses the same saved rectangle convention as surface-sky, and shared solids.
export function receiverBinIlluminance(geometry, lamps, surfaces, receiver, beta, photopic, cells, intensityAt) {
  const patches = surfaces.map(p => {
    const patch = rectanglePatch(p, { longitudeDeg: geometry.frame.longitudeDeg, latitudeDeg: geometry.frame.latitudeDeg });
    const position = toEnu(p.lon, p.lat, 0, geometry.frame);
    patch.center = [position[0], position[1], patch.center[2] - geometry.frame.originHeightM];
    return patch;
  });
  const visible = (a, b) => !intersectSegment(geometry, a, b) && !patches.some(p => {
    const d = sub(b, a), den = dot(d, p.normal);
    if (Math.abs(den) < 1e-12) return false;
    const t = dot(sub(p.center, a), p.normal) / den;
    if (t <= 1e-9 || t >= 1 - 1e-9) return false;
    const q = sub(a.map((v, i) => v + t * d[i]), p.center);
    return Math.abs(dot(q, p.across)) <= p.widthM / 2 && Math.abs(dot(q, p.along)) <= p.lengthM / 2;
  });
  const normal = receiver.normal.map(v => v / norm(receiver.normal));
  const irradiance = (position, intensity) => {
    const d = sub(receiver.positionM, position), r = norm(d);
    if (r <= 1e-6 || !visible(position, receiver.positionM)) return 0;
    return intensity(d) * Math.max(0, -dot(normal, d) / r) * Math.exp(-beta * r) / r ** 2;
  };
  let directLux = 0, reflectedLux = 0;
  for (const lamp of lamps) {
    if (!lamp.powerW) continue;
    const intensity = d => intensityAt(lamp.powerW, lamp.ufr, d);
    directLux += 683 * photopic * irradiance(lamp.position, intensity);
    for (const patch of patches) for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const point = patch.center.map((v, axis) => v + ((i + .5) / cells - .5) * patch.widthM * patch.across[axis] + ((j + .5) / cells - .5) * patch.lengthM * patch.along[axis]);
      const d = sub(point, lamp.position), r = norm(d);
      if (r <= 1e-6 || !visible(lamp.position, point)) continue;
      const reflectedW = intensity(d) * Math.max(0, -dot(d, patch.normal) / r) * patch.widthM * patch.lengthM / cells ** 2 * Math.exp(-beta * r) / r ** 2 * patch.reflectance;
      reflectedLux += 683 * photopic * irradiance(point, ray => reflectedW * Math.max(0, dot(ray, patch.normal) / norm(ray)) / Math.PI);
    }
  }
  return { directLux, reflectedLux };
}
