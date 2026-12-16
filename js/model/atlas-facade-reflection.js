import { buildingIntersector } from './study-geometry.js';

// Equal-flux directions over the lower half of a vertical wall's Lambertian
// lobe. The other half leaves upward and cannot reach ground in one bounce.
const lobes = Array.from({ length: 64 }, (_, i) => {
  const normal = Math.sqrt((i + 0.5) / 64);
  const tangent = Math.sqrt(1 - normal * normal);
  const angle = 2 * Math.PI * ((i + 0.5) * 0.6180339887498949 % 1);
  return [normal, tangent * Math.cos(angle), -tangent * Math.sin(angle)];
});

const heightSamples = 8;

export function facadeGroundTransport(solids, radialBins, sectors, radiusM) {
  const intersects = buildingIntersector(solids);
  const cells = new Float64Array(radialBins * sectors);
  const area = j => Math.PI * (2 * j + 1) * (radiusM / radialBins) ** 2 / sectors;
  const budget = { interceptedLm: 0, absorbedLm: 0, reflectedLm: 0, reflectedDiskLm: 0,
    reflectedUpwardLm: 0, reflectedOutsideDiskLm: 0, reflectedBlockedLm: 0 };
  function deposit(x, y, z, nx, ny, reflectedLm, offset) {
    const p = [x + nx * 1e-6, y + ny * 1e-6, z];
    budget.reflectedUpwardLm += reflectedLm / 2;
    const packetLm = reflectedLm / (2 * lobes.length);
    // Rotate the stratification about the wall normal between source samples.
    // Folding over the horizontal plane retains the conditional downward PDF.
    for (const [n, tangent, vertical] of lobes) {
      const t = tangent * offset.cos - vertical * offset.sin;
      const dz = -Math.abs(tangent * offset.sin + vertical * offset.cos);
      const d = [nx * n - ny * t, ny * n + nx * t, dz];
      const distance = -z / dz;
      const gx = p[0] + distance * d[0], gy = p[1] + distance * d[1];
      const j = Math.floor(Math.hypot(gx, gy) * radialBins / radiusM);
      // Classify by ground intercept first. Outside-disk directions are untraced.
      if (!(j < radialBins)) {
        budget.reflectedOutsideDiskLm += packetLm;
        continue;
      }
      if (intersects(p, d, distance)) {
        budget.reflectedBlockedLm += packetLm;
        continue;
      }
      const angle = (Math.atan2(gy, gx) + 2 * Math.PI) % (2 * Math.PI);
      const sector = Math.floor(angle * sectors / (2 * Math.PI));
      // dPhi = Phi_ref * cosWall / pi * dOmega, with dOmega = cosGround * dArea / R^2.
      cells[sector * radialBins + j] += packetLm / area(j);
      budget.reflectedDiskLm += packetLm;
    }
  }
  function intercept(s, dx, dy, height, startTail, endTail, exponent, sectorLm, sampleIndex) {
    const lm = sectorLm * (startTail - endTail);
    budget.interceptedLm += lm;
    // Midpoints in cumulative source flux integrate the incident packet weight
    // exactly; their positions and outgoing directions are finite quadratures.
    for (let j = 0; j < heightSamples; j++) {
      const mu = (endTail + (j + 0.5) * (startTail - endTail) / heightSamples) ** (1 / exponent);
      const horizontal = Math.sqrt(1 - mu * mu);
      const d = [dx * horizontal, dy * horizontal, -mu];
      const hit = intersects([0, 0, height], d, s / horizontal + 1e-5);
      const normal = hit?.surface.normal;
      const exterior = normal && normal[2] === 0 && dx * normal[0] + dy * normal[1] < 0;
      const rho = exterior ? hit.surface.albedo : 0;
      const reflected = lm * rho / heightSamples;
      budget.absorbedLm += lm * (1 - rho) / heightSamples;
      budget.reflectedLm += reflected;
      if (reflected > 0) {
        const phase = (sampleIndex * heightSamples + j) * 2.399963229728653;
        deposit(hit.t * d[0], hit.t * d[1], height - hit.t * mu, normal[0], normal[1], reflected,
          { cos: Math.cos(phase), sin: Math.sin(phase) });
      }
    }
  }
  return { intercept, cells, budget };
}
