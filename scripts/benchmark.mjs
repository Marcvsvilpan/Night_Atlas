import { writeFileSync } from 'node:fs';
import {
  computeLightSpreadRadiusM, GROUND_GRID, previewFixture
} from '../js/atlas-preview-physics.js';
import { fixture, metersPerDegree, syntheticWall, wallHeightM, wallRingM } from './building-case.mjs';

const groundRadiusM = computeLightSpreadRadiusM(fixture.heightM, fixture.ufr);
const dim = 1;
const defaults = { ...GROUND_GRID, groundRadiusM };

function compare(heightM = wallHeightM, options = {}) {
  const grid = { ...defaults, ...options };
  return [[], syntheticWall(heightM)].map((buildings) =>
    previewFixture(fixture, buildings, dim, grid));
}

const metrics = (trace) => [trace.directMeanLux, 100 * trace.shadowedFraction, 100 * trace.upwardVisibility];
const fixed = (values) => values.map((value) => value.toFixed(2));
const delta = ([open, wall]) => metrics(wall).map((value, index) => value - metrics(open)[index]);
const [open, wall] = compare();
const pair = [open, wall];
console.log('Night Atlas direct-light preview wall benchmark');
console.log('Fixture (degrees, meters, watts, lm/W, kelvin, UFR): ' + JSON.stringify(fixture));
console.log('Wall: height ' + wallHeightM + ' m; local east/north ring (m) ' + JSON.stringify(wallRingM));
console.log('Flat circular ground: radius ' + groundRadiusM + ' m; ' + metersPerDegree + ' m/degree at the fixture.');
console.log('Dimming ' + dim + '. Direct light only.');
console.log('Reference mesh ' + defaults.azimuths + ' x ' + defaults.rings + ' (azimuths x rings).');
console.log('Upward sampling: 16 azimuths x elevations 15/40/70 degrees for geometric visibility.');
console.log('\nMetric | Open | Wall | Wall - Open');
const names = ['Mean direct ground lux (lx)', 'Shadowed samples (%)', 'Sampled upward visibility (%)'];
for (const [index, name] of names.entries()) {
  const values = fixed(pair.map((trace) => metrics(trace)[index]));
  const change = delta(pair)[index].toFixed(2);
  console.log([name, ...values, change + (index === 0 ? ' lx' : ' pp')].join(' | '));
}

console.log('\nOne-at-a-time sensitivity on the same ' + groundRadiusM + ' m radius');
console.log('Setting | Δ mean (lx) | Δ shadowed (pp) | Δ sampled upward visibility (pp)');
const variants = [
  ['Reference', pair],
  ['Mesh 48 x 16', compare(wallHeightM, { azimuths: 48, rings: 16 })],
  ['Mesh 192 x 64', compare(wallHeightM, { azimuths: 192, rings: 64 })],
  ['Wall 10 m', compare(10)],
  ['Wall 20 m', compare(20)]
];
for (const [label, result] of variants) console.log([label, ...fixed(delta(result))].join(' | '));

function makeFigure() {
  const palette = ['#182747', '#254e7b', '#1d7d9a', '#36aeb1', '#82d4b1', '#cce89b', '#fff0a8'];
  const luxBinWidth = 3;
  const radius = 75;
  const scale = radius / groundRadiusM;
  const number = (value) => value.toFixed(2);
  const plot = (trace, x, label, showWall = false) => {
    const paths = palette.map(() => []);
    for (const { polygon, lux } of trace.groundCells) {
      const index = Math.min(palette.length - 1, Math.floor(lux / luxBinWidth));
      if (index === 0) continue;
      const points = polygon.map(([lon, lat]) => number(lon * metersPerDegree * scale) + ',' + number(-lat * metersPerDegree * scale));
      paths[index].push('M' + points.join('L') + 'Z');
    }
    const cells = paths.map((shapes, index) => shapes.length ? '<path fill="' + palette[index] + '" stroke="' + palette[index] + '" stroke-width=".16" d="' + shapes.join('') + '"/>' : '').join('\n');
    return '<g transform="translate(' + x + ' 105)">\n' +
      '<text y="-82" text-anchor="middle" font-weight="bold">' + label + '</text>\n' +
      '<circle r="75" fill="' + palette[0] + '"/>' + cells + '\n' +
      (showWall ? '<rect x="' + number(5 * scale) + '" y="-75" width="' + number(scale) + '" height="150" fill="#fa826a" clip-path="url(#ground)"/>' : '') +
      '<circle r="2" fill="white" stroke="#182747"/>\n' +
      '<text y="93" text-anchor="middle" font-size="11">Mean ' + number(trace.directMeanLux) + ' lx</text></g>';
  };
  const legend = palette.map((color, index) => '<rect x="' + (95 + 30 * index) + '" y="224" width="30" height="9" fill="' + color + '"/>').join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 282" role="img" aria-labelledby="title desc">\n' +
    '<title id="title">Synthetic fixture with and without a wall</title>\n' +
    '<desc id="desc">Paired direct ground illuminance maps at the same extent and lux scale. The wall casts a shadow on the right.</desc>\n' +
    '<defs><clipPath id="ground"><circle r="75"/></clipPath></defs>\n' +
    '<rect width="400" height="282" rx="10" fill="#f3f6fa"/>\n' +
    '<g fill="#17243c" font-family="system-ui, sans-serif" font-size="13">\n' +
    plot(open, 105, 'Open') + '\n' + plot(wall, 295, 'With wall', true) + '\n' +
    '<g font-size="10" text-anchor="middle"><text x="200" y="217">Direct ground illuminance (lx)</text>' + legend +
    '<text x="95" y="246">0</text><text x="185" y="246">9</text><text x="275" y="246">18+</text>' +
    '<text x="200" y="262">Synthetic geometry · 10 m fixture · 30 m wall, 5 m east</text>' +
    '<text x="200" y="275">Radius ' + groundRadiusM + ' m in both panels · direct light only</text></g></g></svg>\n';
}

if (process.argv.includes('--write-svg')) {
  writeFileSync(new URL('../figures/building-effect.svg', import.meta.url), makeFigure());
  console.log('\nWrote figures/building-effect.svg');
}
