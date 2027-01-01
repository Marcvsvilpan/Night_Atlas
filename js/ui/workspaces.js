import { moveTimeline } from './atlas-sheet.js?v=95b15c103252';
import { icon, basemapSwatch } from './icons.js?v=95b15c103252';
import { initLampExample } from './calculation.js?v=95b15c103252';

export function initWorkspaces(getMap) {
  const tools = document.getElementById("atlas-tools-panel");
  const place = document.querySelector('[data-mode="place_light"]');
  const toolsToggle = tools.querySelector('summary');
  toolsToggle.innerHTML = icon('layers');
  for (const button of tools.querySelectorAll('.basemap-btn')) {
    button.insertAdjacentHTML('afterbegin', basemapSwatch(button.dataset.basemap));
  }
  document.getElementById('open-methods').title = 'Equations';
  document.getElementById('open-methods').insertAdjacentHTML('afterbegin', icon('book'));
  document.getElementById('return-map').insertAdjacentHTML('afterbegin', icon('back'));
  place.innerHTML = icon('plus') + '<span>Place lamp</span>';
  document.getElementById('toast-close').innerHTML = icon('close');
  document.getElementById("toast-close").addEventListener("click", () => {
    document.getElementById("toast").classList.remove("show");
  });

  const header = document.querySelector('.topbar');
  const headerObserver = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--hud-header-height', header.getBoundingClientRect().height + 'px');
  });
  headerObserver.observe(header);

  const time = document.getElementById('time-toggle');
  time.innerHTML = icon('up');
  time.addEventListener('click', () => {
    const expanded = time.getAttribute('aria-expanded') !== 'true';
    const mapInstance = getMap();
    const marker = expanded && mapInstance && document.querySelector('.observer-marker');
    const strip = document.getElementById('time-strip');
    const pin = marker && marker.getBoundingClientRect();
    const wasVisible = pin && pin.top < strip.getBoundingClientRect().top;
    moveTimeline(() => {
      time.setAttribute('aria-expanded', String(expanded));
      // Pan only when the newly revealed controls would cover the observer.
      if (!wasVisible) return;
      const bounds = strip.getBoundingClientRect();
      const overlap = pin.bottom + 8 - bounds.top;
      if (overlap > 0 && pin.right > bounds.left && pin.left < bounds.right) {
        mapInstance.panBy([0, overlap], {
          duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220
        });
      }
    });
    time.title = expanded ? 'Collapse timeline' : 'Expand timeline';
    time.setAttribute('aria-label', time.title);
  });
  const atlas = document.getElementById('view-atlas');
  const methods = document.getElementById('view-methods');
  const entry = document.getElementById('open-methods');
  const back = document.getElementById('return-map');
  const reference = document.getElementById('full-reference');
  let example;

  // Only equations that need horizontal scrolling belong in the tab order.
  const equationWidths = new ResizeObserver(entries => {
    for (const { target } of entries) {
      if (!target.clientWidth) continue;
      const wide = target.scrollWidth > target.clientWidth + 1;
      target.classList.toggle('scrollable-data', wide);
      target.tabIndex = wide ? 0 : -1;
      if (wide) target.setAttribute('aria-describedby', 'scroll-help');
      else target.removeAttribute('aria-describedby');
    }
  });
  methods.querySelectorAll('.method-equation').forEach(el => equationWidths.observe(el));

  function closeOutside(event) {
    if (tools.open && !tools.contains(event.target)) tools.open = false;
  }
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !tools.open) return;
    event.preventDefault();
    tools.open = false;
    toolsToggle.focus();
  });

  function navigate() {
    const hash = location.hash.slice(1);
    const fragment = document.getElementById(hash);
    const anchor = fragment?.closest('.maths-equation-row') ?? fragment;
    const showMethods = hash === 'methods' || hash === 'research' || methods.contains(anchor);
    const returning = atlas.inert;
    tools.open = false;
    atlas.inert = showMethods;
    methods.hidden = !showMethods;
    entry.hidden = showMethods;
    back.hidden = !showMethods;
    if (!showMethods) {
      if (returning) entry.focus({ preventScroll: true });
      return;
    }
    example ??= initLampExample();
    if (reference.contains(anchor) || hash === 'research') reference.open = true;
    if (anchor && anchor !== methods) {
      if (anchor.matches('details')) anchor.open = true;
      const focus = anchor.matches('details') ? anchor.querySelector('summary') : anchor;
      if (!focus.hasAttribute('tabindex') && !focus.matches('summary,a,button,input')) focus.tabIndex = -1;
      focus.focus({ preventScroll: true });
      anchor.scrollIntoView({ block: 'start' });
    } else {
      methods.scrollTop = 0;
      methods.querySelector('h1').focus({ preventScroll: true });
    }
  }
  window.addEventListener('hashchange', navigate);
  queueMicrotask(navigate);
  return () => headerObserver.disconnect();
}
