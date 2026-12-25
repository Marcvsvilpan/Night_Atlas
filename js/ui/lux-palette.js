export const luxStops = [
  [11, 27, 66],
  [36, 87, 213],
  [65, 147, 248],
  [142, 210, 255],
  [255, 255, 255]
];

const clamp01 = value => Math.max(0, Math.min(1, value));

export function luxColor(lux) {
  if (!Number.isFinite(lux) || lux <= 0) return [...luxStops[0], 0];
  // A continuous log scale places 10 lx at the midpoint and 100 at the end.
  const level = 4 * clamp01(Math.log1p(.8 * lux) / Math.log(81));
  const index = Math.min(3, Math.floor(level));
  const rgb = luxStops[index].map((channel, i) =>
    Math.round(channel + (luxStops[index + 1][i] - channel) * (level - index)));
  return [...rgb, Math.round(255 * -Math.expm1(-lux / 4))];
}

export const luxCssColor = ([r, g, b, a]) => 'rgb(' + r + ' ' + g + ' ' + b + ' / ' + a / 255 + ')';

export const luxGradient = 'linear-gradient(90deg, ' +
  Array.from({ length: 41 }, (_, i) => luxCssColor(luxColor((81 ** (i / 40) - 1) / .8))).join(', ') + ')';

export const dotGrid = Object.freeze({ steps: 20, radius: .29 });

export function sampleLuxField(radiusM, luxAt) {
  const dots = [];
  if (!Number.isFinite(radiusM) || radiusM <= 0) return dots;
  const spacingM = radiusM / dotGrid.steps;
  const dotRadiusM = spacingM * dotGrid.radius;
  for (let row = 1 - dotGrid.steps; row < dotGrid.steps; row++) {
    const y = row * spacingM;
    for (let column = 1 - dotGrid.steps; column < dotGrid.steps; column++) {
      const x = (column + (row % 2) * 0.5) * spacingM;
      const distance = Math.hypot(x, y);
      if (distance + dotRadiusM > radiusM) continue;
      const lux = luxAt(distance, x, y, dotRadiusM);
      const edge = clamp01((1 - distance / radiusM) / 0.2);
      if (lux > 0) dots.push({ x, y, radiusM: dotRadiusM, lux, edge: edge * edge * (3 - 2 * edge) });
    }
  }
  return dots;
}

export function dotColor(dot, scale) {
  const color = luxColor(dot.lux * scale);
  color[3] = Math.round(color[3] * dot.edge);
  return color;
}

export function sampleLuxDots(radiusM, luxAt, occluded = () => false) {
  return sampleLuxField(radiusM, luxAt).map(dot => ({
    x: dot.x, y: dot.y, radiusM: dot.radiusM, color: dotColor(dot, 1)
  })).filter(dot => dot.color[3] && !occluded(dot.x, dot.y, dot.radiusM));
}
