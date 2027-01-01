import { initSkyView, skyCaptions } from './sky-view.js?v=95b15c103252';
import { screenObservation } from '../model/observation-astronomy.js?v=95b15c103252';
import { TARGETS, targetDirection } from '../model/observing-model.js?v=95b15c103252';

const catalogue = Object.entries(TARGETS).filter(([id, t]) => t.kind === 'messier' && id !== 'm102');
const svg = (tag, attrs, text) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text) node.textContent = text;
  return node;
};

export function skyPoint({ altitudeDeg, azimuthDeg }) {
  const radius = 98 * (90 - altitudeDeg) / 90;
  const azimuth = azimuthDeg * Math.PI / 180;
  return { cx: -radius * Math.sin(azimuth), cy: -radius * Math.cos(azimuth) };
}

function reticle() {
  const base = svg('g', { class: 'sky-grid' });
  const gradient = svg('radialGradient', { id: 'celestial-field' });
  gradient.append(svg('stop', { 'stop-color': '#090c10' }), svg('stop', { offset: 1, 'stop-color': '#141c25' }));
  base.append(gradient, svg('circle', { r: 98, fill: 'url(#celestial-field)', stroke: '#52657c' }));
  for (const r of [32.67, 65.33]) base.append(svg('circle', { r, fill: 'none', stroke: '#303944' }));
  for (let angle = 0; angle < 360; angle += 5) {
    const end = angle % 45 === 0 ? 0 : angle % 15 === 0 ? 92 : 95;
    base.append(svg('path', { d: 'M0 -98V-' + end, stroke: end ? '#71839a' : '#303944', transform: 'rotate(' + angle + ')' }));
  }
  for (const [text, x, y] of [['N',0,-110],['E',-111,0],['S',0,110],['W',111,0]]) {
    base.append(svg('text', { x,y, 'text-anchor':'middle', 'dominant-baseline':'central' }, text));
  }
  base.append(svg('path', { d: 'M-4 0H4M0 -4V4', stroke:'#94a8c0' }));
  return base;
}

function trackPath(samples) {
  let path = '', above = false;
  for (const { target } of samples) {
    if (target.altitudeDeg <= 0) { above = false; continue; }
    const { cx, cy } = skyPoint(target);
    path += (above ? 'L' : 'M') + cx.toFixed(2) + ' ' + cy.toFixed(2);
    above = true;
  }
  return path;
}

// Keep the SVG nodes (and their hit targets) across timeline frames.
function skyLayer(layer) {
  const path = svg('path', { fill:'none', stroke:'var(--observer)', 'stroke-dasharray':'3 3', opacity:.75 });
  const dots = svg('g', { fill: '#e6e9ef' });
  const objects = catalogue.map(([id, target]) => {
    const dot = svg('circle', { r: 1.25, 'data-object': id });
    dot.append(svg('title', {}, target.name));
    dots.append(dot);
    return { id, target, dot };
  });
  const sun = svg('circle', { r: 4, fill: 'var(--accent)' });
  sun.append(svg('title', {}, 'Sun'));
  const moon = svg('circle', { r: 4, fill: '#daebff' });
  const moonTitle = svg('title', {});
  moon.append(moonTitle);
  const marker = svg('g', { 'pointer-events': 'none' });
  marker.append(svg('circle', { r: 11, fill: 'var(--observer)', opacity: .14 }),
    svg('circle', { r: 7, fill: 'none', stroke: 'var(--observer)' }),
    svg('circle', { r: 2.8, fill: 'var(--observer)' }));
  const captions = svg('g', { class: 'sky-captions', 'pointer-events': 'none' });
  layer.append(path, dots, sun, moon, marker, captions);
  function place(node, direction) {
    const visible = direction?.altitudeDeg > 0;
    node.style.display = visible ? '' : 'none';
    if (visible) {
      const { cx, cy } = skyPoint(direction);
      node.setAttribute('transform', 'translate(' + cx + ' ' + cy + ')');
    }
  }
  return {
    track(samples) { path.setAttribute('d', trackPath(samples)); },
    update(position, targetId, size) {
      const points = [];
      function annotate(direction, text, radius) {
        if (size && direction.altitudeDeg > 0) points.push({ ...skyPoint(direction), text, radius });
      }
      annotate(position.target, targetId.toUpperCase(), 7.5);
      annotate(position.sun, 'SUN', 4);
      annotate(position.moon, 'MOON', 4);
      for (const { id, target, dot } of objects) {
        const direction = id !== targetId && targetDirection(position, target);
        place(dot, direction);
        if (direction) annotate(direction, id.toUpperCase(), 1.25);
      }
      captions.replaceChildren(...(size ? skyCaptions(points, size) : []).map(({ x,y,text,font,anchor }) =>
        svg('text', { x,y, 'font-size': font, 'text-anchor': anchor, 'dominant-baseline': 'central' }, text)));
      place(sun, position.sun);
      place(moon, position.moon);
      moonTitle.textContent = 'Moon · ' + Math.round(100 * position.moonIlluminatedFraction) + '%';
      place(marker, position.target);
    }
  };
}

// Interpolate threshold crossings inside each 10-minute sample interval.
// Use the same geometric horizon and astronomical night as the readout.
export function timeBands(samples) {
  const bands = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const edges = [0, 1];
    for (const [body, threshold] of [['sun', 0], ['sun', -18], ['moon', 0]]) {
      const start = a[body].altitudeDeg, end = b[body].altitudeDeg;
      const t = (threshold - start) / (end - start);
      if (t > 0 && t < 1) edges.push(t);
    }
    edges.sort((a,b) => a - b);
    for (let j = 1; j < edges.length; j++) {
      const start = edges[j-1], end = edges[j];
      if (start === end) continue;
      const mid = (start + end) / 2;
      const alt = body => a[body].altitudeDeg * (1 - mid) + b[body].altitudeDeg * mid;
      const kind = alt('sun') >= 0 ? 'day' : alt('sun') > -18 ? 'twilight' : alt('moon') < 0 ? 'moonless' : 'night';
      if (bands.at(-1)?.kind !== kind) bands.push({ start: i - 1 + start, kind });
      bands.at(-1).end = i - 1 + end;
    }
  }
  return bands;
}

function plotDay(chart, samples) {
  const bands = svg('g', {});
  const nightPattern = svg('pattern', {
    id: 'moonless-hatch', width: 14, height: 8, patternUnits: 'userSpaceOnUse'
  });
  nightPattern.append(svg('path', { d: 'M0 8L14 0', class: 'moonless-stripe' }));
  bands.append(nightPattern);
  const colors = { day:'#51473a', twilight:'#393c42', moonless:'#253e55', night:'#192636' };
  for (const { start, end, kind } of timeBands(samples)) {
    const bounds = { x: 5 * start, width: 5 * (end - start), height: 60 };
    bands.append(svg('rect', { ...bounds, fill: colors[kind] }));
    if (kind === 'moonless') bands.append(svg('rect', { ...bounds, fill: 'url(#moonless-hatch)' }));
  }
  for (let x = 0; x <= 720; x += 15) {
    bands.append(svg('path', { d: 'M' + x + ' 60V' + (x % 180 === 0 ? 0 : x % 30 ? 55 : 50), stroke: '#ffffff35', 'vector-effect': 'non-scaling-stroke' }));
  }
  const altitude = samples.map(({target}, i) => (5*i) + ',' + (60 - target.altitudeDeg*.61).toFixed(2)).join(' ');
  chart.replaceChildren(bands, svg('polyline', { points: altitude, stroke: 'var(--accent)', 'stroke-width': 1.65, fill: 'none', 'vector-effect': 'non-scaling-stroke' }));
}

export function initSkyCharts(sky, chart, context) {
  const layer = svg('g', {});
  sky.replaceChildren(reticle(), layer);
  const cursor = svg('line', { y1: 0, y2: 60, stroke: '#fff', 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' });
  const plot = skyLayer(layer);
  let key, dayKey, day, samples, lastPosition;
  const astronomy = sky.closest('details');
  function updateSky() {
    if (!lastPosition) return;
    const expanded = sky.closest('dialog[open]');
    if (!expanded && (!astronomy.open || sky.closest('[hidden], [inert]'))) return;
    const { position, targetId } = lastPosition;
    plot.update(position, targetId, expanded ? sky.clientWidth : 0);
    if (expanded) syncView(position, targetId, samples);
  }
  const syncView = initSkyView(sky, updateSky, context);
  astronomy.addEventListener('toggle', updateSky);
  // The planner and inspector can exchange places while Astronomy stays open.
  const body = sky.closest('#observer-body');
  const visibility = new MutationObserver(updateSky);
  for (const element of [sky.closest('#site-results'), body, sky.closest('#view-atlas')]) {
    visibility.observe(element, { attributes: true, attributeFilter: ['hidden', 'inert'] });
  }
  return {
    refreshSkyline() {
      if (sky.closest('dialog[open]')) updateSky();
      else chart.querySelector('.best-band')?.remove();
    },
    pointAt(event) {
      if (!lastPosition) return;
      const matrix = layer.getScreenCTM();
      if (!matrix) return event.target.dataset.object;
      let nearest, distance = event.pointerType === 'touch' ? 12 : 6;
      for (const point of layer.querySelectorAll('[data-object]')) {
        if (point.style.display === 'none') continue;
        const { e, f } = point.transform.baseVal.getItem(0).matrix;
        const centre = new DOMPoint(e, f).matrixTransform(matrix);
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
      lastPosition = null;
      syncView(null);
      layer.style.display = 'none';
      chart.replaceChildren();
    },
    draw({ base, minute, site, position, targetId }) {
      const dateKey = [base, site.latitudeDeg, site.longitudeDeg, site.elevationM].join();
      const next = [dateKey, targetId,
        site.planetOverride?.raHours, site.planetOverride?.decDeg].join();
      if (key !== next) {
        // A catalogue change only affects the track, not solar or lunar positions.
        if (dayKey !== dateKey) {
          day = Array.from({length:145}, (_,i) => screenObservation({
            ...site, timestamp: new Date(base + i * 600000).toISOString()
          }));
          dayKey = dateKey;
        }
        samples = day.map(sample => ({
          ...sample, target: targetDirection({ ...sample, planetOverride:site.planetOverride }, TARGETS[targetId])
        }));
        plot.track(samples);
        plotDay(chart, samples);
        layer.style.display = '';
        chart.append(cursor);
        key = next;
      }
      cursor.setAttribute('x1', minute / 2);
      cursor.setAttribute('x2', minute / 2);
      if (lastPosition?.key !== key || lastPosition.minute !== minute) {
        lastPosition = { key, minute, position, targetId };
        if (!sky.closest("dialog[open]")) syncView(position, targetId, samples);
        updateSky();
      }
    }
  };
}
