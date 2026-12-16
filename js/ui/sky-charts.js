import { TARGETS, observingGeometry, targetDirection } from '../model/observing-model.js';

const catalogue = Object.entries(TARGETS).filter(([id, t]) => t.kind === 'messier' && id !== 'm102');
const svg = (tag, attrs, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text) node.textContent = text;
  return node;
};

// Zenith at the origin. East is left when looking up with north at the top.
export function skyPoint({ altitudeDeg, azimuthDeg }) {
  const radius = 98 * (90 - altitudeDeg) / 90;
  const azimuth = azimuthDeg * Math.PI / 180;
  return { cx: -radius * Math.sin(azimuth), cy: -radius * Math.cos(azimuth) };
}

function reticle() {
  const base = svg('g', { class: 'sky-grid' });
  const gradient = svg('radialGradient', { id: 'celestial-field' });
  gradient.append(svg('stop', { 'stop-color': '#0c111b' }), svg('stop', { offset: 1, 'stop-color': '#1a293e' }));
  base.append(gradient, svg('circle', { r: 98, fill: 'url(#celestial-field)', stroke: '#52657c' }));
  for (const r of [32.67, 65.33]) base.append(svg('circle', { r, fill: 'none', stroke: '#35465b' }));
  for (let angle = 0; angle < 360; angle += 5) {
    const end = angle % 45 === 0 ? 0 : angle % 15 === 0 ? 92 : 95;
    base.append(svg('path', { d: 'M0 -98V-' + end, stroke: end ? '#71839a' : '#334358', transform: 'rotate(' + angle + ')' }));
  }
  for (const [text, x, y] of [['N',0,-110],['E',-111,0],['S',0,110],['W',111,0]]) {
    base.append(svg('text', { x,y, 'text-anchor':'middle', 'dominant-baseline':'central' }, text));
  }
  base.append(svg('path', { d: 'M-4 0H4M0 -4V4', stroke:'#94a8c0' }));
  return base;
}

function plotSky(layer, position, samples, targetId) {
  const dots = svg('g', { fill: '#b5c8e3' });
  for (const [id, target] of catalogue) {
    if (id === targetId) continue;
    const direction = targetDirection(position, target);
    if (direction.altitudeDeg <= 0) continue;
    const dot = svg('circle', { ...skyPoint(direction), r: 1.25, 'data-object': id });
    dot.append(svg('title', {}, target.name));
    dots.append(dot);
  }
  let path = '', above = false;
  for (const { target } of samples) {
    if (target.altitudeDeg <= 0) { above = false; continue; }
    const { cx, cy } = skyPoint(target);
    path += (above ? 'L' : 'M') + cx.toFixed(2) + ' ' + cy.toFixed(2);
    above = true;
  }
  layer.replaceChildren(dots, svg('path', { d: path, fill:'none', stroke:'#edb879', 'stroke-dasharray':'3 3', opacity:.75 }));
  for (const [body, name, color] of [[position.sun,'Sun','#ffd67e'], [position.moon,'Moon','#daebff']]) {
    if (body.altitudeDeg <= 0) continue;
    const point = skyPoint(body);
    const disc = svg('circle', { ...point, r: 4, fill: color });
    disc.append(svg('title', {}, name));
    layer.append(disc);
  }
  if (position.target.altitudeDeg <= 0) return;
  const point = skyPoint(position.target);
  const marker = svg('g', { transform: 'translate(' + point.cx + ' ' + point.cy + ')' });
  marker.append(svg('title', {}, TARGETS[targetId].name),
    svg('circle', { r: 11, fill: '#ffb058', opacity: .14 }),
    svg('circle', { r: 7, fill: 'none', stroke: '#ffc480' }),
    svg('circle', { r: 2.8, fill: '#ffd299' }));
  layer.append(marker);
}

function plotDay(chart, samples) {
  const bands = svg('g', {});
  const nightPattern = svg('pattern', {
    id: 'moonless-hatch', width: 14, height: 8, patternUnits: 'userSpaceOnUse'
  });
  nightPattern.append(svg('path', { d: 'M0 8L14 0', class: 'moonless-stripe' }));
  bands.append(nightPattern);
  let start = 0;
  const moonless = '#253e55';
  const shade = p => p.sun.altitudeDeg >= 0 ? '#34373e' :
    p.sun.altitudeDeg >= -18 ? '#293344' : p.moon.altitudeDeg < 0 ? moonless : '#161f2e';
  for (let i = 1; i < samples.length; i++) {
    if (i === samples.length - 1 || shade(samples[i]) !== shade(samples[start])) {
      const bounds = { x: 5 * start, width: 5 * (i - start), height: 60 };
      const fill = shade(samples[start]);
      bands.append(svg('rect', { ...bounds, fill }));
      if (fill === moonless) bands.append(svg('rect', { ...bounds, fill: 'url(#moonless-hatch)' }));
      start = i;
    }
  }
  for (let x = 0; x <= 720; x += 30) {
    bands.append(svg('path', { d: 'M' + x + ' 60V' + (x % 180 === 0 ? 0 : 55), stroke: '#ffffff35', 'vector-effect': 'non-scaling-stroke' }));
  }
  const altitude = samples.map(({target}, i) => (5*i) + ',' + (59 - Math.max(0, target.altitudeDeg)*.61).toFixed(2)).join(' ');
  chart.replaceChildren(bands, svg('polyline', { points: altitude, stroke: '#f5bc76', 'stroke-width': 1.75, fill: 'none', 'vector-effect': 'non-scaling-stroke' }));
}

export function initSkyCharts(sky, chart) {
  const layer = svg('g', {});
  sky.replaceChildren(reticle(), layer);
  const cursor = svg('line', { y1: 0, y2: 60, stroke: '#fff', 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' });
  let key, samples;
  return {
    // Measure in screen pixels so a small plot is still usable. In a crowded
    // cluster, prefer the nearest centre over SVG paint order.
    pointAt(event) {
      const matrix = layer.getScreenCTM();
      if (!matrix) return event.target.dataset.object;
      let nearest, distance = event.pointerType === 'touch' ? 12 : 6;
      for (const point of layer.querySelectorAll('[data-object]')) {
        const centre = new DOMPoint(point.cx.baseVal.value, point.cy.baseVal.value).matrixTransform(matrix);
        const d = Math.hypot(event.clientX - centre.x, event.clientY - centre.y);
        if (d < distance) {
          nearest = point.dataset.object;
          distance = d;
        }
      }
      return nearest;
    },
    clear() {
      key = null;
      layer.replaceChildren();
      chart.replaceChildren();
    },
    draw({ base, minute, site, position, targetId }) {
      const next = [base, site.latitudeDeg, site.longitudeDeg, site.elevationM, targetId].join();
      if (key !== next) {
        samples = Array.from({length:145}, (_,i) => observingGeometry(site, new Date(base+i*600000).toISOString(), TARGETS[targetId]));
        plotDay(chart, samples);
        chart.append(cursor);
        key = next;
      }
      cursor.setAttribute('x1', minute / 2);
      cursor.setAttribute('x2', minute / 2);
      plotSky(layer, position, samples, targetId);
    }
  };
}
