import { buildingIntersector } from './study-geometry.js?v=95b15c103252';

export const FACADE_BOUNCES = 8;
const heightSamples = 8;
const lobes = Array.from({ length: 64 }, (_, i) => {
  const normal = Math.sqrt((i + 0.5) / 64);
  const tangent = Math.sqrt(1 - normal * normal);
  const angle = 2 * Math.PI * ((i + 0.5) * 0.6180339887498949 % 1);
  return [normal, tangent * Math.cos(angle), -tangent * Math.sin(angle)];
});

// Fixed sample coordinates indexed by path and depth. Keeping samples
// independent of power, albedo and the stopping depth avoids temporal noise.
function uniform(index) {
  let x = Math.imul(index ^ (index >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (((x ^ (x >>> 16)) >>> 0) + .5) / 4294967296;
}

function reflectance(surface, d) {
  const [nx, ny, nz] = surface.normal;
  return nz === 0 && d[0] * nx + d[1] * ny < 0 ? surface.albedo : 0;
}

// Accumulate only secondary and later exitance (lm/m²). Direct illumination
// is evaluated analytically in the shader. A normalized bilinear footprint
// spreads the packet on its own wall, including at the four boundaries.
function addWallSample(fields, surface, x, y, z, lm) {
  let field = fields.get(surface.edgeId);
  if (!field) {
    const bottom = Math.max(0, surface.box[2]);
    const height = surface.box[5] - bottom;
    const cols = Math.min(64, Math.ceil(surface.length / 2));
    const rows = Math.min(48, Math.ceil(height / 2));
    field = { bottom, height, cols, rows, area: surface.length * height / (cols * rows),
      exitance: new Float64Array(cols * rows) };
    fields.set(surface.edgeId, field);
  }
  const { bottom, height, cols, rows, area, exitance } = field;
  const along = (y - surface.ay) * surface.normal[0] - (x - surface.ax) * surface.normal[1];
  const u = Math.max(0, Math.min(cols - 1, cols * along / surface.length - .5));
  const v = Math.max(0, Math.min(rows - 1, rows * (z - bottom) / height - .5));
  const i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j;
  const k = j * cols + i, value = lm / area;
  exitance[k] += value * (1 - fx) * (1 - fy);
  if (fx) exitance[k + 1] += value * fx * (1 - fy);
  if (fy) exitance[k + cols] += value * (1 - fx) * fy;
  if (fx && fy) exitance[k + cols + 1] += value * fx * fy;
}

export function facadeGroundTransport(solids, radialBins, sectors, radiusM, maxBounces = FACADE_BOUNCES) {
  if (!Number.isInteger(maxBounces) || maxBounces < 1 || maxBounces > 16)
    throw new RangeError('Expected 1–16 façade reflections.');
  const intersects = buildingIntersector(solids);
  const cells = new Float64Array(radialBins * sectors);
  const multiple = new Float64Array(cells.length);
  const walls = new Map();
  const diskLmByBounce = new Float64Array(maxBounces);
  const ringWidth = radiusM / radialBins;
  const cellAreas = Array.from({ length: radialBins }, (_, j) => Math.PI * (2 * j + 1) * ringWidth ** 2 / sectors);
  const budget = { interceptedLm: 0, absorbedLm: 0, reflectedLm: 0, reflectedDiskLm: 0,
    reflectedUpwardLm: 0, reflectedOutsideDiskLm: 0, reflectedBlockedLm: 0, unresolvedLm: 0 };
  // Each packet has exactly one terminal fate. Keep the first-hit budget
  // separate: flux re-emitted by a later wall is not new source power.
  function follow(x, y, z, nx, ny, n, tangent, dz, lm, path) {
    const p = [x, y, z], d = [0,0,0];
    for (let order = 1; order <= maxBounces; order++) {
      p[0] += nx * 1e-6;
      p[1] += ny * 1e-6;
      d[0] = nx * n - ny * tangent;
      d[1] = ny * n + nx * tangent;
      d[2] = dz;
      const ground = dz < 0 ? -p[2] / dz : Infinity;
      // Even an upward ray, or one aimed outside the disk, can hit a wall
      // first and return to the street.
      const hit = intersects(p, d, ground);
      if (!hit) {
        if (dz >= 0) {
          budget.reflectedUpwardLm += lm;
          return;
        }
        const gx = p[0] + ground * d[0], gy = p[1] + ground * d[1];
        const j = Math.floor(Math.hypot(gx, gy) * radialBins / radiusM);
        if (j >= radialBins) {
          budget.reflectedOutsideDiskLm += lm;
          return;
        }
        const angle = (Math.atan2(gy, gx) + 2 * Math.PI) % (2 * Math.PI);
        const sector = Math.floor(angle * sectors / (2 * Math.PI));
        const cell = sector * radialBins + j;
        const lux = lm / cellAreas[j];
        cells[cell] += lux;
        if (order > 1) multiple[cell] += lux;
        diskLmByBounce[order - 1] += lm;
        budget.reflectedDiskLm += lm;
        return;
      }
      const rho = reflectance(hit.surface, d);
      budget.reflectedBlockedLm += lm * (1 - rho);
      if (!rho) return;
      lm *= rho;
      if (order === maxBounces) {
        budget.unresolvedLm += lm;
        return;
      }
      for (let k = 0; k < 3; k++) p[k] += hit.t * d[k];
      addWallSample(walls, hit.surface, p[0], p[1], p[2], lm);
      [nx, ny] = hit.surface.normal;
      // Cosine-weighted hemisphere PDF = cos(theta)/pi. This cancels
      // the Lambertian angular factor, leaving only the reflectance loss.
      const sample = path * 32 + order * 2;
      const u = uniform(sample), phi = 2 * Math.PI * uniform(sample + 1);
      const radial = Math.sqrt(1 - u);
      n = Math.sqrt(u);
      tangent = radial * Math.cos(phi);
      dz = radial * Math.sin(phi);
    }
  }

  let nextPath = 0;
  function intercept(dx, dy, height, fraction, endTail, exponent, sectorLm, sampleIndex, upward = false) {
    const lm = sectorLm * fraction;
    budget.interceptedLm += lm;
    for (let j = 0; j < heightSamples; j++) {
      const mu = (endTail + (j + 0.5) * fraction / heightSamples) ** (1 / exponent);
      const horizontal = Math.sqrt(1 - mu * mu);
      const d = [dx * horizontal, dy * horizontal, upward ? mu : -mu];
      const hit = intersects([0, 0, height], d, upward ? Infinity : height / mu);
      const rho = hit ? reflectance(hit.surface, d) : 0;
      const reflected = lm * rho / heightSamples;
      budget.absorbedLm += lm * (1 - rho) / heightSamples;
      budget.reflectedLm += reflected;
      const firstPath = nextPath;
      nextPath += lobes.length * 2;
      if (!reflected) continue;
      const [nx, ny] = hit.surface.normal;
      const x = hit.t * d[0], y = hit.t * d[1], z = height + hit.t * d[2];
      const phase = (sampleIndex * heightSamples + j) * 2.399963229728653;
      const cos = Math.cos(phase), sin = Math.sin(phase);
      const packetLm = reflected / (2 * lobes.length);
      for (let i = 0; i < lobes.length; i++) {
        const [n, a, b] = lobes[i];
        const tangent = a * cos - b * sin, dz = Math.abs(a * sin + b * cos);
        follow(x, y, z, nx, ny, n, tangent, -dz, packetLm, firstPath + i * 2);
        follow(x, y, z, nx, ny, n, tangent, dz, packetLm, firstPath + i * 2 + 1);
      }
    }
  }
  return { intercept, cells, multiple, walls, diskLmByBounce, budget };
}
