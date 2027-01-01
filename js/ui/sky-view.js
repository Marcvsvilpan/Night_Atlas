import { initNightPlan } from './night-plan.js?v=95b15c103252';
import { icon } from './icons.js?v=95b15c103252';

// Move the live chart between the planner and the expanded view. Keep one
// set of samples, event handlers, SVG hit targets and selected coordinates.
export function initSkyView(sky, refresh, context) {
  const get = id => document.getElementById(id);
  const figure = sky.parentElement;
  const plan = initNightPlan(context);
  function mode(name) {
    get('sky-field').dataset.mode = name;
    for (const key of ['horizon', 'chart']) get('show-' + key).setAttribute('aria-pressed',String(key === name));
    refresh();
  }
  get('show-horizon').onclick = () => mode('horizon');
  get('show-chart').onclick = () => mode('chart');
  const dialog = get('sky-view');
  const expand = get('expand-sky');
  const launch = get('open-sky');
  const close = get('close-sky');
  const select = get('sky-selection');
  const target = get('observing-target');
  const time = get('observing-time');
  const back = get('sky-earlier');
  const next = get('sky-later');
  expand.innerHTML = icon('expand');
  launch.insertAdjacentHTML('afterbegin', icon('stars'));
  close.innerHTML = icon('close');
  back.innerHTML = icon('back');
  next.innerHTML = icon('right');
  for (const option of target.options) select.append(option.cloneNode(true));
  select.onchange = () => {
    target.value = select.value;
    target.dispatchEvent(new Event('input', { bubbles: true }));
  };
  function step(direction) {
    time.stepUp(direction);
    time.dispatchEvent(new Event('input', { bubbles: true }));
  }
  back.onclick = () => step(-1);
  next.onclick = () => step(1);
  function open(event) {
    get('sky-site').textContent = get('map-place-name').textContent;
    get('sky-field').append(sky);
    dialog.showModal();
    mode(event.currentTarget === expand ? 'chart' : 'horizon');
  }
  launch.onclick = expand.onclick = open;
  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    plan.close();
    figure.prepend(sky);
    refresh();
  });
  window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
  const resize = new ResizeObserver(() => { if (dialog.open) refresh(); });
  resize.observe(get('sky-field'));
  return (position, id, samples) => {
    expand.disabled = launch.disabled = !position;
    if (!dialog.open || !position) return;
    plan.update(position, id, samples);
    select.value = id;
    const { altitudeDeg, azimuthDeg } = position.target;
    get('sky-direction').textContent = 'Alt ' + altitudeDeg.toFixed(1) + '°   Az ' + azimuthDeg.toFixed(1) + '°';
    get('sky-epoch').textContent = get('observing-clock').dataset.day + ' · ' + get('observing-clock').value;
    back.disabled = +time.value <= +time.min;
    next.disabled = +time.value >= +time.max;
  };
}

// Reserve every plotted point before fitting captions. Try both sides of
// the point and omit labels that would cover an object or another label.
export function skyCaptions(points, size) {
  const font = Math.min(9, 250 * 12 / size);
  const boxes = points.map(({ cx, cy, radius }) => [cx - radius, cy - radius, cx + radius, cy + radius]);
  const captions = [];
  for (const { cx, cy, text, radius } of points) {
    const width = text.length * font * .69;
    for (const side of [cx > 0 ? -1 : 1, cx > 0 ? 1 : -1]) {
      const x = cx + side * (radius + 1.6);
      const left = side > 0 ? x : x - width;
      const right = left + width;
      const top = cy - font * .68;
      const bottom = cy + font * .68;
      if (Math.hypot(Math.max(Math.abs(left), Math.abs(right)), Math.abs(cy) + font * .68) > 102) continue;
      if (boxes.some(([l,t,r,b]) => left < r && right > l && top < b && bottom > t)) continue;
      boxes.push([left - 1, top, right + 1, bottom]);
      captions.push({ text, x, y: cy, font, anchor: side > 0 ? 'start' : 'end' });
      break;
    }
  }
  return captions;
}
