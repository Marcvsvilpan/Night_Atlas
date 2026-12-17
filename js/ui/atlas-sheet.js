import { createSpring } from './spring.js';

export function nearestStop(stops, height, speed) {
  const projected = height + speed * 0.18;
  return stops.reduce((best, value, index) =>
    Math.abs(value - projected) < Math.abs(stops[best] - projected) ? index : best, 0);
}

// A single panel owns search, target details and the lamp card. Only the
// panel changes height. The MapLibre canvas stays fixed during a gesture.
export function initAtlasSheet(sheet, onChange) {
  const mobile = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const handle = sheet.querySelector('.sheet-handle');
  const toggle = document.getElementById('sky-panel-toggle');
  const spring = createSpring(height => { sheet.style.height = height + 'px'; });
  let stops, drag, suppressClick, level;
  function set(next, immediate = false, speed = 0) {
    level = !mobile.matches && next === 1 ? 2 : next;
    sheet.dataset.level = level;
    sheet.style.setProperty('--target-height', stops[level] + 'px');
    toggle.setAttribute('aria-expanded', String(level > 0));
    toggle.title = level ? 'Collapse planner' : 'Expand planner';
    toggle.setAttribute('aria-label', toggle.title);
    handle.setAttribute('aria-label', ['Show predictions', 'Expand planner', 'Collapse planner'][level]);
    onChange(level);
    if (immediate || reduced.matches) spring.set(stops[level]);
    else spring.to(stops[level], speed);
  }
  function measure(reset = false) {
    const css = getComputedStyle(sheet);
    const small = parseFloat(css.getPropertyValue('--peek-height'));
    const available = parseFloat(css.maxHeight) || innerHeight - (mobile.matches ? 84 : 32);
    const large = Math.max(small, available);
    stops = [small, Math.min(large, Math.max(small + 72, innerHeight * 0.52)), large];
    if (reset) set(mobile.matches ? 0 : 2, true);
    else {
      sheet.style.setProperty('--target-height', stops[level] + 'px');
      spring.set(stops[level]);
    }
  }
  function cycle() { set(level === 2 ? 0 : level + 1); }
  toggle.addEventListener('click', () => set(level ? 0 : 2));
  handle.addEventListener('click', event => {
    if (!suppressClick || !event.detail) cycle();
    suppressClick = false;
  });
  handle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !mobile.matches) return;
    suppressClick = false;
    drag = { id: event.pointerId, y: event.clientY, height: spring.pause(), samples: [event] };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dy = drag.y - event.clientY;
    if (Math.abs(dy) > 5) suppressClick = true;
    const height = drag.height + dy;
    const limit = Math.max(stops[0], Math.min(stops[2], height));
    spring.set(limit + (height - limit) / (1 + Math.abs(height - limit) / 38));
    drag.samples.push(event);
    drag.samples = drag.samples.filter(sample => event.timeStamp - sample.timeStamp < 100);
  });
  function finish(event) {
    if (event.pointerId !== drag?.id) return;
    const first = drag.samples[0], last = drag.samples.at(-1);
    const elapsed = last.timeStamp - first.timeStamp;
    const speed = elapsed && event.timeStamp - last.timeStamp < 100 ? (first.clientY - last.clientY) * 1000 / elapsed : 0;
    drag = null;
    if (event.type === 'pointerup' && suppressClick) set(nearestStop(stops, spring.value, speed), false, speed);
    else set(level);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, finish);
  window.addEventListener('resize', () => measure());
  mobile.addEventListener('change', () => measure(true));
  reduced.addEventListener('change', () => measure());
  measure(true);
  return { set, get level() { return level; }, get height() { return stops[level]; }, get mobile() { return mobile.matches; } };
}
