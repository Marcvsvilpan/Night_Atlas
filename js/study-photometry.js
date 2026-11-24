import { number } from './study-scene.js';

const TAU = 2 * Math.PI;
export const SYNTHETIC_DOWN_EXPONENT = 1.7;

export function cosinePowerIntensity(fraction, exponent, cosine) {
  return fraction * (exponent + 1) * cosine ** exponent / TAU;
}

export function horizontalIlluminance(fluxLm, normalizedIntensity, incidenceCosine, distanceSquaredM) {
  return fluxLm * normalizedIntensity * incidenceCosine / distanceSquaredM;
}
export const radians = degrees => degrees * Math.PI / 180;
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function direction(mu, azimuth) {
  const radius = Math.sqrt(Math.max(0, 1 - mu * mu));
  return [radius * Math.cos(azimuth), radius * Math.sin(azimuth), mu];
}

export function makePhotometry(lamp) {
  const { photometry: source } = lamp;
  let intensity;
  let sampleLocal;
  if (source?.candela) {
    const rows = source.candela;
    if (!Array.isArray(rows) || rows.length < 4 || !Array.isArray(rows[0]) || rows[0].length < 4 || rows.length % 2) {
      throw new RangeError('Candela grid requires an even number of elevation rows and at least four azimuth columns');
    }
    const width = rows[0].length;
    const cumulative = new Float64Array(rows.length * width);
    let index = 0;
    let sum = 0;
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== width) throw new RangeError('Candela grid must be rectangular');
      for (const value of row) {
        sum += number(value, 'Candela', 0);
        cumulative[index++] = sum;
      }
    }
    const integral = sum * 4 * Math.PI / (rows.length * width);
    if (!(integral > 0 && Number.isFinite(integral))) throw new RangeError('Candela grid must integrate to positive finite flux');
    intensity = (mu, azimuth) => rows[Math.min(rows.length - 1, Math.floor((mu + 1) / 2 * rows.length))]
      [Math.min(width - 1, Math.floor(azimuth / TAU * width))] / integral;
    // All bins cover the same solid angle, so their candela values are proportional to flux.
    for (let i = 0; i < cumulative.length; i++) cumulative[i] /= sum;
    sampleLocal = (probability, random) => {
      let lo = 0;
      let hi = cumulative.length - 1;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (cumulative[mid] <= probability) lo = mid + 1;
        else hi = mid;
      }
      const row = Math.floor(lo / width);
      const column = lo % width;
      return direction(2 * (row + random()) / rows.length - 1, TAU * (column + random()) / width);
    };
  } else {
    const up = number(source?.upwardFraction, 'Synthetic upward fraction', 0, 1);
    const downExponent = number(source?.downExponent, 'Synthetic downward exponent', 0, 20);
    const upExponent = number(source?.upExponent, 'Synthetic upward exponent', 0, 20);
    intensity = mu => mu >= 0 ? cosinePowerIntensity(up, upExponent, mu) :
      cosinePowerIntensity(1 - up, downExponent, -mu);
  }
  const yaw = radians(lamp.yawDeg);
  const tilt = radians(lamp.tiltDeg);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  const worldIntensity = ([x, y, z]) => {
    const turnedX = cy * x + sy * y;
    const localX = ct * turnedX + st * z;
    const localY = -sy * x + cy * y;
    const localZ = Math.max(-1, Math.min(1, -st * turnedX + ct * z));
    return intensity(localZ, (Math.atan2(localY, localX) + TAU) % TAU);
  };
  if (sampleLocal) {
    worldIntensity.sampleDirection = (probability, random) => {
      const [x, y, z] = sampleLocal(probability, random);
      const turnedX = ct * x - st * z;
      return [cy * turnedX - sy * y, sy * turnedX + cy * y, st * x + ct * z];
    };
  }
  return worldIntensity;
}

export function diffuseDirection(normal, random) {
  const ray = direction(Math.sqrt(random()), TAU * random());
  const [nx, ny, nz] = normal;
  if (nz) return [ray[0], ray[1], nz * ray[2]];
  return [nx * ray[2] - ny * ray[0], ny * ray[2] + nx * ray[0], ray[1]];
}
