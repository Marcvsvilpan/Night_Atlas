const stops = [
  [11, 27, 66],
  [36, 87, 213],
  [65, 147, 248],
  [142, 210, 255],
  [255, 255, 255]
];

const clamp01 = value => Math.max(0, Math.min(1, value));

export function luxColor(lux) {
  if (!Number.isFinite(lux) || lux <= 0) return [...stops[0], 0];
  const level = 4 * clamp01(lux / 20);
  const index = Math.min(3, Math.floor(level));
  const rgb = stops[index].map((channel, i) =>
    Math.round(channel + (stops[index + 1][i] - channel) * (level - index)));
  return [...rgb, Math.round(255 * -Math.expm1(-Math.max(0, lux) / 4))];
}

export const luxCssColor = ([r, g, b, a]) => 'rgb(' + r + ' ' + g + ' ' + b + ' / ' + a / 255 + ')';

// Sample the same nonlinear opacity curve used by the dots on the fixed 0–20 lx scale.
export const luxGradient = 'linear-gradient(90deg, ' +
  Array.from({ length: 41 }, (_, i) => luxCssColor(luxColor(i / 2))).join(', ') + ')';

export function sampleLuxDots(radiusM, luxAt, occluded = () => false) {
  const dots = [];
  if (!Number.isFinite(radiusM) || radiusM <= 0) return dots;
  const spacingM = radiusM / 20;
  const dotRadiusM = spacingM * 0.29;
  for (let row = -19; row <= 19; row++) {
    const y = row * spacingM;
    for (let column = -19; column <= 19; column++) {
      const x = (column + (row % 2) * 0.5) * spacingM;
      const distance = Math.hypot(x, y);
      if (distance + dotRadiusM > radiusM) continue;
      const color = luxColor(luxAt(distance, x, y, dotRadiusM));
      const edge = clamp01((1 - distance / radiusM) / 0.2);
      color[3] = Math.round(color[3] * edge * edge * (3 - 2 * edge));
      if (color[3] && !occluded(x, y, dotRadiusM)) dots.push({ x, y, radiusM: dotRadiusM, color });
    }
  }
  return dots;
}
