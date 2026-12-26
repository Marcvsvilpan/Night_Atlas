import { createSpring } from './spring.js?v=c8aca36d0f94';

export function nearestStop(stops, height, speed) {
  const projected = height + speed * 0.18;
  return stops.reduce((best, value, index) =>
    Math.abs(value - projected) < Math.abs(stops[best] - projected) ? index : best, 0);
}

export function releaseSpeed(samples, time) {
  const last = samples.at(-1);
  const first = samples.find(s => time - s.timeStamp <= 90);
  if (!first || time - last.timeStamp > 55 || first === last) return 0;
  const seconds = (last.timeStamp - first.timeStamp) / 1000;
  return seconds > 0 ? (last.height - first.height) / seconds : 0;
}

// Measure both layouts once. A second toggle starts where the strip is now.
let stripAnimation;
export function moveTimeline(change) {
  const strip = document.getElementById('time-strip');
  const before = strip.getBoundingClientRect();
  stripAnimation?.cancel();
  change();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const after = strip.getBoundingClientRect();
  const dx = before.left + before.width / 2 - after.left - after.width / 2;
  const dy = before.top - after.top;
  if (dx || dy) stripAnimation = strip.animate([
    { transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }
  ], { duration: 310, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

export function initAtlasSheet(sheet, onChange) {
  const mobile = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const handle = sheet.querySelector('.sheet-handle');
  const toggle = document.getElementById('sky-panel-toggle');
  let stops, drag, suppressClick, level, extent, moving = false;
  const spring = createSpring((height, settled) => {
    if (settled && !drag) {
      moving = false;
      sheet.classList.remove('resizing');
      sheet.style.height = !mobile.matches && level ? 'auto' : height + 'px';
      sheet.style.translate = '';
      sheet.style.clipPath = '';
      return;
    }
    // Keep the scrollport stable throughout the gesture. Reveal from the
    // top on desktop and carry the entire header under the finger on mobile.
    const inset = Math.max(0, extent - height);
    sheet.style.translate = mobile.matches ? '0 ' + (extent - height) + 'px' : '';
    sheet.style.clipPath = 'inset(0 0 ' + inset + 'px round var(--radius-panel))';
  });
  function begin(height) {
    moving = true;
    sheet.classList.add('resizing');
    extent = Math.max(height, stops[2]);
    sheet.style.height = extent + 'px';
    spring.set(height);
  }
  function set(next, immediate = false, speed) {
    const previous = level;
    const start = moving ? spring.value : sheet.getBoundingClientRect().height;
    level = !mobile.matches && next === 1 ? 2 : next;
    const commit = () => { sheet.dataset.level = level; };
    if (!mobile.matches && !immediate && level !== previous) moveTimeline(commit);
    else commit();
    toggle.setAttribute('aria-expanded', String(level > 0));
    toggle.title = level ? 'Collapse planner' : 'Expand planner';
    toggle.setAttribute('aria-label', toggle.title);
    handle.setAttribute('aria-label', ['Show predictions', 'Expand planner', 'Collapse planner'][level]);
    onChange(level);
    if (!mobile.matches && level) {
      sheet.style.height = 'auto';
      stops[2] = sheet.getBoundingClientRect().height;
    }
    const target = stops[level];
    sheet.style.setProperty('--target-height', target + 'px');
    if (immediate || reduced.matches || (!moving && start === target)) return spring.set(target, true);
    if (!moving) begin(start);
    else if (!mobile.matches) {
      extent = Math.max(start, target);
      sheet.style.height = extent + 'px';
    }
    spring.to(target, speed);
  }
  function measure(reset = false) {
    const css = getComputedStyle(sheet);
    const small = parseFloat(css.getPropertyValue('--peek-height'));
    const available = parseFloat(css.maxHeight) || innerHeight - (mobile.matches ? 84 : 32);
    const large = Math.max(small, available);
    stops = [small, Math.min(large, Math.max(small + 72, innerHeight * 0.52)), large];
    drag = null;
    set(reset ? 0 : level, true);
  }
  function cycle() { set(level === 2 ? 0 : level + 1); }
  toggle.addEventListener('click', () => {
    if (level) return set(0);
    // Keep the map visible when the planner only contains section headings.
    const overview = mobile.matches && !sheet.querySelector('#observer-body details[open]');
    set(overview ? 1 : 2);
  });
  handle.addEventListener('click', event => {
    if (!suppressClick || !event.detail) cycle();
    suppressClick = false;
  });
  handle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !mobile.matches) return;
    suppressClick = false;
    const height = spring.pause();
    drag = { id: event.pointerId, y: event.clientY, height, samples: [{ height, timeStamp: event.timeStamp }] };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dy = drag.y - event.clientY;
    if (!suppressClick && Math.abs(dy) < 5) return;
    if (!moving) begin(drag.height);
    suppressClick = true;
    const height = drag.height + dy;
    const limit = Math.max(stops[0], Math.min(stops[2], height));
    const extra = height - limit;
    spring.set(limit + (reduced.matches ? 0 : extra / (1 + Math.abs(extra) / 38)));
    drag.samples.push({ height: spring.value, timeStamp: event.timeStamp });
    while (event.timeStamp - drag.samples[0].timeStamp > 90) drag.samples.shift();
  });
  function finish(event) {
    if (event.pointerId !== drag?.id) return;
    const speed = releaseSpeed(drag.samples, event.timeStamp);
    drag = null;
    if (event.type === 'pointerup' && suppressClick) set(nearestStop(stops, spring.value, speed), false, speed);
    else if (moving) set(level);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, finish);
  window.addEventListener('resize', () => measure());
  mobile.addEventListener('change', () => measure(true));
  reduced.addEventListener('change', () => measure());
  measure(true);
  return { set, get level() { return level; }, get height() { return stops[level]; }, get mobile() { return mobile.matches; } };
}
